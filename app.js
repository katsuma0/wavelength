"use strict";
// Wavelength. One device (wheel, screen, dial, card) stays on the table and each phase
// of a turn decides which part of it can be touched. Cards live in spectra.js.
(() => {
  const $ = id => document.getElementById(id);
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
  const buzz = ms => { try { navigator.vibrate && navigator.vibrate(ms); } catch {} };
  const read = k => { try { return JSON.parse(localStorage.getItem("wavelength." + k)); } catch { return null; } };
  const write = (k, v) => { try { localStorage.setItem("wavelength." + k, JSON.stringify(v)); } catch {} };
  function rand(n) { const b = new Uint32Array(1); crypto.getRandomValues(b); return Math.floor(b[0] / 4294967296 * n); }

  /* ---------- settings ---------- */
  const cfg = Object.assign({ names: ["The Highs", "The Lows"], players: [[], []], first: 0, goal: 10, hue: "" }, read("cfg"));
  const saveCfg = () => write("cfg", cfg);
  const team = i => cfg.names[i].trim() || ["The Highs", "The Lows"][i];

  /* ---------- game state ----------
     Positions on the wheel are degrees from the left end (0) to the right end (180).
     phase: spin, peek, guess, bet, open, score, win */
  const WEDGE = 9;                                   // width of each of the five scoring wedges
  let G = null;
  const save = () => write("game", G);
  const points = d => { d = Math.abs(d); return d <= WEDGE * .5 ? 4 : d <= WEDGE * 1.5 ? 3 : d <= WEDGE * 2.5 ? 2 : 0; };

  function newGame() {
    G = { score: [0, 0], turn: cfg.first, seat: [0, 0], deck: [], sudden: 0 };
    G.score[1 - cfg.first] = 1;
    startTurn();
  }
  function startTurn() {
    if (G.deck.length < 2) {
      G.deck = SPECTRA.map((_, i) => i);
      for (let i = G.deck.length - 1; i > 0; i--) { const j = rand(i + 1); [G.deck[i], G.deck[j]] = [G.deck[j], G.deck[i]]; }
    }
    Object.assign(G, { card: [G.deck.pop(), G.deck.pop()], side: 0, secret: null, dial: 90, clue: "", bet: "", peeked: false, last: null });
    phase("spin");
  }
  function phase(p) { G.phase = p; save(); show(); }

  function settle() {                                // the screen is fully open: score the turn
    if (G.phase !== "open") return;
    const me = G.turn, them = 1 - me, d = G.secret - G.dial, got = points(d), side = d < 0 ? "left" : "right";
    const betWon = got !== 4 && G.bet === side;
    G.score[me] += got; G.score[them] += betWon ? 1 : 0;
    const [a, b] = [G.score[me], G.score[them]];
    let over = false, again = false;
    if (G.sudden) { G.sudden--; if (!G.sudden) { if (a !== b) over = true; else G.sudden = 2; } }
    else if (Math.max(a, b) >= cfg.goal) { if (a !== b) over = true; else G.sudden = 2; }
    else again = got === 4 && a < b;
    G.last = { got, side, betWon, over, again };
    buzz(got === 4 ? [40, 60, 40, 60, 120] : 30);
    phase("score");
    if (got === 4 && !calm) { const r = $("rings"); r.classList.remove("burst"); void r.getBoundingClientRect(); r.classList.add("burst"); }
  }
  $("rings").addEventListener("animationend", () => $("rings").classList.remove("burst"));
  function nextTurn() {
    if (G.last.over) return phase("win");
    G.seat[G.turn]++;
    if (!G.last.again) G.turn = 1 - G.turn;
    startTurn();
  }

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

  /* ---------- what each phase does with the device ---------- */
  let spinning = false;
  function spin(dir = 1) {
    if (spinning || G.phase !== "spin") return;
    spinning = true;
    $("actions").querySelectorAll("button").forEach(b => { b.disabled = true; });
    G.secret = 6 + rand(169);                        // the rim stops somewhere unrelated, so it gives nothing away
    put("face", G.secret);
    buzz(20);
    move("rim", part.rim + dir * (900 + rand(360)), 1900, () => { spinning = false; if (G && G.phase === "spin") phase("peek"); });
  }
  function peek(on) {
    if (!G || G.phase !== "peek") return;
    const b = $("peekBtn"); b && b.classList.toggle("held", on);
    move("screen", on ? 180 : 0, on ? 350 : 160);
    if (on) return;
    if (!G.peeked && part.screen > 60) { G.peeked = true; save(); actions(); }
  }
  function openUp() { if (G.phase === "open") move("screen", 180, 1300 * (1 - part.screen / 180) + 150, settle); }
  function turnDial(v) { v = clamp(v, 0, 180); if (Math.floor(v / 6) !== Math.floor(G.dial / 6)) buzz(4); G.dial = v; put("needle", v); aria(); }

  const wheel = $("wheel"); let grab = null;
  function where(e) {                                // pointer angle, -180..360 unwrapped by the caller
    const b = wheel.getBoundingClientRect(), k = b.width / 400;
    const x = e.clientX - b.left - CX * k, y = b.top + (CY - 16) * k - e.clientY;
    return { full: 180 - Math.atan2(y, x) * 180 / Math.PI, pos: y < 0 ? (x < 0 ? 0 : 180) : 180 - Math.atan2(y, x) * 180 / Math.PI };
  }
  wheel.addEventListener("pointerdown", e => {
    if (!G || grab || document.body.dataset.view !== "play") return;
    const p = where(e), ph = G.phase;
    if (!["spin", "peek", "guess", "open"].includes(ph) || spinning) return;
    e.preventDefault();
    grab = { id: e.pointerId, ph, full: p.full, pos: p.pos, screen: part.screen, travel: 0 };
    try { wheel.setPointerCapture(e.pointerId); } catch {}
    if (ph === "peek" || ph === "open") hold("screen");
    if (ph === "guess") turnDial(p.pos);
  });
  wheel.addEventListener("pointermove", e => {
    if (!grab || e.pointerId !== grab.id || G.phase !== grab.ph) return;
    const p = where(e);
    if (grab.ph === "guess") return turnDial(p.pos);
    if (grab.ph === "spin") { const d = ((p.full - grab.full + 540) % 360) - 180; grab.full = p.full; grab.travel += d; return put("rim", part.rim + d); }
    put("screen", clamp(grab.screen + p.pos - grab.pos, 0, 180));
  });
  function drop(e) {
    if (!grab || e.pointerId !== grab.id) return;
    const g = grab; grab = null;
    if (!G || G.phase !== g.ph) return;
    if (g.ph === "guess") save();
    if (g.ph === "spin" && Math.abs(g.travel) > 12) spin(Math.sign(g.travel));
    if (g.ph === "peek") peek(false);
    if (g.ph === "open") part.screen > 50 && e.type === "pointerup" ? openUp() : move("screen", 0, 200);
  }
  wheel.addEventListener("pointerup", drop); wheel.addEventListener("pointercancel", drop);
  wheel.addEventListener("keydown", e => {
    const d = { ArrowLeft: -2, ArrowDown: -2, ArrowRight: 2, ArrowUp: 2 }[e.key];
    if (d && G && G.phase === "guess") { e.preventDefault(); turnDial(G.dial + d); save(); }
  });
  const shut = () => { if (G && G.phase === "peek") { grab = null; peek(false); } };
  addEventListener("blur", shut); document.addEventListener("visibilitychange", () => { if (document.hidden) shut(); });

  function aria() {
    const on = G && G.phase === "guess" && document.body.dataset.view === "play";
    if (!on) { wheel.setAttribute("role", "img"); ["tabindex", "aria-valuenow", "aria-valuemin", "aria-valuemax", "aria-valuetext"].forEach(a => wheel.removeAttribute(a)); return; }
    const pc = Math.round(G.dial / 1.8), [l, r] = words();
    Object.entries({ role: "slider", tabindex: 0, "aria-valuemin": 0, "aria-valuemax": 100, "aria-valuenow": pc, "aria-valuetext": `${pc}% of the way from ${l} to ${r}` }).forEach(([k, v]) => wheel.setAttribute(k, v));
  }

  /* ---------- card ---------- */
  const words = () => SPECTRA[G.card[G.side]].split("|");
  function drawCard() {
    const [l, r] = words(), live = G.phase === "spin" || G.phase === "peek";
    const arrow = d => `<svg viewBox="0 0 30 12" aria-hidden="true"><path d="${d}"/></svg>`;
    $("card").innerHTML = `<span>${arrow("M28 6H2M7 1L2 6L7 11")}${esc(l)}</span><span>${arrow("M2 6H28M23 1L28 6L23 11")}${esc(r)}</span>`;
    $("card").disabled = !live;
    $("card").setAttribute("aria-label", `${l} on the left, ${r} on the right.${live ? " Tap to flip the card." : ""}`);
  }
  $("card").addEventListener("click", () => {
    const c = $("card"); G.side = 1 - G.side; save();
    c.classList.remove("flip"); void c.offsetWidth; c.classList.add("flip");
    setTimeout(() => { if (G) drawCard(); }, calm ? 0 : 200);
  });

  /* ---------- words and buttons around the device ---------- */
  function psychic() { const p = cfg.players[G.turn]; return p.length ? p[G.seat[G.turn] % p.length] : ""; }
  function copy() {
    const me = team(G.turn), them = team(1 - G.turn), who = psychic(), quote = G.clue ? `“${G.clue}”` : "", L = G.last;
    switch (G.phase) {
      case "spin": return [me, who ? `${who} is the Psychic` : "Pick your Psychic", "Psychic, take the phone and spin the wheel. Tap the card to use its other side."];
      case "peek": return ["Everyone else, look away", G.peeked ? "Now give one clue" : "Open the screen", G.peeked ? "Say it out loud, or type it. Need another look? Hold again." : "Hold the button to see the target. It shuts when you let go."];
      case "guess": return [me, quote || "Where does the clue land?", `Talk it over and turn the dial. ${who || "Psychic"}, not a word.`];
      case "bet": return [them, "Left or right?", `${quote ? quote + ". " : ""}Is the centre of the target left or right of the dial?`];
      case "open": return [`${them} bet ${G.bet}`, "Open the screen", "Drag the handle across, or tap the button."];
      case "score": {
        const t = L.got === 4 ? "Bullseye! 4 points" : L.got ? `${L.got} points` : "No points";
        const bet = L.got === 4 ? "No bet point on a bullseye." : L.betWon ? `${them} called it: 1 point.` : `The target was ${L.side}, so ${them} score nothing.`;
        const then = L.again ? ` Still behind, so ${me} go again.` : !L.over && G.sudden === 2 ? " It's a tie. One more turn each." : "";
        return [me, t, bet + then];
      }
      case "win": { const i = G.score[0] > G.score[1] ? 0 : 1; return ["Same wavelength", `${team(i)} win`, `${G.score[i]} to ${G.score[1 - i]}`]; }
    }
  }
  const btn = (id, label, cls = "btn") => `<button class="${cls}" id="${id}">${label}</button>`;
  function actions() {
    const v = document.body.dataset.view, p = G && G.phase, box = $("actions"), on = (id, f) => $(id).addEventListener("click", f);
    if (v === "home") {
      box.innerHTML = (resumable() ? btn("resume", "Resume game") + btn("fresh", "New game", "btn line") : btn("fresh", "Play")) + btn("howBtn", "How to play", "link");
      if (resumable()) on("resume", () => view(G.phase === "win" ? "win" : "play"));
      on("fresh", () => view("setup")); on("howBtn", () => $("how").showModal());
      return;
    }
    if (p === "spin") { box.innerHTML = btn("spinBtn", "Spin the wheel"); on("spinBtn", () => spin()); }
    if (p === "peek") {
      box.innerHTML = (G.peeked ? `<form class="clue" id="clueForm"><input id="clue" maxlength="60" placeholder="Clue (optional)" aria-label="Your clue, optional" autocomplete="off" enterkeyhint="done"><button class="btn">Pass on</button></form>` : "") + btn("peekBtn", "Hold to look", G.peeked ? "btn line" : "btn");
      const b = $("peekBtn");
      b.addEventListener("pointerdown", e => { e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch {} peek(true); });
      ["pointerup", "pointercancel"].forEach(t => b.addEventListener(t, () => peek(false)));
      b.addEventListener("contextmenu", e => e.preventDefault());
      b.addEventListener("keydown", e => { if ((e.key === " " || e.key === "Enter") && !e.repeat) { e.preventDefault(); peek(true); } });
      b.addEventListener("keyup", e => { if (e.key === " " || e.key === "Enter") peek(false); });
      if (G.peeked) {
        $("clue").value = G.clue;
        $("clue").addEventListener("input", e => { G.clue = e.target.value.trim(); save(); });
        $("clueForm").addEventListener("submit", e => { e.preventDefault(); $("clue").blur(); phase("guess"); });
      }
      speak();
    }
    if (p === "guess") { box.innerHTML = btn("lock", "Lock it in"); on("lock", () => phase("bet")); }
    if (p === "bet") {
      box.innerHTML = `<div class="pair">${btn("betL", "Left") + btn("betR", "Right")}</div>` + btn("undo", "Move the dial again", "link");
      on("betL", () => { G.bet = "left"; phase("open"); }); on("betR", () => { G.bet = "right"; phase("open"); }); on("undo", () => phase("guess"));
    }
    if (p === "open") { box.innerHTML = btn("openBtn", "Open the screen") + btn("undo", "Change the bet", "link"); on("openBtn", openUp); on("undo", () => { if (part.screen < 5) phase("bet"); }); }
    if (p === "score") { box.innerHTML = btn("next", G.last.over ? "See who won" : "Next turn"); on("next", nextTurn); }
    if (p === "win") { box.innerHTML = btn("again", "Play again") + btn("change", "Change teams", "link"); on("again", () => { newGame(); view("play"); }); on("change", () => view("setup")); }
  }
  function speak() {
    const [a, b, c] = copy();
    $("who").textContent = a; $("title").textContent = b; $("sub").textContent = c;
    $("title").classList.toggle("long", b.length > 26);
  }
  function lanes() {
    const box = $("lanes");
    if (!box.children.length) box.innerHTML = '<div class="lane"><span></span><div class="track"><i class="peg"></i></div><b></b></div>'.repeat(2);
    [...box.children].forEach((el, i) => {
      el.classList.toggle("on", (G.phase === "bet" ? 1 - G.turn : G.turn) === i);
      el.querySelector("span").textContent = team(i); el.querySelector("b").textContent = G.score[i];
      const track = el.querySelector(".track").style;
      track.setProperty("--gap", 100 / cfg.goal + "%"); track.setProperty("--tile", 100 / (cfg.goal + 1) + "%");
      el.querySelector(".peg").style.left = Math.min(100, G.score[i] / cfg.goal * 100) + "%";
    });
  }
  function show() {
    if (G.phase === "win" && document.body.dataset.view !== "win") return view("win");
    const acting = G.phase === "bet" ? 1 - G.turn : G.phase === "win" ? (G.score[0] > G.score[1] ? 0 : 1) : G.turn;
    paint(acting ? "cream" : "accent");
    lanes(); speak(); drawCard(); actions(); aria();
    if (G.secret !== null && !spinning) put("face", G.secret);
    put("needle", G.dial);
    wheel.classList.toggle("canopen", G.phase === "open"); wheel.classList.toggle("opened", G.phase === "score");
    const want = G.phase === "score" ? 180 : 0;
    if (part.screen !== want) move("screen", want, 250);
  }
  function paint(bg) {
    document.body.dataset.bg = bg;
    if (cfg.hue) document.documentElement.dataset.hue = cfg.hue; else delete document.documentElement.dataset.hue;
    const css = getComputedStyle(document.documentElement);
    document.querySelector('meta[name="theme-color"]').content = css.getPropertyValue("--" + bg).trim();
  }
  const resumable = () => G && G.phase !== "win";
  function view(v) {
    document.body.dataset.view = v;
    if (v === "play" || v === "win") return show();
    paint(v === "home" ? "accent" : "cream");
    if (v === "home") { hold("screen"); put("screen", 180); put("face", 122); put("needle", 118); aria(); actions(); }
    else setup();
  }

  /* ---------- setup ---------- */
  function setup() {
    $("teams").innerHTML = [0, 1].map(i => `<div class="team">
      <input class="tname" maxlength="14" aria-label="Team ${i + 1} name" autocomplete="off" value="${esc(cfg.names[i])}">
      <button class="first" aria-pressed="${cfg.first === i}">${cfg.first === i ? "Goes first" : "Goes second, starts with 1 point"}</button>
      <div class="names">${cfg.players[i].map((p, k) => `<button data-k="${k}" aria-label="Remove ${esc(p)}">${esc(p)} ×</button>`).join("")}</div>
      <input class="add" maxlength="12" placeholder="Add player names (optional)" aria-label="Add a player to team ${i + 1}" autocomplete="off" enterkeyhint="done"></div>`).join("");
    [...$("teams").children].forEach((el, i) => {
      el.querySelector(".tname").addEventListener("input", e => { cfg.names[i] = e.target.value; saveCfg(); });
      el.querySelector(".first").addEventListener("click", () => { cfg.first = i; saveCfg(); setup(); });
      el.querySelectorAll(".names button").forEach(b => b.addEventListener("click", () => { cfg.players[i].splice(+b.dataset.k, 1); saveCfg(); setup(); }));
      const add = el.querySelector(".add");
      add.addEventListener("keydown", e => { if (e.key === "Enter" && take(add, i)) { setup(); $("teams").children[i].querySelector(".add").focus(); } });
    });
    $("goal").textContent = cfg.goal; $("less").disabled = cfg.goal <= 5; $("more").disabled = cfg.goal >= 20;
    $("hues").innerHTML = [["", "Red", "#ef4a32", "#17183b"], ["teal", "Teal", "#2fb8a2", "#0f2a33"], ["gold", "Gold", "#f3a72e", "#2b1b36"]]
      .map(([id, n, a, i]) => `<button data-h="${id}" aria-label="${n}" aria-pressed="${cfg.hue === id}" style="--a:${a};--i:${i}"></button>`).join("");
    $("hues").querySelectorAll("button").forEach(b => b.addEventListener("click", () => { cfg.hue = b.dataset.h; saveCfg(); paint("cream"); setup(); }));
  }
  function take(input, i) { const n = input.value.trim(); if (!n) return false; cfg.players[i].push(n); input.value = ""; saveCfg(); return true; }
  $("less").addEventListener("click", () => { cfg.goal--; saveCfg(); setup(); });
  $("more").addEventListener("click", () => { cfg.goal++; saveCfg(); setup(); });
  $("backBtn").addEventListener("click", () => view("home"));
  $("startBtn").addEventListener("click", () => {
    document.querySelectorAll(".add").forEach((a, i) => take(a, i));   // a name typed but not entered still counts
    put("screen", 0); document.body.dataset.view = "play"; newGame();
  });

  /* ---------- menu ---------- */
  document.querySelectorAll("[data-close]").forEach(b => b.addEventListener("click", () => b.closest("dialog").close()));
  $("menuBtn").addEventListener("click", () => $("menu").showModal());
  $("menuHow").addEventListener("click", () => { $("menu").close(); $("how").showModal(); });
  $("menuQuit").addEventListener("click", () => { $("menu").close(); view("home"); });

  const old = read("game");
  if (old && old.phase && old.card && old.card.every(i => SPECTRA[i])) G = old;
  view("home");
})();
