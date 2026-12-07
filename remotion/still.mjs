// node still.mjs <composition> <frames.txt> <out dir>
import {bundle} from '@remotion/bundler';
import {renderStill, selectComposition, openBrowser} from '@remotion/renderer';
import fs from 'fs';
const [, , id, list, dir] = process.argv;
const serveUrl = await bundle({entryPoint: './src/index.ts'});
const b = await openBrowser('chrome');
const composition = await selectComposition({serveUrl, id, puppeteerInstance: b});
let i = 0;
for (const f of fs.readFileSync(list, 'utf8').trim().split(/\s+/)) {
  await renderStill({composition, serveUrl, frame: Math.min(+f, composition.durationInFrames - 1), output: `${dir}/${String(i++).padStart(3, '0')}.png`, puppeteerInstance: b, imageFormat: 'png'});
}
await b.close({silent: true});
