// Drive the app in headless Chrome over the DevTools protocol: click, press keys, evaluate
// JS, take screenshots, and print the page's console errors. For testing without a human.
//
//   node scripts/drive.mjs <url> [--size 1280x800] --steps '<json>'
//
// Steps (JSON array):
//   ["wait", ms]            ["shot", "shots/x.png"]      ["click", x, y]   (CSS px)
//   ["move", x, y]          ["key", "e"]                 ["eval", "js expression"] (prints result)
//   ["waitFor", "js expression that becomes truthy", timeoutMs]
// In dev builds the app exposes window.__gf = { useGame, useBoardUi, useNav, ctl }.
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const args = process.argv.slice(2);
const url = args[0];
const opt = (n, d) => (args.includes(n) ? args[args.indexOf(n) + 1] : d);
const [W, H] = opt('--size', '1280x800').split('x').map(Number);
const steps = JSON.parse(opt('--steps', '[]'));

const browser = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', '/usr/bin/google-chrome'].find((b) => existsSync(b));
const profile = mkdtempSync(join(tmpdir(), 'gridfall-chrome-'));
const proc = spawn(browser, ['--headless=new', '--disable-gpu', '--no-first-run', '--hide-scrollbars', '--autoplay-policy=no-user-gesture-required', `--user-data-dir=${profile}`, '--remote-debugging-port=0', 'about:blank'], { stdio: 'ignore' });

async function waitForFile(path, ms) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    if (existsSync(path)) {
      const t = readFileSync(path, 'utf8');
      if (t.includes('\n')) return t;
    }
    await sleep(100);
  }
  throw new Error('browser did not start');
}

const port = (await waitForFile(join(profile, 'DevToolsActivePort'), 15000)).split('\n')[0].trim();
const page = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find((t) => t.type === 'page');
const ws = new WebSocket(page.webSocketDebuggerUrl);
let id = 0;
const pending = new Map();
ws.onmessage = (ev) => {
  const msg = JSON.parse(typeof ev.data === 'string' ? ev.data : ev.data.toString());
  if (msg.id && pending.has(msg.id)) {
    const { ok, fail } = pending.get(msg.id);
    pending.delete(msg.id);
    msg.error ? fail(new Error(msg.error.message)) : ok(msg.result);
  } else if (msg.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(msg.params.type)) {
    console.log(`[console.${msg.params.type}]`, msg.params.args.map((a) => a.value ?? a.description ?? '').join(' ').slice(0, 600));
  } else if (msg.method === 'Runtime.exceptionThrown') {
    const d = msg.params.exceptionDetails;
    console.log('[exception]', (d.exception?.description ?? d.text).slice(0, 800));
  }
};
await new Promise((r, j) => ((ws.onopen = r), (ws.onerror = j)));
const send = (method, params = {}) =>
  new Promise((ok, fail) => {
    const n = ++id;
    pending.set(n, { ok, fail });
    ws.send(JSON.stringify({ id: n, method, params }));
  });
const evaluate = async (expression) => {
  const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (r.exceptionDetails) return `!! ${r.exceptionDetails.exception?.description ?? r.exceptionDetails.text}`;
  return r.result?.value;
};

await send('Page.enable');
await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: false });
await send('Page.navigate', { url });
await sleep(1500);

for (const s of steps) {
  const [cmd, a, b, c] = s;
  if (cmd === 'wait') await sleep(a);
  else if (cmd === 'shot') {
    const shot = await send('Page.captureScreenshot', { format: 'png' });
    mkdirSync(dirname(a), { recursive: true });
    writeFileSync(a, Buffer.from(shot.data, 'base64'));
    console.log('shot', a);
  } else if (cmd === 'click' || cmd === 'move') {
    await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: a, y: b, pointerType: 'mouse' });
    if (cmd === 'click') {
      await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: a, y: b, button: 'left', clickCount: 1, pointerType: 'mouse' });
      await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: a, y: b, button: 'left', clickCount: 1, pointerType: 'mouse' });
    }
    await sleep(120);
  } else if (cmd === 'key') {
    await send('Input.dispatchKeyEvent', { type: 'keyDown', key: a, text: a.length === 1 ? a : undefined });
    await send('Input.dispatchKeyEvent', { type: 'keyUp', key: a });
    await sleep(80);
  } else if (cmd === 'eval') console.log('eval:', JSON.stringify(await evaluate(a)));
  else if (cmd === 'waitFor') {
    const end = Date.now() + (b ?? 20000);
    let ok = false;
    while (Date.now() < end) {
      if (await evaluate(a)) {
        ok = true;
        break;
      }
      await sleep(200);
    }
    console.log(`waitFor ${ok ? 'ok' : 'TIMEOUT'}: ${a}`);
    void c;
  }
}

ws.close();
proc.kill();
await sleep(300);
rmSync(profile, { recursive: true, force: true });
