import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  SECONDS_PER_SLIDE,
  pngToJpeg,
  slidePng,
  slideTree,
  storyVideo,
  videoArgs,
} from './render';

const hasFfmpeg = (() => {
  try {
    execFileSync(process.env.FFMPEG_PATH || 'ffmpeg', ['-version'], {
      stdio: 'ignore',
    });
    return true;
  } catch {
    return false;
  }
})();
const withFfmpeg = hasFfmpeg ? it : it.skip;

const slides = [
  { title: '3 errores al vender por WhatsApp', body: 'Y cómo evitarlos hoy.' },
  {
    title: 'Responder tarde',
    body: 'El cliente escribe a tres empresas y compra a la primera que contesta.',
  },
  { title: 'Escríbenos', body: 'Guía completa en mayacrm.site/guias' },
];

describe('render de láminas y video (HU131)', () => {
  it('la primera lámina es el gancho y la última el cierre, con el paginado', () => {
    const tree = JSON.stringify(slideTree(slides[1], 1, 3, 'feed'));
    expect(tree).toContain('Responder tarde');
    expect(tree).toContain('2/3');
    expect(JSON.stringify(slideTree(slides[0], 0, 3, 'feed'))).toContain(
      'Desliza',
    );
  });

  it('dibuja un PNG del tamaño de cada formato', async () => {
    const png = await slidePng(slides[1], 1, 3, 'feed');
    expect(png.subarray(1, 4).toString()).toBe('PNG');
    // Ancho y alto en la cabecera IHDR.
    expect(png.readUInt32BE(16)).toBe(1080);
    expect(png.readUInt32BE(20)).toBe(1350);
    const story = await slidePng(slides[0], 0, 3, 'story');
    expect(story.readUInt32BE(20)).toBe(1920);
    if (process.env.RENDER_OUT)
      writeFileSync(join(process.env.RENDER_OUT, 'slide.png'), png);
  }, 30_000);

  it('el video encadena las láminas con fundido y lleva audio mudo', () => {
    const args = videoArgs(['a.png', 'b.png', 'c.png'], 'out.mp4');
    const filter = args[args.indexOf('-filter_complex') + 1];
    expect(filter.match(/xfade/g)).toHaveLength(2);
    expect(filter).toContain(
      `offset=${(2 * (SECONDS_PER_SLIDE - 0.5)).toFixed(2)}`,
    );
    expect(args).toContain('anullsrc=channel_layout=stereo:sample_rate=44100');
    expect(args.at(-1)).toBe('out.mp4');
  });

  withFfmpeg(
    'convierte a JPEG y arma un MP4 real',
    async () => {
      const pngs = await Promise.all(
        slides.map((s, i) => slidePng(s, i, slides.length, 'story')),
      );
      const jpg = await pngToJpeg(pngs[0]);
      expect(jpg[0]).toBe(0xff);
      expect(jpg[1]).toBe(0xd8);
      const mp4 = await storyVideo(pngs);
      expect(mp4.subarray(4, 8).toString()).toBe('ftyp');
      if (process.env.RENDER_OUT) {
        writeFileSync(join(process.env.RENDER_OUT, 'video.mp4'), mp4);
        writeFileSync(join(process.env.RENDER_OUT, 'hook.jpg'), jpg);
      }
    },
    120_000,
  );
});
