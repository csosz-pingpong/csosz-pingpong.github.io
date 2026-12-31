// Kivetítő nézet tévére vagy laptopra: ki játszik, ki jön, és hogy áll a verseny. Magától frissül.
import * as db from "./store.js?v=17";
import * as ag from "./agrajz.js?v=5";
import * as show from "./gyozelem.js?v=1";
const root = document.querySelector("#tv"), $ = (s) => root.querySelector(s);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const id = new URLSearchParams(location.search).get("verseny") || "";
let last = "", d = null, live = {}, page = 0, shown = "", drawn = "", title = "CSOSZ", ev = null, mode = "";

root.innerHTML = `<header><img src="assets/cimer.svg?v=2" alt=""><h1>CSOSZ</h1><p id="off" role="status"></p><button class="btn quiet small" id="again" hidden>Bajnokavatás</button><button class="btn quiet small" id="snd" aria-pressed="false">Hang be</button><button class="btn quiet small" id="full">Teljes képernyő</button><time></time></header>
  <main><section id="left"></section><section id="right"><div id="fit"></div></section></main>`;
show.mount(root);
const name = (p) => esc(d.names[p]);
const score = (m, l) => `<div class="score">${[m.a, m.b].map((p, i) => `<div><span>${name(p)}</span><em class="serve ${ag.server(l) === i ? "" : "off"}"></em>${ag.wins(d) > 1 ? `<small>${l.g[i]}</small>` : ""}<b>${l.p[i]}</b></div>`).join("")}</div>`;
const versus = (m) => `<strong><span>${name(m.a)}</span><i>–</i><span>${name(m.b)}</span></strong>`;

/* ---------- Visszaszámláló a kezdésig, és szünet ---------- */
const startAt = () => (ev && /^\d{1,2}:\d{2}$/.test(ev.start_time) ? new Date(`${ev.date}T${ev.start_time.padStart(5, "0")}:00`).getTime() : 0);
// "break": az adminban szünetet indítottak; "count": a kezdés előtt vagyunk, és még nem kezdődött el egy meccs sem.
const modeNow = () => (d?.br > Date.now() ? "break" : startAt() > Date.now() && !(d && (Object.keys(d.s).length || Object.keys(live).length)) ? "count" : "");
const two = (n) => String(n).padStart(2, "0");
function remaining() {
  const t = Math.max(0, Math.ceil(((mode === "break" ? d.br : startAt()) - Date.now()) / 1000)), h = Math.floor(t / 3600), m = Math.floor(t / 60) % 60;
  return h >= 24 ? [`${Math.floor(h / 24)} nap`, `${h % 24} óra ${m} perc`] : h ? [`${h}:${two(m)}:${two(t % 60)}`, ""] : [`${two(m)}:${two(t % 60)}`, ""];
}
const countBox = (label, note) => `<div class="t-now t-cd"><div><p>${label}</p><strong id="cd"></strong><p id="cd2"></p>${note ? `<p class="t-note">${note}</p>` : ""}</div></div>`;
function digits() {
  const el = $("#cd"); if (!el || !mode) return;
  const [a, b] = remaining(); el.textContent = a; el.className = a.length > 5 ? "long" : ""; $("#cd2").textContent = b;
}
function slides() {
  const n = ag.wins(d), { now, later } = ag.podium(d) ? { now: [], later: [] } : ag.nowPlaying(d, live), next = [...now, ...later].slice(0, 5);
  const prize = (ev?.description || "").split("\n").map((l) => l.trim()).find((l) => /^díj(azás|ak)\s*:/i.test(l));
  const list = (h, items) => `<h2>${h}</h2><ul>${items.map((x) => `<li>${x}</li>`).join("")}</ul>`;
  return [
    next.length && list("Szünet után jön", next.map((m) => `<small>${ag.roundName(d, m.key)}</small>${name(m.a)} – ${name(m.b)}`)),
    list("Így játszunk", [n > 1 ? `${n} nyert játszmáig megy egy meccs` : "Egy meccs egy játszma", "Egy játszma 11 pontig tart, 2 pont különbséggel", "Két szervánként csere, 10:10 után minden pontnál", d.ko ? "Aki a kiesésben kikap, kiesik" : "A csoportból a legjobbak jutnak tovább"]),
    prize && `<h2>Díjazás</h2><p>${esc(prize.replace(/^[^:]+:\s*/, "").replace(/^./, (c) => c.toUpperCase()))}</p>`,
  ].filter(Boolean);
}
function paint() {
  $("main").className = d ? "" : "wide";
  if (d) { left(); right(); }
  else $("#left").innerHTML = mode === "count" ? countBox("Kezdésig", `${new Date(startAt()).toLocaleDateString("hu-HU", { year: "numeric", month: "long", day: "numeric", weekday: "long" })}, ${esc(ev.start_time)}<br>${[ev.venue, ev.city].filter(Boolean).map(esc).join(", ")}`) + foot("Itt lesz élőben az állás") : `<div class="t-now"><div><p>Hamarosan kezdünk</p><strong>A sorsolás még nem nyilvános</strong></div></div>`;
  digits();
}
function tick() { const m = modeNow(); if (m !== mode) { mode = m; page = 0; if (last) paint(); } digits(); }
const foot = (text) => `<div class="t-foot"><img src="assets/qr.svg?v=2" alt=""><p><b>Kövesd a telefonodon</b>${text}</p></div>`;

function left() {
  const top = ag.podium(d), { now, later } = ag.nowPlaying(d, live);
  const done = ag.allMatches(d).filter((m) => m.score).length;
  const total = ag.groupMatches(d).length + (d.k >= 4 ? d.k : d.k - 1);
  const first = now[0];
  $("#left").innerHTML = (mode === "break" ? countBox("Szünet még", `Folytatás: ${new Date(d.br).toLocaleTimeString("hu-HU", { hour: "2-digit", minute: "2-digit" })}`)
    : mode === "count" ? countBox("Kezdésig", first ? `Az első meccs: ${name(first.a)} – ${name(first.b)}` : "")
    : top ? `<div class="t-win"><p>Győztes</p><strong>${esc(top[0])}</strong><ol>${top.slice(1, 3).map((n, i) => `<li>${i + 2}. ${esc(n)}</li>`).join("")}</ol></div>`
    : now.length ? `<div class="t-now ${now.length > 1 ? "many" : ""}">${now.map((m, i) => `<div><p>${now.length > 1 ? `${i + 1}. meccs` : live[m.key] ? "Most játszik" : "Következő meccs"} · ${ag.roundName(d, m.key)}</p>${live[m.key] ? score(m, live[m.key]) : versus(m)}</div>`).join("")}</div>
      ${later.length ? `<div class="t-next"><h2>Utánuk jön</h2><ol>${later.slice(0, now.length > 1 ? 2 : 3).map((m) => `<li>${name(m.a)} – ${name(m.b)}</li>`).join("")}</ol></div>` : ""}`
    : `<div class="t-now"><div><p>Vége a csoportkörnek</p><strong>Jön a kiesés!</strong></div></div>`)
    + foot(`${done} meccs kész a ${total} meccsből`);
}
// Legfeljebb négy csoport fér ki egyszerre, a többi felváltva jön.
function right() {
  if (mode === "break") {
    const all = slides(), el = $("#fit"); page %= all.length;
    el.className = "is-slide"; el.innerHTML = `<div class="t-slide">${all[page]}</div>`;
    return fit();
  }
  const box = $("#fit"), pages = d.ko ? 1 : Math.ceil(d.g.length / 4);
  page %= pages;
  box.className = d.ko ? "is-ko" : "is-groups";
  box.innerHTML = d.ko ? ag.koHtml(d) : ag.groupsHtml(d, d.g.map((_, g) => g).filter((g) => Math.floor(g / 4) === page));
  fit();
}
function fit() {
  const box = $("#fit"), room = $("#right"); if (!box.firstChild) return;
  let size = innerHeight * 0.03;
  for (; size > 8; size *= 0.94) {
    box.style.fontSize = `${size}px`;
    if (box.scrollHeight <= room.clientHeight && box.scrollWidth <= room.clientWidth && [...box.querySelectorAll(".ko-scroll,.groups section")].every((x) => x.scrollWidth <= x.clientWidth + 1)) break;
  }
}

async function load() {
  try {
    const row = await db.bracket(id), key = JSON.stringify(row);
    $("#off").textContent = "";
    if (key === last) return;
    last = key;
    if (!row?.published) { d = null; live = {}; drawn = ""; show.hide(); $("#again").hidden = true; $("#fit").innerHTML = ""; mode = modeNow(); return paint(); }
    const before = d; d = row.data; live = row.live || {}; $("main").className = ""; mode = modeNow(); left(); digits();
    $("#again").hidden = !ag.podium(d); show.react(before, d, title);
    const data = JSON.stringify(d) + mode; if (data !== drawn) { drawn = data; right(); }
    const now = ag.nowPlaying(d, live).now.map((m) => m.key).join(), fresh = shown && shown !== now; shown = now;
    if (fresh) { $("#left").classList.remove("new"); void $("#left").offsetWidth; $("#left").classList.add("new"); }
  } catch { $("#off").textContent = "Nincs internet, a legutóbbi állás látszik"; }
}
const clock = () => { $("time").textContent = new Date().toLocaleTimeString("hu-HU", { hour: "2-digit", minute: "2-digit" }); };
// Ne aludjon el a képernyő, amíg ez az oldal látszik.
const awake = async () => { try { await navigator.wakeLock?.request("screen"); } catch {} };
$("#full").onclick = () => { root.requestFullscreen?.().catch(() => {}); awake(); };
$("#again").onclick = () => show.champion(d, title);
$("#snd").onclick = (e) => { const on = e.target.getAttribute("aria-pressed") !== "true"; e.target.setAttribute("aria-pressed", on); e.target.textContent = on ? "Hang ki" : "Hang be"; show.sound(on); };
document.addEventListener("visibilitychange", () => { if (!document.hidden) { awake(); load(); } });
document.addEventListener("fullscreenchange", () => { $("#full").hidden = !!document.fullscreenElement; });
addEventListener("resize", fit);
clock(); setInterval(clock, 5000); awake(); load(); setInterval(load, 2000);
setInterval(() => { if (d && (mode === "break" || (!d.ko && d.g.length > 4))) { page++; right(); } }, 12000);
document.fonts?.ready.then(fit);
// A verseny neve, kezdése és díjazása; net nélkül újra megpróbálja.
const event = () => db.list("events").then((l) => { ev = l.find((x) => x.id === id) || null; if (ev) { $("h1").textContent = title = ev.name; tick(); } }).catch(() => setTimeout(event, 5000));
event(); setInterval(tick, 1000);
