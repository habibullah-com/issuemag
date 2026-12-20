// Draws the demo ads to site/assets/ads/ with headless Chrome: node _tools/render-ads.mjs
import {spawn} from "child_process"; import fs from "fs"; import os from "os"; import path from "path"; import {pathToFileURL, fileURLToPath} from "url";
const here = path.dirname(fileURLToPath(import.meta.url)), out = path.join(here, "../site/assets/ads");
const JOBS = [["ad-demo.html?s", 2400, 320, "demo-quran-strip-d"], ["ad-demo.html?t", 1200, 600, "demo-quran-strip-m"],
  ["ad-timeline.html?1", 800, 1131, "demo-time-1"], ["ad-timeline.html?2", 800, 1131, "demo-time-2"], ["ad-timeline.html?3", 800, 1131, "demo-time-3"],
  ["ad-timeline.html?1w", 1200, 750, "demo-feed-1"], ["ad-timeline.html?2w", 1200, 750, "demo-feed-2"], ["ad-timeline.html?3w", 1200, 750, "demo-feed-3"],
  ...[1, 2, 3].flatMap(i => [[`ad-timeline.html?${i}s`, 2400, 600, `demo-banner-${i}-d`], [`ad-timeline.html?${i}p`, 1200, 600, `demo-banner-${i}-m`]])];
const ch = spawn(process.env.CHROME || "C:/Program Files/Google/Chrome/Application/chrome.exe", ["--headless=new", "--remote-debugging-port=9381", "--allow-file-access-from-files", "--user-data-dir=" + fs.mkdtempSync(path.join(os.tmpdir(), "ads-")), "--hide-scrollbars", "about:blank"], {stdio: "ignore"});
const sleep = t => new Promise(r => setTimeout(r, t));
let ws; for (let i = 0; i < 40 && !ws; i++) { await sleep(250); try { ws = (await (await fetch("http://127.0.0.1:9381/json")).json()).find(x => x.type === "page")?.webSocketDebuggerUrl; } catch {} }
const s = new WebSocket(ws); await new Promise(r => s.onopen = r); let id = 0; const p = {};
s.onmessage = m => { const d = JSON.parse(m.data); if (d.id) p[d.id](d.result); };
const c = (method, params = {}) => new Promise(r => { p[++id] = r; s.send(JSON.stringify({id, method, params})); });
for (const [f, w, h, name] of JOBS) {
  const [file, q] = f.split("?");
  await c("Emulation.setDeviceMetricsOverride", {width: w, height: h, deviceScaleFactor: 1, mobile: false});
  await c("Page.navigate", {url: pathToFileURL(path.join(here, file)).href + "?" + q}); await sleep(1500);
  await c("Runtime.evaluate", {expression: "document.fonts.ready.then(() => 1)", awaitPromise: true});
  fs.writeFileSync(path.join(out, name + ".jpg"), Buffer.from((await c("Page.captureScreenshot", {format: "jpeg", quality: 86})).data, "base64")); console.log(name);
}
s.close(); ch.kill();
