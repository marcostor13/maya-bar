import { spawn } from 'child_process';
import { promises as fs } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { randomUUID } from 'crypto';

/** Una nota de voz no debería tardar más que esto en convertirse. */
const TIMEOUT_MS = 60_000;

/**
 * Convierte un audio a OGG/Opus mono, el formato de notas de voz de WhatsApp.
 *
 * Chrome graba las notas de voz como MP4 fragmentado (AAC) y, desde octubre de
 * 2026, la revisión de medios de Meta las rechaza con #131053 ("Media file
 * scrutiny failed"). OGG/Opus es el formato que Meta documenta para voz.
 *
 * Convertir directo del MP4 no basta: el OGG hereda las etiquetas del MP4
 * (`major_brand`, `handler_name`…) y un inicio negativo, y Meta lo clasifica
 * como `application/octet-stream`. Por eso se pasa primero a WAV (PCM) sin
 * metadatos y de ahí a OGG/Opus limpio, empezando en cero.
 *
 * Se usan archivos temporales (no pipes): un MP4 con el `moov` al final no se
 * puede leer desde stdin.
 */
export async function toOggOpus(input: Buffer): Promise<Buffer> {
  const base = join(tmpdir(), `voz-${randomUUID()}`);
  const inPath = `${base}.in`;
  const wavPath = `${base}.wav`;
  const outPath = `${base}.ogg`;
  await fs.writeFile(inPath, input);
  const common = ['-hide_banner', '-loglevel', 'error', '-y'];
  const clean = [
    '-map_metadata',
    '-1',
    '-map_chapters',
    '-1',
    '-fflags',
    '+bitexact',
  ];
  try {
    await runFfmpeg([
      ...common,
      '-i',
      inPath,
      '-vn',
      '-ac',
      '1',
      '-ar',
      '48000',
      '-c:a',
      'pcm_s16le',
      ...clean,
      '-f',
      'wav',
      wavPath,
    ]);
    await runFfmpeg([
      ...common,
      '-i',
      wavPath,
      '-c:a',
      'libopus',
      '-b:a',
      '32k',
      '-application',
      'voip',
      ...clean,
      '-flags:a',
      '+bitexact',
      '-f',
      'ogg',
      outPath,
    ]);
    return await fs.readFile(outPath);
  } finally {
    await Promise.all(
      [inPath, wavPath, outPath].map((p) => fs.rm(p, { force: true })),
    );
  }
}

function runFfmpeg(args: string[]): Promise<void> {
  return new Promise((resolve, reject) => {
    const proc = spawn(process.env.FFMPEG_PATH || 'ffmpeg', args, {
      stdio: ['ignore', 'ignore', 'pipe'],
    });
    let stderr = '';
    proc.stderr.on('data', (d: Buffer) => {
      stderr += d.toString();
    });
    const timer = setTimeout(() => {
      proc.kill('SIGKILL');
      reject(new Error('ffmpeg tardó demasiado'));
    }, TIMEOUT_MS);
    proc.on('error', (err) => {
      clearTimeout(timer);
      reject(err);
    });
    proc.on('close', (code) => {
      clearTimeout(timer);
      if (code === 0) resolve();
      else
        reject(
          new Error(`ffmpeg salió con ${code}: ${stderr.trim().slice(0, 300)}`),
        );
    });
  });
}
