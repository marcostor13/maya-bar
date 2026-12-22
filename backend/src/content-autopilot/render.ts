import { spawn } from 'node:child_process';
import { promises as fs } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { randomUUID } from 'node:crypto';
import satori from 'satori';
import { Resvg } from '@resvg/resvg-js';
import type { Slide } from './autopilot.schemas';

/**
 * Láminas con la marca (HU131): plantilla propia → SVG (satori) → PNG (resvg)
 * → JPEG (ffmpeg, Instagram solo acepta JPEG). El video vertical se arma con
 * ffmpeg a partir de las láminas 1080×1920.
 */

const BRAND = '#E11D48';
const DARK = '#0F172A';
const SLATE = '#475569';
const SOFT = '#FFF1F2';

export type SlideFormat = 'feed' | 'story';
const SIZE: Record<SlideFormat, { width: number; height: number }> = {
  feed: { width: 1080, height: 1350 },
  story: { width: 1080, height: 1920 },
};

type Font = {
  name: string;
  data: Buffer;
  weight: 400 | 600 | 700 | 800;
  style: 'normal';
};
let fonts: Promise<Font[]> | null = null;

function loadFonts(): Promise<Font[]> {
  fonts ??= (async () => {
    const file = (pkg: string, f: string) =>
      join(dirname(require.resolve(`${pkg}/package.json`)), 'files', f);
    const read = async (
      pkg: string,
      f: string,
      name: string,
      weight: Font['weight'],
    ): Promise<Font> => ({
      name,
      weight,
      style: 'normal',
      data: await fs.readFile(file(pkg, f)),
    });
    return Promise.all([
      read(
        '@fontsource/poppins',
        'poppins-latin-700-normal.woff',
        'Poppins',
        700,
      ),
      read(
        '@fontsource/poppins',
        'poppins-latin-800-normal.woff',
        'Poppins',
        800,
      ),
      read('@fontsource/inter', 'inter-latin-400-normal.woff', 'Inter', 400),
      read('@fontsource/inter', 'inter-latin-600-normal.woff', 'Inter', 600),
    ]);
  })();
  return fonts;
}

type Node = {
  type: string;
  props: { style?: Record<string, unknown>; children?: unknown };
};
const el = (
  type: string,
  style: Record<string, unknown>,
  children?: unknown,
): Node => ({ type, props: { style, children } });

/** Árbol de la lámina `i` de `n` (la primera es el gancho y la última el cierre). */
export function slideTree(
  s: Slide,
  i: number,
  n: number,
  f: SlideFormat,
): Node {
  const { width, height } = SIZE[f];
  const first = i === 0;
  const last = i === n - 1 && n > 1;
  const bg = first ? BRAND : last ? DARK : '#FFFFFF';
  const fg = first || last ? '#FFFFFF' : DARK;
  const sub = first || last ? 'rgba(255,255,255,0.85)' : SLATE;
  const pad = 96;
  const inner = width - pad * 2;
  const titleSize = first ? (f === 'story' ? 92 : 84) : f === 'story' ? 74 : 66;
  return el(
    'div',
    {
      width,
      height,
      display: 'flex',
      flexDirection: 'column',
      justifyContent: 'space-between',
      background: bg,
      padding: `${pad}px ${pad}px ${pad}px ${pad}px`,
      boxSizing: 'border-box',
      fontFamily: 'Inter',
    },
    [
      el('div', { display: 'flex', alignItems: 'center', gap: 18 }, [
        el(
          'div',
          {
            width: 56,
            height: 56,
            borderRadius: 9999,
            background: first || last ? '#FFFFFF' : BRAND,
            color: first || last ? BRAND : '#FFFFFF',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontFamily: 'Poppins',
            fontWeight: 800,
            fontSize: 30,
          },
          'M',
        ),
        el(
          'div',
          { fontFamily: 'Poppins', fontWeight: 700, fontSize: 32, color: fg },
          'Maya CRM',
        ),
      ]),
      el(
        'div',
        {
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          gap: 40,
          width: inner,
          height: height - pad * 2 - 56 - 40 - 80,
        },
        [
          !first && !last
            ? el(
                'div',
                {
                  display: 'flex',
                  alignSelf: 'flex-start',
                  background: SOFT,
                  color: BRAND,
                  borderRadius: 9999,
                  padding: '10px 28px',
                  fontWeight: 600,
                  fontSize: 30,
                },
                `${i}`,
              )
            : null,
          el(
            'div',
            {
              fontFamily: 'Poppins',
              fontWeight: first ? 800 : 700,
              fontSize: titleSize,
              lineHeight: 1.12,
              color: fg,
              width: inner,
            },
            s.title,
          ),
          s.body
            ? el(
                'div',
                {
                  fontSize: f === 'story' ? 46 : 42,
                  lineHeight: 1.4,
                  color: sub,
                  width: inner,
                },
                s.body,
              )
            : null,
        ].filter(Boolean),
      ),
      el(
        'div',
        {
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          width: inner,
          fontSize: 30,
          fontWeight: 600,
          color: sub,
        },
        [
          el('div', { display: 'flex' }, 'mayacrm.site'),
          el('div', { display: 'flex' }, first ? 'Desliza' : `${i + 1}/${n}`),
        ],
      ),
    ],
  );
}

export async function slidePng(
  s: Slide,
  i: number,
  n: number,
  f: SlideFormat,
): Promise<Buffer> {
  const { width, height } = SIZE[f];
  const svg = await satori(slideTree(s, i, n, f), {
    width,
    height,
    fonts: await loadFonts(),
  });
  return new Resvg(svg, { fitTo: { mode: 'width', value: width } })
    .render()
    .asPng();
}

const ffmpegBin = () => process.env.FFMPEG_PATH || 'ffmpeg';

function ffmpeg(args: string[], input?: Buffer, timeoutMs = 120_000) {
  return new Promise<Buffer>((resolve, reject) => {
    const proc = spawn(ffmpegBin(), args, {
      stdio: [input ? 'pipe' : 'ignore', 'pipe', 'pipe'],
    });
    const out: Buffer[] = [];
    let stderr = '';
    proc.stdout!.on('data', (d: Buffer) => out.push(d));
    proc.stderr!.on('data', (d: Buffer) => {
      stderr = (stderr + d.toString()).slice(-2000);
    });
    const timer = setTimeout(() => {
      proc.kill('SIGKILL');
      reject(new Error('ffmpeg tardó demasiado'));
    }, timeoutMs);
    proc.on('error', (e) => {
      clearTimeout(timer);
      reject(e);
    });
    proc.on('close', (code) => {
      clearTimeout(timer);
      if (code === 0) resolve(Buffer.concat(out));
      else
        reject(
          new Error(`ffmpeg salió con ${code}: ${stderr.trim().slice(-300)}`),
        );
    });
    if (input && proc.stdin) proc.stdin.end(input);
  });
}

export function pngToJpeg(png: Buffer): Promise<Buffer> {
  return ffmpeg(
    [
      '-hide_banner',
      '-loglevel',
      'error',
      '-f',
      'png_pipe',
      '-i',
      'pipe:0',
      '-q:v',
      '2',
      '-f',
      'mjpeg',
      'pipe:1',
    ],
    png,
  );
}

export const SECONDS_PER_SLIDE = 4.5;
const FADE = 0.5;

/** Argumentos de ffmpeg para el video: láminas encadenadas con fundido y audio mudo. */
export function videoArgs(files: string[], out: string): string[] {
  const inputs = files.flatMap((f) => [
    '-loop',
    '1',
    '-t',
    String(SECONDS_PER_SLIDE),
    '-i',
    f,
  ]);
  const n = files.length;
  const total = n * SECONDS_PER_SLIDE - (n - 1) * FADE;
  const chains: string[] = files.map(
    (_, i) => `[${i}:v]scale=1080:1920,setsar=1,fps=30,format=yuv420p[v${i}]`,
  );
  let prev = 'v0';
  for (let i = 1; i < n; i++) {
    const offset = (i * (SECONDS_PER_SLIDE - FADE)).toFixed(2);
    const label = i === n - 1 ? 'vout' : `x${i}`;
    chains.push(
      `[${prev}][v${i}]xfade=transition=fade:duration=${FADE}:offset=${offset}[${label}]`,
    );
    prev = label;
  }
  if (n === 1) chains.push('[v0]null[vout]');
  return [
    '-hide_banner',
    '-loglevel',
    'error',
    '-y',
    ...inputs,
    '-f',
    'lavfi',
    '-t',
    total.toFixed(2),
    '-i',
    'anullsrc=channel_layout=stereo:sample_rate=44100',
    '-filter_complex',
    chains.join(';'),
    '-map',
    '[vout]',
    '-map',
    `${n}:a`,
    '-c:v',
    'libx264',
    '-preset',
    'veryfast',
    '-crf',
    '23',
    '-pix_fmt',
    'yuv420p',
    '-c:a',
    'aac',
    '-b:a',
    '64k',
    '-shortest',
    '-movflags',
    '+faststart',
    out,
  ];
}

/** Video vertical MP4 a partir de las láminas 1080×1920. */
export async function storyVideo(pngs: Buffer[]): Promise<Buffer> {
  const dir = join(tmpdir(), `maya-video-${randomUUID()}`);
  await fs.mkdir(dir, { recursive: true });
  try {
    const files = await Promise.all(
      pngs.map(async (b, i) => {
        const p = join(dir, `s${i}.png`);
        await fs.writeFile(p, b);
        return p;
      }),
    );
    const out = join(dir, 'out.mp4');
    await ffmpeg(videoArgs(files, out), undefined, 300_000);
    return await fs.readFile(out);
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
}
