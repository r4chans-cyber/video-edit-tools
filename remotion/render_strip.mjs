// Renders the caption strip in pieces (restartable: finished pieces are skipped). node render_strip.mjs <out dir> [scale]
// scale (e.g. 0.5) = quick preview strip: rendered smaller and always overwritten (no skipping)
import {bundle} from '@remotion/bundler';
import {renderMedia, selectComposition} from '@remotion/renderer';
import fs from 'fs';
const dir = process.argv[2];
const scale = Number(process.argv[3] || 1);
const serveUrl = await bundle({entryPoint: './src/index.ts'});
const opts = {codec: 'prores', proResProfile: '4444', imageFormat: 'png', pixelFormat: 'yuva444p10le', muted: true, colorSpace: 'bt709', serveUrl, concurrency: 10, logLevel: 'error', scale};
const top = await selectComposition({serveUrl, id: 'Top'});
await renderMedia({...opts, composition: top, outputLocation: `${dir}/top.mov`});
const composition = await selectComposition({serveUrl, id: 'Strip'});
const N = 9000, total = composition.durationInFrames;
for (let a = 0; a < total; a += N) {
  const f = `${dir}/s${String(a).padStart(6, '0')}.mov`;
  if (scale === 1 && fs.existsSync(f)) continue;
  const t = Date.now();
  await renderMedia({...opts, composition, frameRange: [a, Math.min(total, a + N) - 1], outputLocation: f.replace('.mov', '_tmp.mov')});
  fs.renameSync(f.replace('.mov', '_tmp.mov'), f);
  console.log(f, ((Date.now() - t) / 1000).toFixed(0) + 's');
}
console.log('done', total);
