/* Kapesní ohňostroj 1.0.3 – web player for gift and challenge links.
   1.1.0 (vc35): also the player's own shows (OHS1, #s=…), gig challenges (OHC1 v2), links on https://oukydouky1821.github.io/ohnostroj/.
   A simplified, original canvas renderer (not the game engine): the same music, colours, shapes, text and finale
   as the gift in the game, but the places are drawn in a simple procedural style.
   The show data are only in the address after "#" – nothing is sent to any server. */
"use strict";
(function () {
  const PKG = "cz.enycat.ohnostroj";
  const PLAY = "https://play.google.com/store/apps/details?id=" + PKG;
  const SHOW_LEN = 21.0;

  // ------------------------------------------------------------ texts (public: formal "Vy")
  const T = {
    cs: {
      title: "Mám pro Vás ohňostroj!", titleFrom: "%s Vám posílá ohňostroj!", sub: "Klepněte a přehrajte si ho – s hudbou, přímo v prohlížeči.",
      play: "▶ Přehrát ohňostroj", sound: "Zapněte si zvuk. Ohňostroj trvá asi 20 vteřin.",
      endTitle: "Líbilo se? 🎆", again: "↻ Přehrát znovu", open: "Otevřít ve hře", store: "Kapesní ohňostroj na Google Play",
      endNote: "Toto je zjednodušený webový přehrávač. Ve hře uvidíte ohňostroj v plné kráse a můžete poslat vlastní.",
      chalFrom: "%s Vás vyzývá!", chalAnon: "Někdo Vás vyzývá!", chalScore: "Překonáte %s bodů?", chalWeek: "Týdenní noc %s – všichni hrají stejnou noc.",
      chalOpen: "Přijmout výzvu ve hře", chalNote: "Výzvu lze hrát jen ve hře Kapesní ohňostroj (Android). Ve hře otevřete Ohňostrojové studio → Přehrát kód a vložte kód z odkazu.",
      badTitle: "Tento odkaz nefunguje", badSub: "Odkaz je možná neúplný (chatovací aplikace ho mohla zkrátit). Vložte sem celou zprávu nebo kód OHN1-…",
      pasteBtn: "Přehrát vložený kód", oldBrowser: "Tento prohlížeč neumí rozbalit ohňostroj. Zkuste aktuální Chrome, Safari nebo Firefox.",
      showTitle: "Ohňostrojová show pro Vás!", showFrom: "%s Vám posílá vlastní ohňostrojovou show!",
      gigTitle: "%s Vás vyzývá!", gigAnon: "Někdo Vás vyzývá!", gigScore: "Překonáte %s bodů?", gigName: "Zakázka %s"
    },
    en: {
      title: "A firework for you!", titleFrom: "%s sent you a firework!", sub: "Tap to play it – with music, right in your browser.",
      play: "▶ Play the firework", sound: "Turn your sound on. The show lasts about 20 seconds.",
      endTitle: "Did you like it? 🎆", again: "↻ Play again", open: "Open in the game", store: "Pocket Fireworks on Google Play",
      endNote: "This is a simplified web player. In the game the show looks its best and you can send your own.",
      chalFrom: "%s challenges you!", chalAnon: "Somebody challenges you!", chalScore: "Can you beat %s points?", chalWeek: "Weekly night %s – everybody plays the same night.",
      chalOpen: "Accept in the game", chalNote: "Challenges can only be played in the Pocket Fireworks game (Android). In the game open Firework Studio → Play a code and paste the code from the link.",
      badTitle: "This link doesn't work", badSub: "The link may be incomplete (a chat app may have cut it). Paste the whole message or the OHN1-… code here.",
      pasteBtn: "Play the pasted code", oldBrowser: "This browser can't unpack the firework. Please try a current Chrome, Safari or Firefox.",
      showTitle: "A firework show for you!", showFrom: "%s sent you their own firework show!",
      gigTitle: "%s challenges you!", gigAnon: "Somebody challenges you!", gigScore: "Can you beat %s points?", gigName: "Gig %s"
    }
  };
  const lang = /^cs\b/i.test(navigator.language || ((navigator.languages || [])[0]) || "") ? "cs" : "en";   // primary browser language
  const tx = (k, a) => (T[lang][k] || T.en[k] || k).replace("%s", a === undefined ? "" : a);
  document.documentElement.lang = lang;
  if (lang === "cs") {   // English is the default (static HTML); Czech only when the browser is Czech
    document.title = "Kapesní ohňostroj – ohňostroj pro Vás";
    const md = document.querySelector('meta[name="description"]'); if (md) md.content = "Někdo Vám poslal ohňostroj z hry Kapesní ohňostroj. Přehrajte si ho přímo v prohlížeči.";
  }

  // ------------------------------------------------------------ codes (same format as the game)
  function b64url(s) {
    s = s.replace(/-/g, "+").replace(/_/g, "/");
    while (s.length % 4) s += "=";
    const bin = atob(s); const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }
  function crc(b) { let c = 0; for (const x of b) c = (c * 31 + x) % 1021; return c; }
  async function inflate(bytes) {
    if (typeof DecompressionStream === "undefined") throw new Error("old");
    const ds = new DecompressionStream("deflate");
    const stream = new Blob([bytes]).stream().pipeThrough(ds);
    return new Uint8Array(await new Response(stream).arrayBuffer());
  }
  async function unpack(prefix, text, maxN) {
    const m = new RegExp(prefix.replace("-", "\\-") + "([A-Za-z0-9_\\-]{8,})").exec((text || "").replace(/[\r\n]/g, ""));
    if (!m) return null;
    let p; try { p = b64url(m[1]); } catch (e) { return null; }
    if (p.length < 6) return null;
    const body = p.slice(0, p.length - 2);
    if ((p[p.length - 2] | (p[p.length - 1] << 8)) !== crc(body)) return null;
    const n = body[0] | (body[1] << 8);
    if (n <= 0 || n > (maxN || 2000)) return null;
    const raw = await inflate(body.slice(2));
    if (raw.length !== n) return null;
    try { const j = JSON.parse(new TextDecoder().decode(raw)); return (j && typeof j === "object") ? j : null; } catch (e) { return null; }
  }

  // the same simple word filter and limits as the game
  const BAD_PREFIX = ["kurv","kokot","curak","zmrd","mrdk","mrdat","srac","hovn","prdel","picus","jeba","jebe","jebn","jebat","chuj","pierdol","pizd","skurw","fuck","shit","cunt","bitch","asshol","motherf","nigg","faggot","wank","scheis","fick","fotze","arschl","wichs","hurensohn","debil","kreten","idiot"];
  const BAD_EXACT = ["pica","pice","pico","picu","pici","dick","cock","hure","kurwa","jeb","srat","chcanky","dement","cipa","cipka"];
  function norm(s) {
    const map = { "0": "o", "1": "i", "!": "i", "3": "e", "4": "a", "@": "a", "5": "s", "$": "s", "7": "t" };
    return s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/ł/g, "l").replace(/ß/g, "s").replace(/[0-9!@$]/g, c => map[c] || c);
  }
  function bad(w) {
    const l = norm(w).replace(/[^a-z]/g, "");
    if (l.length < 3) return false;
    return BAD_EXACT.includes(l) || BAD_PREFIX.some(p => l.startsWith(p));
  }
  function clean(s, max) {
    s = String(s || "").replace(/[\u0000-\u001f]/g, " ").replace(/[\u007f-\u009f]/g, "").replace(/\s+/g, " ").trim();
    return s.split(" ").map(w => bad(w) ? "★".repeat(Math.min(6, Math.max(3, w.length))) : w).join(" ").slice(0, max);
  }

  // ------------------------------------------------------------ show rules from the game
  const PAL = {
    gold: ["#ffd673", "#fff2bf", "#ff9940"], rose: ["#ff73a6", "#ffbfd9", "#e64d73"], sea: ["#66ccff", "#bff2ff", "#4dffcc"],
    forest: ["#66ff80", "#ff594d", "#ffe699"], rainbow: ["#ff4d4d", "#ffcc33", "#4dff80", "#5999ff", "#cc66ff"], violet: ["#b373ff", "#e6ccff", "#7366ff"],
    polarni: ["#4dffbf", "#73b3ff", "#ccfff2"], zapad: ["#ff8040", "#ff6699", "#ffd980"], led: ["#bfebff", "#ffffff", "#80bfff"],
    pulnoc: ["#8c59ff", "#d9d9ff", "#4d80ff"], plamen: ["#ff401a", "#ffa61a", "#fff266"], smaragd: ["#4dff99", "#ccff99", "#33cce6"],
    sampanske: ["#ffedb3", "#fffff2", "#f2c773"]
  };
  const SHOW_PAL = {   // R105.SHOW_PALS (duha = rainbow)
    jiskra: ["#ffedb3", "#ffc766", "#ffffeb"], ruze: ["#ff80ad", "#ffcce0", "#f25980"], tyrkys: ["#4df2e6", "#bffffa", "#33b3ff"],
    lesni: ["#73ff73", "#d9ff99", "#33cc80"], levandule: ["#bf99ff", "#ebd9ff", "#8c73f2"], koral: ["#ff8c6b", "#ffd1b3", "#ff6659"],
    mata: ["#99ffcc", "#e6fff2", "#66f2b3"], ocel: ["#b3ccff", "#ffffff", "#8099e6"], purpur: ["#e64dbf", "#ffb3f2", "#a633cc"],
    jantar: ["#ffad33", "#ffe080", "#e67326"], duha: ["#ff4d4d", "#ffcc33", "#4dff80", "#5999ff", "#cc66ff"]
  };
  const SHOW_PALS = ["jiskra", "ruze", "tyrkys", "lesni", "levandule", "koral", "mata", "ocel", "purpur", "jantar", "duha"];
  const SHOW_SHAPES = ["kruh", "srdce", "hvezda", "kvet", "motyl", "spirala", "koruna"];   // R104.SHAPES
  const SHOW_SPS = ["", "split", "rain", "spiral", "heart"];
  const SHOW_TRACKS = ["show_1", "show_2", "w03", "silvestr"];
  const SHAPES = ["kruh", "srdce", "hvezda", "kvet", "motyl", "koruna", "spirala", "kocka", "inicialy"];
  const PLACES = {   // sky top, sky bottom, ground style
    ves: ["#0a0a21", "#2a1f45", "village"], pristav: ["#05091c", "#173252", "sea"], th_praha: ["#08081c", "#2d2240", "city"],
    hory: ["#050b1f", "#1c2b4d", "hills"], jezero: ["#040a1a", "#16344a", "sea"], zahrada: ["#07101c", "#1b3330", "village"],
    hvezdarna: ["#03030f", "#151a38", "hills"], th_polarni: ["#030d1c", "#0f3a4a", "snow"], oblaka: ["#0b0b2b", "#3a2d5c", "clouds"],
    silvestr99: ["#0a0618", "#33193d", "city"], th_svatba: ["#0d0a1f", "#3b2440", "village"], rybnik: ["#050d17", "#15303a", "sea"]
  };
  function rng(seed) {   // mulberry32
    let a = seed >>> 0;
    return function () { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }

  // ------------------------------------------------------------ canvas + particles
  const cv = document.getElementById("c"), g = cv.getContext("2d");
  let W = 0, H = 0, DPR = 1;
  function resize() { DPR = Math.min(2, window.devicePixelRatio || 1); W = cv.width = Math.round(innerWidth * DPR); H = cv.height = Math.round(innerHeight * DPR); bgCache = null; }
  addEventListener("resize", resize);
  const calm = matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  let parts = [], rockets = [], stars = [], bgCache = null, place = PLACES.ves, spec = null, events = [], ei = 0, textDone = false, finaleDone = false;
  let clock = 0, last = 0, running = false, audio = document.getElementById("music"), useAudioClock = false;

  function makeStars() { const r = rng(7); stars = []; for (let i = 0; i < 140; i++) stars.push([r(), r() * 0.75, r() * 1.4 + 0.3, r() * 6.28]); }
  function drawBg() {
    if (!bgCache) {
      bgCache = document.createElement("canvas"); bgCache.width = W; bgCache.height = H;
      const b = bgCache.getContext("2d");
      const gr = b.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, place[0]); gr.addColorStop(1, place[1]);
      b.fillStyle = gr; b.fillRect(0, 0, W, H);
      ground(b, place[2]);
    }
    g.globalCompositeOperation = "source-over";
    g.drawImage(bgCache, 0, 0);
    for (const s of stars) { g.globalAlpha = 0.35 + 0.35 * Math.sin(clock * 1.3 + s[3]); g.fillStyle = "#fff"; g.fillRect(s[0] * W, s[1] * H, s[2] * DPR, s[2] * DPR); }
    g.globalAlpha = 1;
  }
  function ground(b, kind) {
    const r = rng(11), gy = H * 0.84;
    b.fillStyle = "#06040f";
    if (kind === "sea") {
      b.fillStyle = "#08132a"; b.fillRect(0, gy, W, H - gy);
      b.fillStyle = "#03060f"; b.beginPath(); b.moveTo(0, gy); for (let x = 0; x <= W; x += W / 12) b.lineTo(x, gy - (x < W * 0.35 ? 30 + r() * 40 : 4) * DPR); b.lineTo(W, gy); b.fill();
      reflect = true; return;
    }
    reflect = false;
    b.beginPath(); b.moveTo(0, H);
    if (kind === "hills" || kind === "snow") {
      for (let x = 0; x <= W; x += W / 8) b.lineTo(x, gy - (60 + r() * 140) * DPR);
      b.lineTo(W, H); b.fill();
      if (kind === "snow") { b.fillStyle = "#c9e6f2"; b.globalAlpha = 0.15; b.fillRect(0, gy + 20 * DPR, W, H); b.globalAlpha = 1; }
      return;
    }
    if (kind === "clouds") {
      b.fillStyle = "rgba(200,190,240,0.12)";
      for (let i = 0; i < 9; i++) { b.beginPath(); b.ellipse(r() * W, gy + r() * 80 * DPR, (120 + r() * 160) * DPR, (40 + r() * 30) * DPR, 0, 0, 6.3); b.fill(); }
      return;
    }
    // village / city: rooftops with a few warm windows
    let x = 0;
    while (x < W) {
      const w = (kind === "city" ? 40 + r() * 60 : 60 + r() * 70) * DPR, h = (kind === "city" ? 70 + r() * 150 : 40 + r() * 50) * DPR;
      b.fillStyle = "#07050f"; b.fillRect(x, gy - h, w, H);
      b.beginPath(); b.moveTo(x - 4, gy - h); b.lineTo(x + w / 2, gy - h - (kind === "city" && r() < 0.3 ? 70 : 26) * DPR); b.lineTo(x + w + 4, gy - h); b.fill();
      b.fillStyle = "rgba(255,200,110,0.55)";
      for (let k = 0; k < 3; k++) if (r() < 0.5) b.fillRect(x + w * (0.2 + 0.25 * k), gy - h + (12 + r() * (h - 30)), 6 * DPR, 8 * DPR);
      x += w + r() * 10 * DPR;
    }
    b.fillStyle = "#07050f"; b.fillRect(0, gy, W, H);
  }
  let reflect = false;

  function color(i) { const p = PAL[spec.p] || PAL.gold; return p[i % p.length]; }

  // shape → unit offsets
  function shapePoints(s, n, r) {
    const out = [];
    for (let i = 0; i < n; i++) {
      const t = (i / n) * Math.PI * 2;
      let x, y;
      switch (s) {
        case "srdce": x = 16 * Math.pow(Math.sin(t), 3) / 17; y = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 17; break;
        case "hvezda": { const rr = 0.45 + 0.55 * Math.pow(Math.abs(Math.cos(2.5 * t)), 4); x = Math.sin(t) * rr; y = -Math.cos(t) * rr; break; }
        case "kvet": { const rr = Math.cos(3 * t); x = Math.cos(t) * rr; y = Math.sin(t) * rr; break; }
        case "motyl": { const rr = Math.exp(Math.sin(t)) - 2 * Math.cos(4 * t); x = Math.sin(t) * rr / 3; y = -Math.cos(t) * rr / 3; break; }
        case "koruna": { x = (i / n) * 2 - 1; y = -0.5 - 0.5 * Math.abs(Math.sin((i / n) * Math.PI * 3)); break; }
        case "spirala": { const a = (i / n) * Math.PI * 6; const rr = i / n; x = Math.cos(a) * rr; y = Math.sin(a) * rr; break; }
        case "kocka": { if (i < n * 0.7) { x = Math.cos(t / 0.7) * 0.8; y = Math.sin(t / 0.7) * 0.7; } else { const j = (i - n * 0.7) / (n * 0.3); const side = j < 0.5 ? -1 : 1; const u = (j % 0.5) * 2; x = side * (0.35 + 0.3 * (u < 0.5 ? u * 2 : 2 - u * 2) * 0.5 + 0.2 * u); y = -0.6 - 0.45 * (u < 0.5 ? u * 2 : 2 - u * 2); } break; }
        default: x = Math.cos(t); y = Math.sin(t);
      }
      out.push([x * r, y * r]);
    }
    return out;
  }

  function burst(x, y, big, s, col) {
    const n = calm ? 50 : (big ? 120 : 76), r = (big ? 6.4 : 4.8) * DPR * Math.min(1.25, Math.min(W, H * 0.62) / (420 * DPR));
    const shape = s === "inicialy" ? "kruh" : s;
    const pts = shapePoints(shape === "kruh" ? "kruh" : shape, n, 1);
    for (let i = 0; i < n; i++) {
      const v = shape === "kruh" ? (0.55 + Math.random() * 0.45) : (0.9 + Math.random() * 0.12);
      parts.push({ x, y, vx: pts[i][0] * r * v, vy: pts[i][1] * r * v, life: 1.5 + Math.random() * 0.7, age: 0, c: col || color(i), sz: (big ? 2.4 : 2.0) * DPR, drag: 0.962, gv: 0.04 * DPR });
    }
    // glitter that lingers and twinkles a bit longer
    for (let i = 0; i < (calm ? 10 : 34); i++) {
      const a = Math.random() * 6.283, v = Math.random() * r * 0.8;
      parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 2.2 + Math.random(), age: 0, c: "#fff3d6", sz: 1.3 * DPR, drag: 0.95, gv: 0.025 * DPR, tw: Math.random() * 6 });
    }
    // a soft flash
    parts.push({ x, y, vx: 0, vy: 0, life: 0.25, age: 0, c: "#fff6dd", sz: (big ? 60 : 40) * DPR, drag: 1, gv: 0, flash: true });
    if (s === "inicialy" && spec.i && big) textBurst(spec.i, x, y, 0.075, 1.2);
  }

  // text as sparkles: sample the pixels of the text drawn on a small canvas
  function samplePts(text, fontPx, maxW) {
    const oc = document.createElement("canvas"), o = oc.getContext("2d");
    o.font = "800 " + fontPx + "px system-ui, sans-serif";
    let w = o.measureText(text).width;
    let fp = fontPx; while (w > maxW && fp > 10) { fp -= 2; o.font = "800 " + fp + "px system-ui, sans-serif"; w = o.measureText(text).width; }
    oc.width = Math.ceil(w) + 8; oc.height = Math.ceil(fp * 1.4);
    o.font = "800 " + fp + "px system-ui, sans-serif"; o.fillStyle = "#fff"; o.textBaseline = "middle"; o.fillText(text, 4, oc.height / 2);
    const d = o.getImageData(0, 0, oc.width, oc.height).data, pts = [], step = Math.max(2, Math.round(fp / 17));
    for (let y = 0; y < oc.height; y += step) for (let x = 0; x < oc.width; x += step) if (d[(y * oc.width + x) * 4 + 3] > 128) pts.push([x - oc.width / 2, y - oc.height / 2]);
    return pts;
  }
  function textBurst(text, cx, cy, scaleH, hold) {
    const pts = samplePts(text, Math.round(H * scaleH), W * 0.86);
    for (let i = 0; i < pts.length; i++) {
      const tx2 = cx + pts[i][0], ty2 = cy + pts[i][1];
      parts.push({ x: cx, y: cy, tx: tx2, ty: ty2, vx: 0, vy: 0, life: hold + 1.8, age: 0, c: i % 3 === 0 ? color(0) : (i % 3 === 1 ? color(1) : "#fff4e0"), sz: 1.9 * DPR, drag: 0.94, gv: 0.03 * DPR, form: hold });
    }
  }
  function wrapLines(text) {   // up to 2 lines for long wishes
    if (text.length <= 18) return [text];
    const words = text.split(" "); let a = "", b = "";
    for (const w of words) { if ((a + " " + w).trim().length <= Math.ceil(text.length / 2) + 2 && !b) a = (a + " " + w).trim(); else b = (b + " " + w).trim(); }
    return b ? [a, b] : [a];
  }
  function showText() {
    const lines = wrapLines(spec.t || "");
    const top = H * 0.28;
    lines.forEach((ln, i) => { if (ln) textBurst(ln, W / 2, top + i * H * 0.085, 0.07, 7.5); });
    if (spec.f) textBurst("– " + spec.f, W / 2, top + lines.length * H * 0.085 + H * 0.02, 0.04, 7.0);
  }

  function rocket(t, x, y, big, sp, col) { rockets.push({ t0: t - 1.0, t, x, y, big, sp, col: col || null, done: false }); }

  // the beat plan (same idea as the game: rockets burst on the beat)
  function plan(bm, seed) {
    const r = rng(seed * 7 + 3), out = [];
    if (!bm || !bm.beats || !bm.beats.length) return out;
    const L = bm.len, step = bm.bpm > 132 ? 2 : 1, bpb = bm.bpb || 4, down = bm.down || 0;
    let pattern = 0;
    for (let loop = 0; loop < 5; loop++) {
      for (let i = 0; i < bm.beats.length; i += step) {
        const t = loop * L + bm.beats[i];
        if (t > 16.5) return out;
        if (t < 0.6) continue;
        const s = bm.str[i] === undefined ? 1 : bm.str[i];
        const isDown = ((i - down) % bpb + bpb) % bpb === 0;
        if (isDown && Math.floor((i - down) / bpb) % 4 === 0) pattern = Math.floor(r() * 4);
        const k = isDown ? (s < 1 ? 2 : 3) : (s > 1.15 ? 2 : 1);
        for (let j = 0; j < k; j++) {
          let x, y;
          if (pattern === 0) { x = 0.18 + 0.64 * (((i * 0.17 + j * 0.33) % 1 + 1) % 1); y = 0.14 + r() * 0.28; }
          else if (pattern === 1) { x = 0.5 + (r() - 0.5) * 0.35; y = 0.12 + r() * 0.2; }
          else if (pattern === 2) { x = j % 2 ? 0.75 + r() * 0.1 : 0.15 + r() * 0.1; y = 0.18 + r() * 0.25; }
          else { x = 0.15 + r() * 0.7; y = 0.12 + r() * 0.32; }
          out.push({ t: t + j * 0.06, x, y, big: isDown });
        }
      }
    }
    return out;
  }

  function finale() {
    const f = spec.x || "", base = 17.3;
    const n = calm ? 4 : 8;
    for (let i = 0; i < n; i++) {
      const x = 0.15 + 0.7 * (i / (n - 1)), y = 0.16 + 0.12 * Math.sin(i * 1.7);
      if (f === "heart") rocket(base + i * 0.18, x, y, true, "srdce");
      else if (f === "rain") rocket(base + i * 0.15, x, y, true, "rain");
      else if (f === "pulnoc") rocket(base + i * 0.12, x, y, true, "pulnoc");
      else if (f === "spiral") rocket(base + i * 0.2, x, y, true, "spirala");
      else rocket(base + i * 0.16, x, y, true, "");
    }
  }

  function fire(rk) {
    const x = rk.x * W, y = rk.y * H;
    if (rk.sp === "rain") {   // golden willow: long falling sparks
      for (let i = 0; i < (calm ? 50 : 110); i++) { const a = Math.random() * 6.28, v = (2 + Math.random() * 5) * DPR; parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 2.8, age: 0, c: "#ffd27a", sz: 2 * DPR, drag: 0.975, gv: 0.06 * DPR }); }
      return;
    }
    if (rk.sp === "pulnoc") { burst(x, y, true, "hvezda", "#f4f0ff"); return; }
    burst(x, y, rk.big, rk.sp || spec.s, rk.col || null);
  }

  function step(dt) {
    // rockets: rising trail, burst on time
    for (const rk of rockets) {
      if (rk.done || clock < rk.t0) continue;
      const k = Math.min(1, (clock - rk.t0) / (rk.t - rk.t0));
      const x = rk.x * W, y0 = H * 0.86, y = y0 + (rk.y * H - y0) * (1 - Math.pow(1 - k, 2));
      if (Math.random() < 0.8) parts.push({ x: x + (Math.random() - 0.5) * 2 * DPR, y, vx: 0, vy: 1.2 * DPR, life: 0.45, age: 0, c: "#ffd9a0", sz: 1.6 * DPR, drag: 0.9, gv: 0.02 * DPR });
      if (k >= 1) { rk.done = true; fire(rk); }
    }
    const f = dt * 60;
    for (const p of parts) {
      p.age += dt;
      if (p.form !== undefined) {   // text sparkles: fly to the letter, hold, then fall softly
        if (p.age < 1.2) { p.x += (p.tx - p.x) * Math.min(1, 0.09 * f); p.y += (p.ty - p.y) * Math.min(1, 0.09 * f); }
        else if (p.age < 1.2 + p.form) { p.x = p.tx + Math.sin(clock * 3 + p.tx) * 0.6; p.y = p.ty; }
        else { p.vy += p.gv * f; p.y += p.vy * f; }
        continue;
      }
      p.vx *= Math.pow(p.drag, f); p.vy = p.vy * Math.pow(p.drag, f) + p.gv * f;
      p.x += p.vx * f; p.y += p.vy * f;
    }
    parts = parts.filter(p => p.age < p.life);
  }

  function draw() {
    drawBg();
    g.globalCompositeOperation = "lighter";
    for (const p of parts) {
      const k = 1 - p.age / p.life;
      if (p.flash) { const gr = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.sz); gr.addColorStop(0, "rgba(255,240,210," + (0.5 * k) + ")"); gr.addColorStop(1, "rgba(255,240,210,0)"); g.fillStyle = gr; g.fillRect(p.x - p.sz, p.y - p.sz, p.sz * 2, p.sz * 2); continue; }
      const tw = p.form !== undefined ? (0.75 + 0.25 * Math.sin(clock * 9 + p.tx)) : (p.tw !== undefined ? (0.4 + 0.6 * Math.abs(Math.sin(clock * 11 + p.tw))) : 1);
      g.globalAlpha = Math.max(0, Math.min(1, k * 1.4)) * tw;
      g.fillStyle = p.c;
      g.beginPath(); g.arc(p.x, p.y, p.sz * (0.6 + 0.4 * k), 0, 6.283); g.fill();
      if (reflect && p.y < H * 0.84) { g.globalAlpha *= 0.18; g.fillRect(p.x, H * 1.68 - p.y, p.sz, p.sz * 2.2); }
    }
    g.globalAlpha = 1; g.globalCompositeOperation = "source-over";
  }

  function frame(ts) {
    if (!running) return;
    const dt = Math.min(0.05, last ? (ts - last) / 1000 : 0.016); last = ts;
    clock += dt;
    if (useAudioClock && !audio.paused && audio.currentTime > 0.1 && Math.abs(audio.currentTime - clock) < 0.4) clock += (audio.currentTime - clock) * 0.2;
    while (ei < events.length && clock >= events[ei].t - 1.0) { const e = events[ei++]; rocket(e.t, e.x, e.y, e.big, e.sp || "", e.col || null); }
    if (!spec.own && !textDone && clock >= 8.5) { textDone = true; showText(); }
    if (!spec.own && !finaleDone && clock >= 16.6) { finaleDone = true; finale(); }
    step(dt); draw();
    if (clock >= showLen()) { running = false; fadeAudio(); end(); return; }
    requestAnimationFrame(frame);
  }
  function fadeAudio() { const a0 = audio.volume; let k = 1; const id = setInterval(() => { k -= 0.08; audio.volume = Math.max(0, a0 * k); if (k <= 0) { clearInterval(id); audio.pause(); audio.volume = a0; } }, 60); }

  // ------------------------------------------------------------ pages
  const $ = id => document.getElementById(id);
  function show(id) { for (const c of ["start", "end", "chal", "bad"]) $(c).classList.toggle("hidden", c !== id); }
  function isAndroid() { return /Android/i.test(navigator.userAgent || ""); }
  // 1.1.0: the Play link carries the code (install referrer) -> a new player gets the gift on the first start
  function playRef(code) { return code ? PLAY + "&referrer=" + encodeURIComponent("ohn=" + code) : PLAY; }
  function intentUrl(kind, code) { return "intent://" + kind + "/" + code + "#Intent;scheme=ohnostroj;package=" + PKG + ";S.browser_fallback_url=" + encodeURIComponent(playRef(code)) + ";end"; }
  let code = "";
  let beats = null;

  async function startShow() {
    show(null);
    parts = []; rockets = []; clock = 0; last = 0; ei = 0; textDone = false; finaleDone = false;
    place = PLACES[spec.w] || PLACES[["ves", "pristav", "th_praha", "jezero", "hory"][spec.k % 5]];
    bgCache = null;
    try { if (!beats) beats = await (await fetch("beats.json")).json(); } catch (e) { beats = {}; }
    events = spec.own ? ownEvents(beats[spec.m], spec) : plan(beats[spec.m] || beats.show_2, spec.k || 1);
    useAudioClock = false;
    audio.src = "music/" + (/^[a-z0-9_]+$/.test(spec.m) ? spec.m : "show_2") + ".m4a";
    audio.currentTime = 0;
    try { await audio.play(); useAudioClock = true; } catch (e) { useAudioClock = false; }
    running = true; requestAnimationFrame(frame);
  }
  function end() {
    $("endTitle").textContent = tx("endTitle");
    $("againBtn").textContent = tx("again");
    $("playStore").textContent = tx("store");
    $("playStore").href = playRef(code);
    $("endNote").textContent = tx("endNote");
    const ob = $("openBtn");
    ob.textContent = tx("open");
    ob.classList.toggle("hidden", !isAndroid());
    ob.href = intentUrl(codeKind(), code);
    show("end");
  }
  function idle() {   // gentle background fireworks behind the cards
    if (running) return;
    if (Math.random() < 0.03) burst(W * (0.2 + Math.random() * 0.6), H * (0.15 + Math.random() * 0.3), false, "kruh", null);
    step(0.016); draw(); requestAnimationFrame(idle);
  }


  // ------------------------------------------------------------ 1.1.0 (vc35): the player's own show (OHS1)
  function showLen() {
    if (spec && spec.own) { const bm = beats && beats[spec.m]; return ((bm && bm.len) || 30) + 2.5; }   // same as the game
    return SHOW_LEN;
  }
  function codeKind() { return code.indexOf("OHS1-") === 0 ? "s" : (code.indexOf("OHC1-") === 0 ? "c" : "g"); }
  function slotTime(bm, k) {   // R105.slot_time: half-beat slots
    const b = (bm && bm.beats) || [];
    if (!b.length) return 0.5 * k;
    const i = Math.floor(k / 2);
    if (i >= b.length - 1) {
      const last = b[b.length - 1], step = (last - b[0]) / Math.max(1, b.length - 1);
      return last + step * (0.5 * k - (b.length - 1));
    }
    return (k % 2 === 0) ? b[i] : (b[i] + b[i + 1]) * 0.5;
  }
  function ownEvents(bm, sp) {   // R105.to_events, in 0..1 screen fractions; event = [slot, x, y, pal, shape, special]
    const out = [];
    for (const a of sp.ev) {
      if (!Array.isArray(a) || a.length !== 6) continue;
      const cl = (v, lo, hi) => Math.max(lo, Math.min(hi, parseInt(v, 10) || 0));
      const pal = SHOW_PALS[cl(a[3], 0, SHOW_PALS.length - 1)], shape = SHOW_SHAPES[cl(a[4], 0, SHOW_SHAPES.length - 1)];
      const sps = SHOW_SPS[cl(a[5], 0, SHOW_SPS.length - 1)];
      const x = 0.08 + 0.84 * cl(a[1], 0, 100) / 100, y = 0.12 + 0.42 * cl(a[2], 0, 100) / 100;
      const t = slotTime(bm, cl(a[0], 0, 999));
      const cols = SHOW_PAL[pal];
      const ev = (dx, tt) => ({ t: tt, x: Math.max(0.03, Math.min(0.97, x + dx)), y, big: true, sp: shape, col: cols[out.length % cols.length], pal });
      out.push(ev(0, t));
      if (sps === "split") { out.push(ev(-0.12, t + 0.12)); out.push(ev(0.12, t + 0.24)); }
    }
    out.sort((p, q) => p.t - q.t);
    return out;
  }
  async function openOwnShow(d, c) {
    if (!beats) { try { beats = await (await fetch("beats.json")).json(); } catch (e) { beats = {}; } }
    const tr = SHOW_TRACKS.includes(d.tr) ? d.tr : "show_1";
    spec = { own: true, m: tr, ev: d.e.slice(0, 48), n: clean(d.n, 20), p: "gold", s: "kruh", k: 1, w: "" };
    code = c;
    $("startTitle").textContent = spec.n ? tx("showFrom", spec.n) : tx("showTitle");
    $("startSub").textContent = tx("sub");
    $("playBtn").textContent = tx("play");
    $("soundNote").textContent = tx("sound");
    place = PLACES.ves;
    show("start");
    idle();
  }
  function openGig(ch, c) {   // career gig challenge (OHC1 v2)
    const who = clean(ch.n, 20), sc = Math.max(0, parseInt(ch.sc, 10) || 0), g = Math.max(0, parseInt(ch.g, 10) || 0) + 1;
    code = c;
    $("chalTitle").textContent = who ? tx("gigTitle", who) : tx("gigAnon");
    $("chalScore").textContent = tx("gigScore", sc.toString().replace(/\B(?=(\d{3})+(?!\d))/g, " "));
    $("chalWeek").textContent = tx("gigName", g);
    const ob = $("chalOpen"); ob.textContent = tx("chalOpen"); ob.href = intentUrl("c", c); ob.classList.toggle("hidden", !isAndroid());
    $("chalStore").textContent = tx("store");
    $("chalStore").href = playRef(c);
    $("chalNote").textContent = tx("chalNote");
    spec = { p: "gold", s: "kruh", k: 1 }; place = PLACES.th_praha;
    show("chal"); idle();
  }
  async function openGift(sp, c) {
    spec = {
      t: clean(sp.t, 40), f: clean(sp.f, 20), p: PAL[sp.p] ? sp.p : "gold", s: SHAPES.includes(sp.s) ? sp.s : "kruh",
      m: typeof sp.m === "string" ? sp.m : "show_2", k: Math.max(0, Math.min(99999, parseInt(sp.k, 10) || 1)),
      i: typeof sp.i === "string" ? sp.i.toUpperCase().replace(/[^A-ZÀ-Ž]/g, "").slice(0, 3) : "",
      w: PLACES[sp.w] ? sp.w : "", x: ["heart", "rain", "pulnoc", "spiral"].includes(sp.x) ? sp.x : ""
    };
    code = c;
    $("startTitle").textContent = spec.f ? tx("titleFrom", spec.f) : tx("title");
    $("startSub").textContent = tx("sub");
    $("playBtn").textContent = tx("play");
    $("soundNote").textContent = tx("sound");
    show("start");
    idle();
  }
  function openChallenge(ch, c) {
    code = c;
    const who = clean(ch.n, 20), wk = parseInt(ch.wk, 10) || 0, sc = Math.max(0, parseInt(ch.sc, 10) || 0);
    $("chalTitle").textContent = who ? tx("chalFrom", who) : tx("chalAnon");
    $("chalScore").textContent = tx("chalScore", sc.toString().replace(/\B(?=(\d{3})+(?!\d))/g, " "));
    $("chalWeek").textContent = tx("chalWeek", Math.floor(wk / 100) + "/" + String(wk % 100).padStart(2, "0"));
    const ob = $("chalOpen"); ob.textContent = tx("chalOpen"); ob.href = intentUrl("c", c); ob.classList.toggle("hidden", !isAndroid());
    $("chalStore").textContent = tx("store");
    $("chalStore").href = playRef(code);
    $("chalNote").textContent = tx("chalNote");
    spec = { p: "gold", s: "kruh", k: 1 }; place = PLACES.th_praha;
    show("chal"); idle();
  }
  function openBad(msg) {
    spec = { p: "violet", s: "kruh", k: 1 };
    $("badTitle").textContent = tx("badTitle");
    $("badSub").textContent = msg || tx("badSub");
    $("pasteBtn").textContent = tx("pasteBtn");
    $("badStore").textContent = tx("store");
    show("bad"); idle();
  }

  async function route(text) {
    try {
      const own = await unpack("OHS1-", text, 6000);
      if (own && own.v === 1 && Array.isArray(own.e) && own.e.length) { const m = /OHS1-[A-Za-z0-9_\-]+/.exec(text.replace(/[\r\n]/g, "")); openOwnShow(own, m[0]); return true; }
      const ch = await unpack("OHC1-", text);
      if (ch && ch.v === 1) { const m = /OHC1-[A-Za-z0-9_\-]+/.exec(text.replace(/[\r\n]/g, "")); openChallenge(ch, m[0]); return true; }
      if (ch && ch.v === 2) { const m = /OHC1-[A-Za-z0-9_\-]+/.exec(text.replace(/[\r\n]/g, "")); openGig(ch, m[0]); return true; }
      const sp = await unpack("OHN1-", text);
      if (sp && sp.v === 1) { const m = /OHN1-[A-Za-z0-9_\-]+/.exec(text.replace(/[\r\n]/g, "")); openGift(sp, m[0]); return true; }
    } catch (e) {
      if (String(e.message) === "old") { openBad(tx("oldBrowser")); return true; }
    }
    return false;
  }

  $("playBtn").addEventListener("click", () => startShow());
  $("againBtn").addEventListener("click", () => startShow());
  $("pasteBtn").addEventListener("click", async () => { if (!(await route($("paste").value))) $("paste").style.borderColor = "#e64d73"; });

  resize(); makeStars();
  const hash = decodeURIComponent((location.hash || "").slice(1) + " " + (location.search || "").slice(1));
  // preview hook for screenshots: ?shot=<seconds> renders that moment of the show without sound
  const shot = parseFloat((/shot=([0-9.]+)/.exec(location.search) || [])[1]);
  route(hash).then(async ok => {
    if (!ok) { openBad(); return; }
    if (!isNaN(shot) && spec && spec.t !== undefined) {
      show(null);
      parts = []; rockets = []; clock = 0; ei = 0; textDone = false; finaleDone = false; running = false;
      place = PLACES[spec.w] || PLACES.ves; bgCache = null;
      try { beats = await (await fetch("beats.json")).json(); } catch (e) { beats = {}; }
      events = spec.own ? ownEvents(beats[spec.m], spec) : plan(beats[spec.m] || beats.show_2, spec.k || 1);
      const dt = 1 / 30;
      while (clock < shot) {
        clock += dt;
        while (ei < events.length && clock >= events[ei].t - 1.0) { const e = events[ei++]; rocket(e.t, e.x, e.y, e.big, e.sp || "", e.col || null); }
        if (!spec.own && !textDone && clock >= 8.5) { textDone = true; showText(); }
        if (!spec.own && !finaleDone && clock >= 16.6) { finaleDone = true; finale(); }
        step(dt);
      }
      draw();
      document.title = "SHOT_READY";
    }
  });
})();
