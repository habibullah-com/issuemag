// Makes the GitHub Pages version of site/: there the site sits in a sub-folder, so every root path (/assets/…) gets that folder in front.
// PDFs are not in this copy, so their links go to issuemag.bd.  Usage: node _tools/build-pages.cjs issuemag [out folder]
const fs = require("fs"), path = require("path");
const NAME = process.argv[2] || "", BASE = "/" + NAME, OUT = path.resolve(process.argv[3] || "_site"), SRC = path.join(__dirname, "..", "site");
if (!/^[\w.-]+$/.test(NAME)) throw new Error("give the sub-folder, e.g. issuemag");

const ROOT = /(["'`(=\s,])\/(assets|fonts|pages|epub|i|privacy\.html|manifest\.json|sw\.js|favicon\.ico)(?=[\/"'`?)#\s])/g;
const fix = (t, name) => {
  t = t.replace(ROOT, `$1${BASE}/$2`)
    .replace(/href="\/(["#])/g, `href="${BASE}/$1`)
    .replaceAll("${location.origin}/i/", "${location.origin}" + BASE + "/i/")
    .replace(/href="\/pdf\//g, 'target="_blank" href="https://issuemag.bd/pdf/').replace(/(["'`])\/pdf\//g, "$1https://issuemag.bd/pdf/");
  if (name === "manifest.json") t = t.replace(/"(start_url|scope)": "\/"/g, `"$1": "${BASE}/"`);
  if (name === "index.html") t = t.replaceAll('getRegistration("/")', `getRegistration("${BASE}/")`);
  return t;
};
fs.rmSync(OUT, {recursive: true, force: true});
fs.cpSync(SRC, OUT, {recursive: true, filter: f => !/^_(headers|redirects)$/.test(path.basename(f))});
fs.writeFileSync(path.join(OUT, ".nojekyll"), "");
let n = 0; const left = [];
for (const f of fs.readdirSync(OUT, {recursive: true})) {
  if (!/\.(html|css|js|json)$/.test(f) || /page-flip\.js$/.test(f)) continue;
  const p = path.join(OUT, f), a = fs.readFileSync(p, "utf8"), b = fix(a, f.replace(/\\/g, "/"));
  if (b !== a) { fs.writeFileSync(p, b); n++; }
  for (const m of b.matchAll(/["'`(]\/(?:assets|fonts|pages|epub|pdf|i)\/[^"'`)\s]{0,40}/g)) left.push(f + ": " + m[0]);
}
if (left.length) throw new Error("root paths left:\n" + left.slice(0, 10).join("\n"));
console.log(`${n} files adjusted for ${BASE}`);
