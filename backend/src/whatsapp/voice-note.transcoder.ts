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
 * Se usa un archivo temporal de entrada (no un pipe): un MP4 con el `moov` al
 * final no se puede leer desde stdin.
 */
export async function toOggOpus(input: Buffer): Promise<Buffer> {
  const base = join(tmpdir(), `voz-${randomUUID()}`);
  const inPath = `${base}.in`;
  const outPath = `${base}.ogg`;
  await fs.writeFile(inPath, input);
  try {
    await runFfmpeg([
      '-hide_banner',
      '-loglevel',
      'error',
      '-y',
      '-i',
      inPath,
      '-vn',
      '-ac',
      '1',
      '-ar',
      '48000',
      '-c:a',
      'libopus',
      '-b:a',
      '32k',
      '-application',
      'voip',
      '-f',
      'ogg',
      outPath,
    ]);
    return await fs.readFile(outPath);
  } finally {
    await Promise.all([
      fs.rm(inPath, { force: true }),
      fs.rm(outPath, { force: true }),
    ]);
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
