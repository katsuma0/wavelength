"use strict";
// Wavelength: pass-the-phone party game. Spectrum cards live in spectra.js, the look lives in index.html.
(() => {
  const $ = id => document.getElementById(id);
  const SCREENS = ["home", "setup", "psychic", "guess", "predict", "reveal", "win"];
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const after = (ms, fn) => setTimeout(fn, calm ? 0 : ms);

  /* ---------- storage that never throws ---------- */
  function area() { try { return window.localStorage; } catch { return null; } }
  const store = area();
  function read(key, fallback) {
    try { const v = store.getItem("wl." + key); return v === null ? fallback : JSON.parse(v); } catch { return fallback; }
  }
  function write(key, value) { try { store.setItem("wl." + key, JSON.stringify(value)); } catch {} }
  function wipe(key) { try { store.removeItem("wl." + key); } catch {} }

  /* ---------- settings ---------- */
  const cfg = { names: ["Team A", "Team B"], goal: 10, theme: "" };
  const saved = read("cfg", null);
  if (saved && Array.isArray(saved.names)) {
    cfg.names = [String(saved.names[0] || "Team A"), String(saved.names[1] || "Team B")];
    cfg.goal = Math.min(20, Math.max(5, Number(saved.goal) || 10));
    cfg.theme = String(saved.theme || "");
  }
  const saveCfg = () => write("cfg", cfg);

  /* ---------- scoring ---------- */
  const ZONE = [[4, 4], [9, 3], [14, 2]];             // half-width of each scoring band (in dial %), points
  const pointsFor = d => { d = Math.abs(d); for (const [w, p] of ZONE) if (d <= w) return p; return 0; };

  /* ---------- game state ---------- */
  let G = null;           // { teams:[{score}], turn, deck:[], card:"L|R", secret, dial, guess, last, phase, bonus, t }
  const MAX_AGE = 6 * 60 * 60 * 1000;

  function rand(n) {
    const c = window.crypto;
    if (!c || !c.getRandomValues) return Math.floor(Math.random() * n);
    const limit = Math.floor(0x100000000 / n) * n, buf = new Uint32Array(1);
    do c.getRandomValues(buf); while (buf[0] >= limit);
    return buf[0] % n;
  }
  function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = rand(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  const persist = () => { if (G) { G.t = Date.now(); write("game", G); } };

  function drawCard() {
    if (!G.deck.length) G.deck = shuffle(SPECTRA.map((_, i) => i));
    G.card = G.deck.pop();
    G.secret = 10 + rand(81);        // 10..90 so every scoring band stays on the dial
  }
  const spec = () => SPECTRA[G.card].split("|");
  const team = i => cfg.names[i] || (i ? "Team B" : "Team A");

  function newGame() {
    G = { teams: [{ score: 0 }, { score: 1 }], turn: 0, deck: [], card: 0, secret: 50, dial: 50, guess: null, last: null, phase: "psychic", bonus: false, over: false, t: 0 };
    drawCard();
    go("psychic");
  }

  /* ---------- dial drawing ---------- */
  const R = 140, CX = 160, CY = 165;
  const pt = (v, r = R) => { const a = Math.PI * (1 - v / 100); return [CX + r * Math.cos(a), CY - r * Math.sin(a)]; };
  function wedge(a, b, r = R) {
    a = Math.max(0, a); b = Math.min(100, b);
    const p = pt(a, r), q = pt(b, r);
    return `M${CX} ${CY}L${p[0].toFixed(2)} ${p[1].toFixed(2)}A${r} ${r} 0 0 1 ${q[0].toFixed(2)} ${q[1].toFixed(2)}Z`;
  }
  function dialMarkup() {
    return `<svg class="dial" viewBox="0 0 320 190" aria-hidden="true">
      <path class="dome" d="${wedge(0, 100)}"/>
      <g class="zones"><path class="z2"/><path class="z3"/><path class="z4"/></g>
      <g class="nums"><text class="a2"/><text class="a3"/><text class="n4"/><text class="b3"/><text class="b2"/></g>
      <path class="cover" d="${wedge(0, 100, R + 3)}"/>
      <text class="q" x="${CX}" y="${CY - 44}">?</text>
      <line class="needle" x1="${CX}" y1="${CY}" x2="${CX}" y2="${CY - R}"/>
      <circle class="knob" cx="${CX}" cy="${CY}" r="16"/>
    </svg>`;
  }
  function setZones(svg, s) {
    const [w4, w3, w2] = [ZONE[0][0], ZONE[1][0], ZONE[2][0]];
    svg.querySelector(".z2").setAttribute("d", wedge(s - w2, s + w2));
    svg.querySelector(".z3").setAttribute("d", wedge(s - w3, s + w3));
    svg.querySelector(".z4").setAttribute("d", wedge(s - w4, s + w4));
    const put = (cls, v, txt) => { const t = svg.querySelector("." + cls), p = pt(v, R - 14); t.setAttribute("x", p[0]); t.setAttribute("y", p[1] + 4); t.textContent = txt; };
    put("a2", s - (w3 + w2) / 2, "2"); put("a3", s - (w4 + w3) / 2, "3"); put("n4", s, "4");
    put("b3", s + (w4 + w3) / 2, "3"); put("b2", s + (w3 + w2) / 2, "2");
  }
  function setNeedle(svg, v) {
    const p = pt(v, R + 6), n = svg.querySelector(".needle");
    n.setAttribute("x2", p[0].toFixed(2)); n.setAttribute("y2", p[1].toFixed(2));
  }
  const endsMarkup = () => { const [l, r] = spec(); return `<div class="ends"><div><small>◀ Left</small>${l}</div><div><small>Right ▶</small>${r}</div></div>`; };
  function mountDial(host, opts) {
    host.innerHTML = dialMarkup() + endsMarkup();
    const svg = host.querySelector("svg");
    if (opts.zones) { setZones(svg, G.secret); svg.classList.add("showz"); }
    if (opts.needle === false) svg.querySelector(".needle").style.display = svg.querySelector(".knob").style.display = "none";
    else setNeedle(svg, G.dial);
    return svg;
  }

  /* ---------- screens ---------- */
  let screen = "home";
  function go(name, opts) {
    if (!SCREENS.includes(name)) name = "home";
    screen = name;
    if (G && ["psychic", "guess", "predict", "reveal", "win"].includes(name)) { G.phase = name; persist(); }
    if (name === "home") renderHome();
    if (name === "setup") renderSetup();
    if (name === "psychic") renderPsychic();
    if (name === "guess") renderGuess();
    if (name === "predict") renderPredict();
    if (name === "reveal") renderReveal();
    if (name === "win") renderWin();
    SCREENS.forEach(id => $(id).classList.toggle("active", id === name));
    const tone = $(name).dataset.tone || "ink";
    document.body.dataset.tone = tone;
    document.body.dataset.screen = name;
    const m = document.querySelector('meta[name="theme-color"]');
    if (m) m.content = getComputedStyle(document.documentElement).getPropertyValue(tone === "accent" ? "--accent" : "--ink").trim();
  }

  function scoreboard(el, popIdx) {
    el.innerHTML = [0, 1].map(i =>
      `<div class="chip${G && G.turn === i && screen !== "win" ? " on" : ""}"><span>${esc(team(i))}</span><b${popIdx === i ? ' class="pop"' : ""}>${G.teams[i].score}</b></div>`).join("");
  }
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const sbs = () => document.querySelectorAll("#" + screen + " .sb");

  function renderHome() {
    const ok = G && !G.over && Date.now() - G.t < MAX_AGE;
    $("resumeBtn").hidden = !ok;
    $("startHome").className = ok ? "btn ghost" : "btn dark";
  }

  function renderSetup() {
    $("n0").value = cfg.names[0]; $("n1").value = cfg.names[1];
    $("goal").textContent = cfg.goal;
    $("minus").disabled = cfg.goal <= 5; $("plus").disabled = cfg.goal >= 20;
    document.querySelectorAll("#themes button").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.themeId === cfg.theme)));
  }

  function renderPsychic() {
    sbs().forEach(e => scoreboard(e));
    $("pLabel").textContent = G.bonus ? "Bonus turn · same team" : "Pass the phone to";
    $("pTitle").innerHTML = `${esc(team(G.turn))}'s <em>Psychic</em>`;
    $("card").classList.remove("open");
    $("hideBtn").classList.add("hide");
    mountDial($("pDial"), { zones: true, needle: false });
  }
  function openCard() {
    const c = $("card");
    if (c.classList.contains("open")) return;
    c.classList.add("open");
    $("hideBtn").classList.remove("hide");
  }

  function renderGuess() {
    sbs().forEach(e => scoreboard(e));
    $("gTitle").innerHTML = `${esc(team(G.turn))}, <em>turn the dial</em>`;
    G.dial = G.dial == null ? 50 : G.dial;
    gSvg = mountDial($("gDial"), {});
  }
  function renderPredict() {
    sbs().forEach(e => scoreboard(e));
    const o = 1 - G.turn;
    $("oLabel").textContent = team(o) + " · your call";
    mountDial($("oDial"), {});
  }
  function renderReveal() {
    const L = G.last;
    sbs().forEach(e => scoreboard(e));
    const r = $("reveal");
    r.classList.remove("shown");
    const svg = mountDial($("rDial"), {});
    setZones(svg, G.secret); setNeedle(svg, G.dial);
    // show the scoreboard as it was before this turn, then update it with the reveal
    const before = L.before;
    sbs().forEach(e => { e.innerHTML = [0, 1].map(i => `<div class="chip${G.turn === i ? " on" : ""}"><span>${esc(team(i))}</span><b>${before[i]}</b></div>`).join(""); });
    $("nextBtn").classList.add("hide");
    $("rPts").innerHTML = "";
    const p = L.p, word = p === 4 ? "Bullseye" : p === 3 ? "So close" : p === 2 ? "Not bad" : "Missed";
    $("rPts").innerHTML = `+${p}<small>${word}</small>`;
    const a = esc(team(G.turn)), o = esc(team(1 - G.turn));
    let opp;
    if (L.p === 4) opp = `${a} nailed it, so ${o} gets nothing for their guess.`;
    else if (L.oppOK) opp = `${o} called ${L.guess} correctly: <b>+1</b>.`;
    else opp = `${o} guessed ${L.guess}, but the target was ${L.side}.`;
    $("rOpp").innerHTML = opp;
    $("rBonus").hidden = !L.bonus || G.over;
    $("nextBtn").textContent = G.over ? "See results" : "Next turn";
    after(450, () => svg.classList.add("open"));
    after(1250, () => {
      r.classList.add("shown");
      sbs().forEach(e => scoreboard(e));
      sbs().forEach(e => { const b = e.querySelectorAll(".chip b"); [0, 1].forEach(i => { if (G.teams[i].score !== before[i]) b[i].classList.add("pop"); }); });
      $("nextBtn").classList.remove("hide");
    });
  }
  function renderWin() {
    const [a, b] = G.teams.map(t => t.score);
    const w = a === b ? -1 : a > b ? 0 : 1;
    $("wName").innerHTML = w < 0 ? "Dead<span>heat</span>" : `${esc(team(w))}<span>wins</span>`;
    $("wFinal").innerHTML = [0, 1].map(i => `<div>${esc(team(i))}<b>${G.teams[i].score}</b></div>`).join("");
  }

  /* ---------- the dial: drag + nudge ---------- */
  let gSvg = null, dragging = false;
  function setDial(v) {
    G.dial = Math.min(100, Math.max(0, v));
    if (gSvg) setNeedle(gSvg, G.dial);
  }
  function fromPointer(e) {
    const r = gSvg.getBoundingClientRect(), k = r.width / 320;
    const x = e.clientX - (r.left + CX * k), y = (r.top + CY * k) - e.clientY;
    if (y <= 0) return x < 0 ? 0 : 100;
    return 100 * (1 - Math.atan2(y, x) / Math.PI);
  }
  const gScreen = $("guess");
  gScreen.addEventListener("pointerdown", e => {
    if (!gSvg || e.target.closest("button")) return;
    dragging = true; try { gScreen.setPointerCapture(e.pointerId); } catch {}
    setDial(fromPointer(e));
  });
  gScreen.addEventListener("pointermove", e => { if (dragging) setDial(fromPointer(e)); });
  const stop = () => { if (dragging) { dragging = false; persist(); } };
  gScreen.addEventListener("pointerup", stop); gScreen.addEventListener("pointercancel", stop);
  function hold(btn, delta) {
    let timer = null, rep = null;
    const end = () => { clearTimeout(timer); clearInterval(rep); timer = rep = null; persist(); };
    btn.addEventListener("pointerdown", e => {
      e.preventDefault(); e.stopPropagation(); setDial(G.dial + delta);
      timer = setTimeout(() => { rep = setInterval(() => setDial(G.dial + delta), 45); }, 350);
    });
    ["pointerup", "pointerleave", "pointercancel"].forEach(ev => btn.addEventListener(ev, end));
    btn.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") setDial(G.dial + delta); });
  }
  hold($("gl"), -1); hold($("gr"), 1);

  /* ---------- turn flow ---------- */
  function resolve(guess) {
    const diff = G.secret - G.dial, p = pointsFor(diff);
    const side = diff < 0 ? "left" : "right";
    const a = G.turn, o = 1 - a, before = G.teams.map(t => t.score);
    const oppOK = p !== 4 && guess === side;
    G.teams[a].score += p;
    if (oppOK) G.teams[o].score += 1;
    const [sa, so] = [G.teams[a].score, G.teams[o].score];
    const goal = cfg.goal;
    G.over = (sa >= goal || so >= goal) && sa !== so;
    const bonus = !G.over && p === 4 && sa < so;
    G.last = { p, guess, side, oppOK, before, bonus };
    G.bonus = bonus;
    go("reveal");
  }
  function nextTurn() {
    if (G.over) { go("win"); return; }
    if (!G.bonus) G.turn = 1 - G.turn;
    G.dial = 50; G.guess = null; G.last = null;
    drawCard();
    go("psychic");
  }

  /* ---------- wiring ---------- */
  function tap(el, fn) { el.addEventListener("click", fn); }
  document.querySelectorAll("[data-go]").forEach(b => tap(b, () => go(b.dataset.go)));
  tap($("startHome"), () => go("setup"));
  tap($("resumeBtn"), () => go(G.phase === "win" ? "win" : G.phase));
  tap($("startBtn"), () => { cfg.names = [$("n0").value.trim() || "Team A", $("n1").value.trim() || "Team B"]; saveCfg(); newGame(); });
  tap($("againBtn"), () => newGame());
  tap($("minus"), () => { cfg.goal = Math.max(5, cfg.goal - 1); saveCfg(); renderSetup(); });
  tap($("plus"), () => { cfg.goal = Math.min(20, cfg.goal + 1); saveCfg(); renderSetup(); });
  ["n0", "n1"].forEach((id, i) => $(id).addEventListener("input", e => { cfg.names[i] = e.target.value; saveCfg(); }));
  document.querySelectorAll("#themes button").forEach(b => tap(b, () => { applyTheme(b.dataset.themeId); saveCfg(); renderSetup(); }));
  function applyTheme(id) {
    cfg.theme = id || "";
    if (cfg.theme) document.documentElement.dataset.theme = cfg.theme; else delete document.documentElement.dataset.theme;
    const m = document.querySelector('meta[name="theme-color"]');
    if (m) m.content = getComputedStyle(document.documentElement).getPropertyValue(document.body.dataset.tone === "accent" ? "--accent" : "--ink").trim();
  }

  tap($("card"), openCard);
  $("card").addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openCard(); } });
  tap($("swapBtn"), e => {
    e.stopPropagation();
    drawCard(); persist();
    mountDial($("pDial"), { zones: true, needle: false });
  });
  tap($("hideBtn"), () => { $("card").classList.remove("open"); after(250, () => go("guess")); });
  tap($("lockBtn"), () => { persist(); go("predict"); });
  tap($("sideL"), () => resolve("left"));
  tap($("sideR"), () => resolve("right"));
  tap($("nextBtn"), nextTurn);

  const how = $("how");
  tap($("howBtn"), () => how.classList.add("open"));
  tap($("howClose"), () => how.classList.remove("open"));

  /* ---------- boot ---------- */
  applyTheme(cfg.theme);
  const g = read("game", null);
  if (g && g.teams && Date.now() - g.t < MAX_AGE && !g.over) G = g;
  go("home");
})();
