// Győzelmi animációk a kivetítőn: meccsgyőzelem (pár másodperc) és bajnokavatás a döntő után.
import * as ag from "./agrajz.js?v=5";
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const calm = matchMedia("(prefers-reduced-motion:reduce)").matches;
const box = document.createElement("div"); box.id = "show"; box.hidden = true;
let timers = [], frame = 0, audio = null;
const later = (f, ms) => timers.push(setTimeout(f, ms));

export function mount(parent) { parent.append(box); box.onclick = hide; }
export const busy = () => !box.hidden;
export function hide() {
  timers.forEach(clearTimeout); timers = []; cancelAnimationFrame(frame); frame = 0;
  box.hidden = true; box.className = ""; box.innerHTML = "";
}

/* ---------- Hang: csak bekapcsolva szól, letöltött fájl nélkül ---------- */
export function sound(on) {
  if (!on) { audio?.close(); audio = null; return; }
  audio = new (window.AudioContext || window.webkitAudioContext)(); audio.resume(); tock();
}
function note(f, at, len, vol, type = "sine") {
  if (!audio) return;
  const t = audio.currentTime + at, o = audio.createOscillator(), g = audio.createGain();
  o.type = type; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .01); g.gain.exponentialRampToValueAtTime(.0001, t + len);
  o.connect(g).connect(audio.destination); o.start(t); o.stop(t + len);
}
const tock = (at = 0) => { note(1180, at, .06, .4); note(2350, at, .04, .2); note(410, at, .08, .25); };
const chord = (fs, at, len, vol = .09) => fs.forEach((f) => { note(f, at, len, vol, "triangle"); note(f * 2, at, len * .6, vol / 3); });

/* ---------- Arany konfetti ---------- */
function confetti(canvas, seconds) {
  if (calm) return;
  const x = canvas.getContext("2d"), W = (canvas.width = innerWidth), H = (canvas.height = innerHeight), u = H / 1080, end = performance.now() + seconds * 1000;
  const colors = ["#f3d98b", "#d3a43a", "#f0d27c", "#b98a26", "#f7f3ea", "#d8402f"];
  const make = (burst) => ({ x: burst ? W * (Math.random() < .5 ? -.02 : 1.02) : Math.random() * W, y: burst ? H * (.55 + Math.random() * .3) : -20 - Math.random() * H * .5, burst, w: (8 + Math.random() * 10) * u, h: (14 + Math.random() * 14) * u, r: Math.random() * 7, vr: (Math.random() - .5) * 5, s: Math.random() * 7, vs: 3 + Math.random() * 6, c: colors[(Math.random() * colors.length) | 0], vx: 0, vy: 0 });
  const bits = [...Array.from({ length: 150 }, () => { const b = make(true); b.vx = (b.x < 0 ? 1 : -1) * (300 + Math.random() * 1100) * u; b.vy = -(500 + Math.random() * 900) * u; return b; }), ...Array.from({ length: 110 }, () => { const b = make(false); b.vy = (120 + Math.random() * 140) * u; return b; })];
  let prev = performance.now();
  (function draw(now) {
    const dt = Math.min(.05, (now - prev) / 1000); prev = now; x.clearRect(0, 0, W, H);
    let alive = 0;
    for (const b of bits) {
      if (b.burst) { b.vy += 900 * u * dt; b.vx *= 1 - .9 * dt; if (b.vy > 230 * u) b.vy = 230 * u; }
      b.x += (b.vx + Math.sin(now / 700 + b.s) * 40 * u) * dt; b.y += b.vy * dt; b.r += b.vr * dt; b.s += b.vs * dt;
      if (b.y > H + 30) { if (now > end) continue; Object.assign(b, make(false), { y: -20, vy: (120 + Math.random() * 140) * u }); }
      alive++; x.save(); x.translate(b.x, b.y); x.rotate(b.r); x.scale(1, Math.cos(b.s)); x.fillStyle = b.c; x.fillRect(-b.w / 2, -b.h / 2, b.w, b.h); x.restore();
    }
    if (alive) frame = requestAnimationFrame(draw); else x.clearRect(0, 0, W, H);
  })(prev);
}

/* ---------- Meccsgyőzelem ---------- */
export function matchWin(d, m) {
  hide();
  const a = m.score[0] > m.score[1], win = a ? m.a : m.b, lose = a ? m.b : m.a, [hi, lo] = a ? m.score : [m.score[1], m.score[0]];
  const extra = m.key === "b" ? "Bronzérmes!" : ag.roundName(d, m.key) === "Döntő" ? "Megnyerte a döntőt!" : m.key[0] === "k" ? "Továbbjutott!" : "";
  box.className = "s-match";
  box.innerHTML = `<i class="s-ball"></i><div class="s-sheet"><p>${ag.roundName(d, m.key)}</p><strong>${esc(d.names[win])}</strong><h2>nyert</h2><p class="s-res"><b>${hi} : ${lo}</b><span>${esc(d.names[lose])} ellen</span></p>${extra ? `<p class="s-extra">${extra}</p>` : ""}</div>`;
  box.hidden = false;
  tock(0); tock(.42); chord([349, 440, 523], .5, 1.1); chord([466, 587, 698], .85, 1.8);
  later(() => box.classList.add("bye"), 5600); later(hide, 6200);
}

/* ---------- Bajnokavatás: 3., 2., majd a bajnok ---------- */
export function champion(d, event) {
  const top = ag.podium(d); if (!top) return;
  hide();
  box.className = "s-champ";
  box.innerHTML = `<div class="s-cup"><img src="assets/kupa.jpg?v=1" alt=""></div><div class="s-names"><p class="s-event">${esc(event)}</p>
    <div class="s-first"><p>Bajnok</p><strong>${esc(top[0])}</strong></div><div class="s-row s-second"><i>2.</i><span>${esc(top[1])}</span></div>${top[2] ? `<div class="s-row s-third"><i>3.</i><span>${esc(top[2])}</span></div>` : ""}</div><canvas></canvas>`;
  box.hidden = false;
  const step = (c, ms, f) => later(() => { box.classList.add(c); f?.(); }, calm ? 0 : ms);
  step("on3", 900, () => { tock(); chord([233, 294, 349], .05, 1.6); });
  step("on2", 3200, () => { tock(); chord([262, 330, 392], .05, 1.6); });
  for (let i = 0; i < 9; i++) later(() => tock(), 5200 + 1500 * (1 - .78 ** i) / (1 - .78 ** 9));
  step("on1", 7000, () => { chord([349, 440, 523, 698], 0, 3.2, .12); chord([87, 175], 0, 3, .2); confetti(box.querySelector("canvas"), 25); });
  later(() => box.classList.add("bye"), 60000); later(hide, 60700);
}

// Mi változott a két állapot között? Csak az új eredmény ünnepel, a javítás és a visszavonás nem.
export function react(before, now, event) {
  if (!before || before.names.join("|") !== now.names.join("|") || JSON.stringify(before.g) !== JSON.stringify(now.g)) { hide(); return; }
  const won = !!ag.podium(now), had = !!ag.podium(before);
  if (had && !won) return hide();
  if (won && !had) return champion(now, event);
  const fresh = ag.allMatches(now).filter((m) => m.score && !before.s[m.key]);
  if (fresh.length === 1 && !won) matchWin(now, fresh[0]);
}
