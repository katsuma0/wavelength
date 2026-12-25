"use strict";
// Wavelength: the wheel, the pin and the prompt. A round goes look, guess, shown.
// Prompts live in spectra.js.
(() => {
  const $ = id => document.getElementById(id);
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
  const buzz = ms => { try { navigator.vibrate && navigator.vibrate(ms); } catch {} };
  const read = k => { try { return JSON.parse(localStorage.getItem("wavelength." + k)); } catch { return null; } };
  const write = (k, v) => { try { localStorage.setItem("wavelength." + k, JSON.stringify(v)); } catch {} };
  function rand(n) { const b = new Uint32Array(1); crypto.getRandomValues(b); return Math.floor(b[0] / 4294967296 * n); }

  /* Positions on the wheel are degrees from the left end (0) to the right end (180). */
  const WEDGE = 9;                                   // width of each of the five scoring wedges
  const points = d => { d = Math.abs(d); return d <= WEDGE * .5 ? 4 : d <= WEDGE * 1.5 ? 3 : d <= WEDGE * 2.5 ? 2 : 0; };
  let G = null;                                      // { n, deck, card, secret, dial, phase }
  const save = () => write("round", G);

  /* ---------- drawing the device ---------- */
  const CX = 200, CY = 196, R = 142;
  const at = (pos, r) => { const a = (180 - pos) * Math.PI / 180; return [CX + r * Math.cos(a), CY - r * Math.sin(a)]; };
  const n1 = v => v.toFixed(1);
  const wedge = (a, b, r) => { const p = at(a, r), q = at(b, r); return `M${CX} ${CY}L${p.map(n1)}A${r} ${r} 0 0 1 ${q.map(n1)}Z`; };
  function wavy(cx, cy, r, amp, k, steps, phase = 0) {
    let d = "";
    for (let i = 0; i < steps; i++) { const t = i / steps * 2 * Math.PI, q = r + amp * Math.cos(k * t + phase); d += (i ? "L" : "M") + n1(cx + q * Math.cos(t)) + " " + n1(cy + q * Math.sin(t)); }
    return d + "Z";
  }
  function flecks(n, inside) {                       // the speckle on the plastic, always the same
    let s = 7, out = ""; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647;
    for (let i = 0; i < n; i++) { const p = at(rnd() * 180, 22 + rnd() * 126), y = inside ? p[1] : 2 * CY - p[1]; out += `<circle class="fleck" cx="${n1(p[0])}" cy="${n1(y)}" r="${n1(.5 + rnd() * .9)}"/>`; }
    return out;
  }
  const mid = 90, w = WEDGE;
  const face = [[-2.5, "w2", 2], [-1.5, "w3", 3], [-.5, "w4", 4], [.5, "w3", 3], [1.5, "w2", 2]].map(([k, cls, n]) => {
    const c = mid + (k + .5) * w, p = at(c, R - 17);
    return `<path class="wedge ${cls}" d="${wedge(mid + k * w, mid + (k + 1) * w, R)}"/><text class="pt" transform="translate(${p.map(n1)}) rotate(${n1(c - 90)})" y="6">${n}</text>`;
  }).join("");
  $("wheel").innerHTML = `
    <g id="gRim"><path class="rim" d="${wavy(CX, CY, 165, 5, 36, 360)}"/></g>
    <circle class="hoop" cx="${CX}" cy="${CY}" r="155"/>
    <circle class="window" cx="${CX}" cy="${CY}" r="${R}"/>
    <g id="gFace">${face}</g>
    <g id="gScreen"><path class="screen" d="${wedge(0, 180, R + 1)}"/>${flecks(60, true)}</g>
    <path class="body" d="M${CX - 155} ${CY - 1}H${CX + 155}A155 155 0 0 1 ${CX - 155} ${CY - 1}Z"/>${flecks(60, false)}
    <g id="gHandle"><rect class="handle" x="${CX - 196}" y="${CY - 9}" width="58" height="18" rx="9"/></g>
    <g id="gNeedle"><path class="needle" d="M${CX - 4} ${CY}L${CX - 2.5} ${CY - R + 8}H${CX + 2.5}L${CX + 4} ${CY}Z"/></g>
    <circle class="knob" cx="${CX}" cy="${CY}" r="27"/><circle class="knob2" cx="${CX}" cy="${CY}" r="19"/>`;
  $("rings").innerHTML = Array.from({ length: 19 }, (_, i) => `<path class="r${i % 3}" d="${wavy(0, 0, 760 - i * 40, (760 - i * 40) * .07, 10, 240, i * .22)}"/>`).join("");

  /* moving parts: rim, target face, screen (0 shut, 180 open), needle */
  const part = { rim: 0, face: 90, screen: 0, needle: 90 }, runs = {};
  const node = { rim: $("gRim"), face: $("gFace"), needle: $("gNeedle") };
  function put(k, v) {
    part[k] = v;
    if (k === "screen") { $("gScreen").setAttribute("transform", `rotate(${v} ${CX} ${CY})`); $("gHandle").setAttribute("transform", `rotate(${4 + v * 172 / 180} ${CX} ${CY})`); }
    else node[k].setAttribute("transform", `rotate(${k === "rim" ? v : v - 90} ${CX} ${CY})`);
  }
  function move(k, to, ms, done) {
    const from = part[k], t0 = performance.now(), run = runs[k] = {};
    if (calm || !ms) { put(k, to); done && done(); return; }
    const step = t => {
      if (runs[k] !== run) return;
      const x = clamp((t - t0) / ms, 0, 1);
      put(k, from + (to - from) * (1 - Math.pow(1 - x, 3)));
      x < 1 ? requestAnimationFrame(step) : done && done();
    };
    requestAnimationFrame(step);
  }
  const hold = k => { runs[k] = null; };             // stop an animation where it is

  /* ---------- a round ---------- */
  function newRound() {
    const g = G || { n: -1, deck: [] };
    if (!g.deck.length) {
      g.deck = SPECTRA.map((_, i) => i);
      for (let i = g.deck.length - 1; i > 0; i--) { const j = rand(i + 1); [g.deck[i], g.deck[j]] = [g.deck[j], g.deck[i]]; }
    }
    G = { n: g.n + 1, deck: g.deck, card: g.deck.pop(), secret: 6 + rand(169), dial: 90, phase: "look" };
    grab = null; $("lookBtn").classList.remove("held");
    // shut the screen before the target moves, so neither the old nor the new one shows
    const round = G;
    ready = false;
    move("screen", 0, part.screen > 1 ? 220 : 0, () => {
      if (G !== round) return;
      put("face", G.secret); ready = true;
      move("rim", part.rim + 500 + rand(360), 1100);  // the rim stops somewhere unrelated, so it gives nothing away
    });
    move("needle", 90, 300);
    phase("look");
  }
  function phase(p) { G.phase = p; save(); show(); }
  function peek(on) {
    if (G.phase !== "look" || (on && !ready)) return;
    $("lookBtn").classList.toggle("held", on);
    move("screen", on ? 180 : 0, on ? 350 : 160);
  }
  function reveal() {
    if (G.phase !== "guess") return;
    const round = G;
    move("screen", 180, 1300 * (1 - part.screen / 180) + 150, () => {
      if (G !== round || G.phase !== "guess") return;
      const got = points(G.secret - G.dial);
      buzz(got === 4 ? [40, 60, 40, 60, 120] : 30);
      phase("shown");
      if (got === 4 && !calm) $("rings").classList.add("burst");
    });
  }
  $("rings").addEventListener("animationend", () => $("rings").classList.remove("burst"));

  function show() {
    const p = G.phase, got = points(G.secret - G.dial);
    const [title, sub] = {
      look: ["Everyone else, look away", "Hold to see the target, think of a clue, then pass it on."],
      guess: ["Turn the pin", "Drag it to where the clue lands."],
      shown: [got === 4 ? "Bullseye! 4 points" : got ? `${got} points` : "Missed it", ""],
    }[p];
    $("title").textContent = title; $("sub").textContent = sub;
    const arrow = d => `<svg viewBox="0 0 30 12" aria-hidden="true"><path d="${d}"/></svg>`, [l, r] = words();
    $("card").innerHTML = `<span>${arrow("M28 6H2M7 1L2 6L7 11")}${l}</span><span>${arrow("M2 6H28M23 1L28 6L23 11")}${r}</span>`;
    document.querySelectorAll("[data-on]").forEach(el => { el.hidden = !el.dataset.on.split(" ").includes(p); });
    wheel.classList.toggle("canopen", p === "guess"); wheel.classList.toggle("opened", p === "shown");
    paint(); aria();
  }
  const words = () => SPECTRA[G.card].split("|");

  /* ---------- touching the wheel ---------- */
  const wheel = $("wheel"); let grab = null, ready = true;
  function turnDial(v) { v = clamp(v, 0, 180); if (Math.floor(v / 6) !== Math.floor(G.dial / 6)) buzz(4); G.dial = v; put("needle", v); aria(); }
  function where(e) {
    const b = wheel.getBoundingClientRect(), k = b.width / 400;
    const x = (e.clientX - b.left) / k - CX, y = CY - 16 - (e.clientY - b.top) / k;
    return { x, y, pos: y < 0 ? (x < 0 ? 0 : 180) : 180 - Math.atan2(y, x) * 180 / Math.PI };
  }
  wheel.addEventListener("pointerdown", e => {
    if (grab || G.phase === "shown" || !ready) return;
    const p = where(e), handle = p.x < -130 && Math.abs(p.y) < 34;
    if (G.phase === "look" && !handle) return;
    e.preventDefault();
    grab = { id: e.pointerId, what: handle ? "screen" : "needle", pos: p.pos, screen: part.screen };
    try { wheel.setPointerCapture(e.pointerId); } catch {}
    hold(grab.what);
    if (!handle) { hold("screen"); put("screen", 0); turnDial(p.pos); }
  });
  wheel.addEventListener("pointermove", e => {
    if (!grab || e.pointerId !== grab.id) return;
    const p = where(e);
    grab.what === "needle" ? turnDial(p.pos) : put("screen", clamp(grab.screen + p.pos - grab.pos, 0, 180));
  });
  function drop(e) {
    if (!grab || e.pointerId !== grab.id) return;
    const g = grab; grab = null;
    if (g.what === "needle") return save();
    if (G.phase === "guess" && part.screen > 50 && e.type === "pointerup") return reveal();
    move("screen", 0, 180);
  }
  wheel.addEventListener("pointerup", drop); wheel.addEventListener("pointercancel", drop);
  wheel.addEventListener("keydown", e => {
    const d = { ArrowLeft: -2, ArrowDown: -2, ArrowRight: 2, ArrowUp: 2 }[e.key];
    if (d && G.phase === "guess") { e.preventDefault(); turnDial(G.dial + d); save(); }
  });
  function aria() {
    if (G.phase !== "guess") { wheel.setAttribute("role", "img"); ["tabindex", "aria-valuenow", "aria-valuemin", "aria-valuemax", "aria-valuetext"].forEach(a => wheel.removeAttribute(a)); return; }
    const pc = Math.round(G.dial / 1.8), [l, r] = words();
    Object.entries({ role: "slider", tabindex: 0, "aria-valuemin": 0, "aria-valuemax": 100, "aria-valuenow": pc, "aria-valuetext": `${pc}% of the way from ${l} to ${r}` }).forEach(([k, v]) => wheel.setAttribute(k, v));
  }

  /* ---------- buttons ---------- */
  const look = $("lookBtn");
  look.addEventListener("pointerdown", e => { e.preventDefault(); try { look.setPointerCapture(e.pointerId); } catch {} peek(true); });
  ["pointerup", "pointercancel"].forEach(t => look.addEventListener(t, () => peek(false)));
  look.addEventListener("contextmenu", e => e.preventDefault());
  look.addEventListener("keydown", e => { if ((e.key === " " || e.key === "Enter") && !e.repeat) { e.preventDefault(); peek(true); } });
  look.addEventListener("keyup", e => { if (e.key === " " || e.key === "Enter") peek(false); });
  const shut = () => { if (G.phase === "look") { grab = null; peek(false); } };
  addEventListener("blur", shut); document.addEventListener("visibilitychange", () => { if (document.hidden) shut(); });
  $("passBtn").addEventListener("click", () => { shut(); phase("guess"); });
  $("revealBtn").addEventListener("click", reveal);
  $("nextBtn").addEventListener("click", newRound);
  $("skipBtn").addEventListener("click", newRound);

  /* ---------- colour + menu ---------- */
  const HUES = [["", "Red", "#ef4a32", "#17183b"], ["teal", "Teal", "#2fb8a2", "#0f2a33"], ["gold", "Gold", "#f3a72e", "#2b1b36"]];
  let hue = read("hue") || "";
  function paint() {
    const bg = G.n % 2 ? "cream" : "accent", root = document.documentElement;
    document.body.dataset.bg = bg;
    if (hue) root.dataset.hue = hue; else delete root.dataset.hue;
    document.querySelector('meta[name="theme-color"]').content = getComputedStyle(root).getPropertyValue("--" + bg).trim();
    [...$("hues").children].forEach(b => b.setAttribute("aria-pressed", b.dataset.h === hue));
  }
  $("hues").innerHTML = HUES.map(([id, n, a, i]) => `<button data-h="${id}" aria-label="${n}" style="--a:${a};--i:${i}"></button>`).join("");
  [...$("hues").children].forEach(b => b.addEventListener("click", () => { hue = b.dataset.h; write("hue", hue); paint(); }));
  $("menuBtn").addEventListener("click", () => $("menu").showModal());
  $("closeBtn").addEventListener("click", () => $("menu").close());

  /* ---------- pick up where the phone left off ---------- */
  const old = read("round");
  if (old && SPECTRA[old.card] && Array.isArray(old.deck) && ["look", "guess", "shown"].includes(old.phase)) {
    G = old; put("face", G.secret); put("needle", G.dial); put("screen", G.phase === "shown" ? 180 : 0); show();
  } else newRound();
})();
