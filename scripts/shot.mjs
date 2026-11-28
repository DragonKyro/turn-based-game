// Screenshot a page with headless Chrome, for checking art and UI without a human.
//
//   node scripts/shot.mjs <url> <out.png> [--size 1280x800] [--wait 2500]
//
// Start the dev server first (npx vite --port 5180 --strictPort), then e.g.
//   node scripts/shot.mjs http://localhost:5180/turn-based-game/preview/map-art.html shots/map.png
// Pages under preview/ are dev-only harnesses (not part of the production build).
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

const args = process.argv.slice(2);
const url = args[0];
const out = resolve(args[1] ?? 'shots/shot.png');
const opt = (name, dflt) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : dflt;
};
const [w, h] = opt('--size', '1280x800').split('x').map(Number);
const wait = Number(opt('--wait', '2500'));

if (!url) {
  console.error('usage: node scripts/shot.mjs <url> <out.png> [--size WxH] [--wait ms]');
  process.exit(1);
}

const candidates = [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/usr/bin/google-chrome',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
];
const chrome = candidates.find((p) => existsSync(p));
if (!chrome) {
  console.error('shot: no Chrome / Edge found');
  process.exit(1);
}
mkdirSync(dirname(out), { recursive: true });
execFileSync(
  chrome,
  [
    '--headless=new',
    '--disable-gpu',
    '--hide-scrollbars',
    '--force-device-scale-factor=1',
    `--window-size=${w},${h}`,
    `--virtual-time-budget=${wait}`,
    `--screenshot=${out}`,
    url,
  ],
  { stdio: ['ignore', 'ignore', 'pipe'] },
);
console.log(`shot: ${out}`);
