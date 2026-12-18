// Mirror https://issuemag.bd into ../site (root-relative paths kept; serve ../site as web root).
// Skips /pdf/ (robots.txt Disallow) and /api/* (live endpoints).
const fs = require("fs"), path = require("path");
const ORIGIN = "https://issuemag.bd";
const OUT = path.join(__dirname, "..", "site");
const seen = new Set(), queue = [], failed = [];

const add = u => {
  if (!u || u.includes("${") || u.startsWith("data:")) return;
  let url;
  try { url = new URL(u.replace(/&amp;/g, "&"), ORIGIN + "/"); } catch { return; }
  if (url.origin !== ORIGIN || /^\/(pdf|api)\//.test(url.pathname)) return;
  const key = url.pathname;
  if (!seen.has(key)) { seen.add(key); queue.push(key); }
};
const local = p => path.join(OUT, decodeURIComponent(p.endsWith("/") ? p + "index.html" : p));

async function get(p) {
  for (let i = 0; i < 3; i++) {
    try {
      const r = await fetch(ORIGIN + p, { headers: { "User-Agent": "Mozilla/5.0 site-mirror" } });
      if (r.status === 404) return null;
      if (!r.ok) throw new Error(r.status);
      return Buffer.from(await r.arrayBuffer());
    } catch (e) { if (i === 2) throw e; }
  }
}

function scan(p, text) {
  // literal refs in HTML/CSS/JS
  for (const m of text.matchAll(/(?:href|src)=["']([^"']+)["']/g)) add(m[1]);
  for (const m of text.matchAll(/srcset=["']([^"']+)["']/g)) m[1].split(",").forEach(s => add(s.trim().split(/\s+/)[0]));
  for (const m of text.matchAll(/url\(\s*["']?([^"')]+)["']?\s*\)/g)) add(new URL(m[1], ORIGIN + p).href);
  for (const m of text.matchAll(/["'`](\/(?:assets|fonts|i)\/[^"'`\s?#]+)/g)) add(m[1]);
  // JSON image fields + issue/article structure
  if (p.endsWith(".json")) {
    let j; try { j = JSON.parse(text); } catch { return; }
    const issue = j.issue;
    const walk = o => {
      if (Array.isArray(o)) return o.forEach(walk);
      if (!o || typeof o !== "object") return;
      if (issue && typeof o.banner === "string") ["", "-560"].forEach(s => add(`/assets/articles/${issue}/${o.banner}${s}.jpg`));
      if (issue && typeof o.src === "string") add(`/assets/articles/${issue}/${o.src}`);
      if (typeof o.i === "string" && typeof o.b === "string") ["", "-560"].forEach(s => add(`/assets/articles/${o.i}/${o.b}${s}.jpg`));
      for (const k of ["img", "img_m", "video"]) if (typeof o[k] === "string") add(o[k]);
      if (Array.isArray(o.icons)) o.icons.forEach(ic => add(ic.src));
      Object.values(o).forEach(walk);
    };
    walk(j);
  }
  // ISSUES list on the home page -> covers + per-issue data
  for (const m of text.matchAll(/file:"([^"]+)"/g)) {
    ["-800.jpg", "-400.jpg", "-gray.jpg"].forEach(s => add(`/assets/covers/${m[1]}${s}`));
    add(`/assets/articles/${m[1]}/articles.json`);
    add(`/i/${m[1]}/`);
  }
}

(async () => {
  const sm = (await get("/sitemap.xml")).toString();
  ["/", "/robots.txt", "/sitemap.xml", "/manifest.json", "/sw.js", "/favicon.ico", "/privacy.html",
   "/assets/articles/index.json", "/assets/ads.json", "/assets/brand/og-image.jpg"].forEach(add);
  for (const m of sm.matchAll(/<loc>([^<]+)<\/loc>/g)) add(m[1]);

  let done = 0;
  const worker = async () => {
    while (queue.length) {
      const p = queue.shift();
      try {
        const buf = await get(p);
        if (!buf) { failed.push("404 " + p); continue; }
        const f = local(p);
        fs.mkdirSync(path.dirname(f), { recursive: true });
        fs.writeFileSync(f, buf);
        if (/\.(html?|css|js|json|xml|webmanifest)$|\/$/.test(p)) scan(p, buf.toString("utf8"));
      } catch (e) { failed.push(`ERR ${p} ${e.message}`); }
      if (++done % 50 === 0) console.log(done, "files,", queue.length, "queued");
    }
  };
  // workers exit when queue drains; loop until no new work appears
  while (queue.length) await Promise.all(Array.from({ length: 8 }, worker));
  console.log(`done: ${done} fetched, ${failed.length} failed`);
  fs.writeFileSync(path.join(__dirname, "failed.txt"), failed.join("\n"));
})();
