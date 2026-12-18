/* The magazine as a book you leaf through: two pages side by side on wide screens, one on phones.
   Pages: /pages/<issue>/p001.jpg (800x1132) and /pages/<issue>/t/p001.jpg (thumbnails), one per PDF page.
   Uses helpers from index.html (bnNum, esc, ICON, store, share, toast, loadArticles, whoosh, closeBook …). */
const Book = (() => {
  const RATIO = 800 / 1132, root = document.getElementById("book");
  const I = {
    prev: "M15 18l-6-6 6-6", next: "M9 18l6-6-6-6", toc: "M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01", grid: "M4 4h6v7H4zM14 4h6v7h-6zM4 14h6v6H4zM14 14h6v6h-6z",
    zoom: "M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM21 21l-5-5M8 11h6M11 8v6", out: "M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM21 21l-5-5M8 11h6",
    on: "M4 9v6h4l5 4V5L8 9zM16.5 8.5a5 5 0 0 1 0 7M19 6a9 9 0 0 1 0 12", off: "M4 9v6h4l5 4V5L8 9zM17 9.5l5 5M22 9.5l-5 5",
    full: "M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5", x: "M6 6l12 12M18 6 6 18", text: "M4 6h16M4 11h16M4 16h10"
  };
  const svg = k => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${I[k]}"/></svg>`;
  const $ = s => root.querySelector(s);
  const file = (n, small) => `/pages/${it.file}/${small ? "t/" : ""}p${String(n).padStart(3, "0")}.jpg`;
  let it, n, pf = null, cur = 0, two = true, pw = 0, ph = 0, zoom = 1, px = 0, py = 0, imgs = [], sound = true, timer = 0, rz = 0, wheelAt = 0, panel = "";

  /* ---- layout ---- */
  function size(){
    const r = $(".bk-stage").getBoundingClientRect(), gap = r.width > 760 ? 180 : 24, W = r.width - gap, H = r.height - 14;
    two = r.width > 760 && W / 2 > H * RATIO * .62;                    // a tall, narrow screen reads better one page at a time
    ph = Math.floor(Math.min(H, W / (two ? 2 : 1) / RATIO)); pw = Math.floor(ph * RATIO);
  }
  function build(){
    size();
    if (pf) { try { pf.destroy(); } catch (e) {} pf = null; }
    const shift = $(".bk-shift");
    shift.querySelector(".bk-host")?.remove();
    shift.style.width = pw * (two ? 2 : 1) + "px"; shift.style.height = ph + "px"; shift.classList.toggle("two", two);
    const host = document.createElement("div"); host.className = "bk-host"; host.style.cssText = `width:100%;height:100%`;
    host.innerHTML = `<div class="bk-b"></div>`; shift.prepend(host);
    const pages = Array.from({length: n}, (_, i) => { const d = document.createElement("div"); d.className = "bk-p"; d.innerHTML = `<img alt="পৃষ্ঠা ${bnNum(i + 1)}" draggable="false">`; return d; });
    imgs = pages.map(p => p.firstChild);
    need(cur);
    pf = new St.PageFlip(host.firstChild, {width: pw, height: ph, size: "fixed", showCover: true, usePortrait: true, startPage: cur, flippingTime: 850, maxShadowOpacity: .5,
      mobileScrollSupport: false, swipeDistance: 24, autoSize: true});
    pf.loadFromHTML(pages);
    pf.on("flip", e => { if (!voiced) rustle(); voiced = false; cur = e.data; sync(); });   // a page dragged over by hand never says "flipping": it sounds as it lands
    pf.on("changeState", e => { if (e.data === "flipping") rustle(); });
    sync();
  }
  /* only the pages around the open one are downloaded */
  function need(i){
    const at = [];
    for (let k = Math.max(0, i - 3); k <= Math.min(n - 1, i + 5); k++) { if (!imgs[k].src) imgs[k].src = file(k + 1); if (k >= i && k <= i + 1) at.push(imgs[k]); }
    return Promise.race([Promise.all(at.map(m => m.decode().catch(() => {}))), new Promise(r => setTimeout(r, 1500))]);
  }
  const lastAlone = () => two && n % 2 === 0;
  /* the first page of the opening that holds page i */
  const open = i => { i = Math.max(0, Math.min(n - 1, i)); return two && i > 0 ? (i % 2 ? i : i - 1) : i; };
  function centre(i){                                                  // a closed book (front or back cover) sits in the middle
    const s = !two ? 0 : i === 0 ? -pw / 2 : lastAlone() && i >= n - 1 ? pw / 2 : 0;
    $(".bk-shift").style.transform = `translateX(${s}px)`;
  }
  function sync(){
    need(cur); centre(cur);
    const b = two && cur > 0 && cur + 1 < n ? cur + 2 : 0;
    $(".bk-no").innerHTML = `${bnNum(cur + 1)}${b ? "–" + bnNum(b) : ""} <small>/ ${bnNum(n)}</small>`;
    const r = $(".bk-bar input"); r.value = cur + 1; r.setAttribute("aria-valuetext", `পৃষ্ঠা ${bnNum(cur + 1)}`);
    root.querySelectorAll("[data-b=prev]").forEach(x => x.disabled = cur <= 0); root.querySelectorAll("[data-b=next]").forEach(x => x.disabled = cur >= n - 1 || !!(b && b >= n));
    $(".bk-edge.l").style.width = two && cur > 0 ? 2 + cur / n * 9 + "px" : 0;
    $(".bk-edge.r").style.width = two && cur < n - 1 ? 2 + (n - cur) / n * 9 + "px" : 0;
    const seen = store.get("issuemag-pages", {}); seen[it.file] = cur; store.set("issuemag-pages", seen);
    mark();
  }

  /* ---- turning ---- */
let voiced = false, paper = null;
  function rustle(){                                                   // paper: a bright brush with a little crackle, then a soft landing
    voiced = true;
    if (!sound) return;
    try {
      const a = audioOut(), t = a.currentTime + .01;
      if (!paper) {
        paper = a.createBuffer(1, Math.floor(a.sampleRate * .5), a.sampleRate);
        const d = paper.getChannelData(0); let g = 1;
        for (let k = 0; k < d.length; k++) { if (k % 90 === 0) g = .45 + Math.random() * .75; d[k] = (Math.random() * 2 - 1) * g; }
      }
      const puff = (at, dur, f0, f1, vol, q) => {
        const src = a.createBufferSource(), bp = a.createBiquadFilter(), g = a.createGain();
        src.buffer = paper; bp.type = "bandpass"; bp.Q.value = q;
        bp.frequency.setValueAtTime(f0, at); bp.frequency.exponentialRampToValueAtTime(f1, at + dur);
        g.gain.setValueAtTime(.0001, at); g.gain.exponentialRampToValueAtTime(vol, at + dur * .3); g.gain.exponentialRampToValueAtTime(.0001, at + dur);
        src.connect(bp).connect(g).connect(a._out); src.start(at); src.stop(at + dur + .02);
      };
      puff(t, .34, 1300, 4600, .3, .6); puff(t + .3, .16, 520, 180, .34, .8);
    } catch (e) {}
  }
  function go(i){
    i = open(i); clearTimeout(timer);
    if (!pf || i === cur) return;
    if (zoom > 1) setZoom(1);
    need(i).then(() => {
      if (!pf || pf.getState() === "flipping") return;
      if (reduceMotion) { pf.turnToPage(i); cur = i; sync(); return; }
      centre(i); pf.flip(i);
    });
  }
  const next = () => go(cur + (two && cur > 0 ? 2 : 1)), prev = () => go(cur - 1);

  /* fingers: the page follows the swipe, whichever spot it started from (the library would guess the direction from the spot) */
  function touch(stage){
    let t = null;
    const at = x => ({x, y: ph * .86}), W = () => pw * (two ? 2 : 1);
    stage.addEventListener("touchstart", e => {
      if (e.target.closest("button") || zoom > 1) return;
      e.stopPropagation(); clearTimeout(timer);
      t = e.touches.length === 1 && pf && pf.getState() !== "flipping" ? {x: e.touches[0].clientX, dx: 0, at: performance.now(), dir: 0} : null;
    }, {capture: true, passive: true});
    stage.addEventListener("touchmove", e => {
      if (zoom > 1) return;
      e.stopPropagation(); e.preventDefault();
      if (!t) return;
      t.dx = e.touches[0].clientX - t.x;
      if (!t.dir) {
        if (Math.abs(t.dx) < 10) return;
        const d = t.dx < 0 ? 1 : -1;
        if (d > 0 ? $(".bk-go.n").disabled : $(".bk-go.p").disabled) { t = null; return; }
        t.dir = d;
        if (!reduceMotion) pf.startUserTouch(at(d > 0 ? W() - 8 : 8));
      }
      if (!reduceMotion) pf.userMove(at((t.dir > 0 ? W() - 8 : 8) + t.dx * 1.35), true);
    }, {capture: true, passive: false});
    const end = e => {
      if (zoom > 1 || e.target.closest("button")) return;
      e.stopPropagation(); if (e.cancelable) e.preventDefault();            // no imitation mouse click after a touch
      const s = t; t = null; if (!s || !pf) return;
      if (!s.dir) {                                                    // a tap near an edge turns, in the middle does nothing
        const r = $(".bk-shift").getBoundingClientRect(), k = (s.x - r.left) / r.width;
        if (performance.now() - s.at < 350 && e.type === "touchend") { if (k > .68) next(); else if (k < .32) prev(); }
        return;
      }
      if (reduceMotion) { s.dir > 0 ? next() : prev(); return; }
      const from = (s.dir > 0 ? W() - 8 : 8) + s.dx * 1.35, turn = s.dx * -s.dir > (performance.now() - s.at < 350 ? 30 : pw * .3);
      if (!turn) { pf.userStop(at(from)); return; }
      const to = s.dir > 0 ? (two ? 10 : -pw * .9) : W() - 10, t0 = performance.now();
      const glide = now => {                                           // carry it past the middle, then the library lets it land
        if (!pf) return;
        const p = Math.min(1, (now - t0) / 220); pf.userMove(at(from + (to - from) * p), true);
        if (p < 1) requestAnimationFrame(glide); else { rustle(); pf.userStop(at(to)); }
      };
      requestAnimationFrame(glide);
    };
    stage.addEventListener("touchend", end, true); stage.addEventListener("touchcancel", end, true);
  }

  /* ---- zoom: closer look, drag to move ---- */
  function place(){
    const r = $(".bk-stage").getBoundingClientRect(), w = pw * (two ? 2 : 1) * zoom, h = ph * zoom;
    const mx = Math.max(0, (w - r.width) / 2 + 30), my = Math.max(0, (h - r.height) / 2 + 30);
    px = Math.max(-mx, Math.min(mx, px)); py = Math.max(-my, Math.min(my, py));
    $(".bk-zoom").style.transform = zoom > 1 ? `translate(${px}px,${py}px) scale(${zoom})` : "";
  }
  function setZoom(z){
    zoom = z; px = py = z > 1 ? 1e5 : 0;                               // start at the top left: where reading starts
    place();
    $(".bk-pan").hidden = z === 1;
    const b = $("[data-b=zoom]"); b.innerHTML = svg(z > 1 ? "out" : "zoom"); b.setAttribute("aria-pressed", z > 1); b.setAttribute("aria-label", b.title = z > 1 ? "ছোট করুন" : "বড় করে দেখুন");
  }
  const toggleZoom = () => setZoom(zoom > 1 ? 1 : Math.max(1.6, Math.min(2.6, 900 / pw)));

  /* ---- contents / thumbnails ---- */
  function mark(){
    const last = cur + (two && cur > 0 ? 1 : 0);
    let best = null;
    root.querySelectorAll(".bk-toc").forEach(b => { b.classList.remove("on"); if (+b.dataset.p - 1 <= last) best = b; });
    if (best) best.classList.add("on");
    root.querySelectorAll(".bk-th").forEach(b => { const i = +b.dataset.p - 1; b.classList.toggle("on", i >= cur && i <= last); });
  }
  function setPanel(k){
    panel = panel === k ? "" : k;
    const p = $(".bk-panel"), body = $(".bk-pb");
    p.classList.toggle("on", !!panel);
    root.querySelectorAll("[data-panel]").forEach(b => b.setAttribute("aria-expanded", String(b.dataset.panel === panel)));
    if (!panel) return;
    p.querySelector("h2").textContent = panel === "toc" ? "সূচিপত্র" : "সব পাতা";
    const show = h => { body.innerHTML = h; mark(); const on = body.querySelector(".on"); body.scrollTop = on ? on.offsetTop - body.clientHeight / 2 : 0; };
    if (panel === "grid") show(`<div class="bk-ths">${Array.from({length: n}, (_, i) => `<button type="button" class="bk-th" data-p="${i + 1}"><img src="${file(i + 1, true)}" alt="" loading="lazy" decoding="async">${bnNum(i + 1)}</button>`).join("")}</div>`);
    else {
      body.innerHTML = "";
      loadArticles(it).then(list => { if (panel === "toc") show(list.map(a => `<button type="button" class="bk-toc" data-p="${a.page}">${esc(a.title)}<span>${bnNum(a.page)}</span></button>`).join("")); })
        .catch(() => { body.innerHTML = `<p>সূচি আনা গেল না। একটু পরে আবার চেষ্টা করুন।</p>`; });
    }
  }

  /* ---- open / close ---- */
  function mount(issue){
    it = issue; n = it.pages; sound = store.get("issuemag-booksound", true); panel = ""; zoom = 1;
    const saved = store.get("issuemag-pages", {})[it.file];
    cur = Number.isInteger(saved) && saved > 0 && saved < n ? saved : 0;
    root.innerHTML = `
      <div class="bk-top">
        <button type="button" class="bk-back" data-b="back" aria-label="ফিরে যান">${svg("prev")}<span>${openIssue ? "সংখ্যায় ফিরুন" : "ফিরে যান"}</span></button>
        <p class="bk-t">${esc(it.topic)}<small>ইস্যু ${esc(issueName(it))} · ${MONTHS[it.m - 1]} ${bnNum(it.y)}</small></p>
        ${it.articles === true ? `<button type="button" class="bk-tx" data-b="text" aria-label="লেখা আকারে পড়ুন" title="লেখা আকারে পড়ুন">${svg("text")}<span>লেখা আকারে পড়ুন</span></button>` : ""}
        <button type="button" class="bk-ic" data-b="share" aria-label="শেয়ার করুন" title="শেয়ার করুন">${ICON.share}</button>
      </div>
      <div class="bk-stage">
        <div class="bk-zoom"><div class="bk-in"><div class="bk-shift"><i class="bk-edge l"></i><i class="bk-edge r"></i></div></div></div>
        <div class="bk-pan" hidden></div>
        <button type="button" class="bk-go p" data-b="prev" aria-label="আগের পাতা">${svg("prev")}</button>
        <button type="button" class="bk-go n" data-b="next" aria-label="পরের পাতা">${svg("next")}</button>
      </div>
      <div class="bk-bar">
        <button type="button" class="bk-ic" data-panel="toc" aria-expanded="false" aria-label="সূচিপত্র" title="সূচিপত্র">${svg("toc")}</button>
        <button type="button" class="bk-ic" data-panel="grid" aria-expanded="false" aria-label="সব পাতা" title="সব পাতা">${svg("grid")}</button>
        <button type="button" class="bk-ic bk-mv p" data-b="prev" aria-label="আগের পাতা">${svg("prev")}</button>
        <input type="range" min="1" max="${n}" value="1" aria-label="পৃষ্ঠা">
        <button type="button" class="bk-ic bk-mv n" data-b="next" aria-label="পরের পাতা">${svg("next")}</button>
        <span class="bk-no" aria-live="polite"></span>
        <button type="button" class="bk-ic" data-b="zoom"></button>
        <button type="button" class="bk-ic" data-b="sound" aria-label="পাতা ওল্টানোর শব্দ" title="পাতা ওল্টানোর শব্দ">${svg(sound ? "on" : "off")}</button>
        ${root.requestFullscreen ? `<button type="button" class="bk-ic bk-full" data-b="full" aria-label="পুরো পর্দা" title="পুরো পর্দা">${svg("full")}</button>` : ""}
      </div>
      <aside class="bk-panel" aria-label="সূচি ও পাতা"><div class="bk-ph"><h2></h2><button type="button" class="bk-ic" data-b="panel" aria-label="বন্ধ করুন">${svg("x")}</button></div><div class="bk-pb"></div></aside>`;
    const r = $(".bk-bar input");
    r.addEventListener("input", () => { $(".bk-no").innerHTML = `${bnNum(+r.value)} <small>/ ${bnNum(n)}</small>`; });
    r.addEventListener("change", () => go(+r.value - 1));
    const pan = $(".bk-pan"); let d = null;
    pan.addEventListener("pointerdown", e => { d = {x: e.clientX - px, y: e.clientY - py}; pan.setPointerCapture(e.pointerId); $(".bk-zoom").classList.add("drag"); });
    pan.addEventListener("pointermove", e => { if (d) { px = e.clientX - d.x; py = e.clientY - d.y; place(); } });
    const end = () => { d = null; $(".bk-zoom").classList.remove("drag"); };
    pan.addEventListener("pointerup", end); pan.addEventListener("pointercancel", end);
    $(".bk-stage").addEventListener("wheel", e => {
      e.preventDefault();
      if (e.ctrlKey) { if ((e.deltaY < 0) === (zoom === 1)) toggleZoom(); return; }
      if (zoom > 1) { px -= e.deltaX; py -= e.deltaY; place(); return; }
      const t = performance.now(), v = Math.abs(e.deltaY) > Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
      if (t - wheelAt < 900 || Math.abs(v) < 8) return;                // one push = one page
      wheelAt = t; v > 0 ? next() : prev();
    }, {passive: false});
    touch($(".bk-stage"));
    setZoom(1); build();
    $(".bk-back").focus({preventScroll: true});
    if (cur) toast(`পৃষ্ঠা ${bnNum(cur + 1)} থেকে আবার শুরু`);
    else if (two && !reduceMotion) timer = setTimeout(next, 1300);            // the cover opens by itself: shows that pages turn
  }
  function unmount(){
    clearTimeout(timer);
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    if (pf) { try { pf.destroy(); } catch (e) {} pf = null; }
    root.innerHTML = "";
  }
  root.addEventListener("click", e => {
    const t = e.target.closest("[data-b],[data-panel],[data-p]"); if (!t) return;
    const b = t.dataset.b;
    if (t.dataset.p) { go(+t.dataset.p - 1); if (innerWidth <= 760) setPanel(panel); return; }
    if (b === "prev") { prev(); return; }
    if (b === "next") { next(); return; }
    if (b !== "share") clickSound();
    if (t.dataset.panel) setPanel(t.dataset.panel);
    else if (b === "panel") setPanel(panel);
    else if (b === "back") closeBook();
    else if (b === "text") openOnline(it);
    else if (b === "share") share(shareUrl(it), `${it.topic}: ${it.sub} — ইস্যু`);
    else if (b === "zoom") toggleZoom();
    else if (b === "sound") { sound = !sound; store.set("issuemag-booksound", sound); t.innerHTML = svg(sound ? "on" : "off"); }
    else if (b === "full") { if (document.fullscreenElement) document.exitFullscreen(); else root.requestFullscreen().catch(() => {}); }
  });
  function key(e){
    const k = e.key;
    if (k === "Escape") { if (panel) setPanel(panel); else if (zoom > 1) setZoom(1); else closeBook(); return; }
    if (e.target.matches("input") || e.altKey || e.ctrlKey || e.metaKey) return;
    const f = {ArrowRight: next, PageDown: next, ArrowLeft: prev, PageUp: prev, Home: () => go(0), End: () => go(n - 1)}[k];
    if (f) { e.preventDefault(); f(); }
  }
  addEventListener("resize", () => { clearTimeout(rz); rz = setTimeout(() => { if (!pf) return; const a = [pw, ph, two]; size(); if (a[0] === pw && a[1] === ph && a[2] === two) return; setZoom(1); cur = open(cur); build(); }, 180); });
  return {mount, unmount, key};
})();
