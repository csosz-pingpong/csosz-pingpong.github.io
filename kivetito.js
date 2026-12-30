// Kivetítő nézet tévére vagy laptopra: ki játszik, ki jön, és hogy áll a verseny. Magától frissül.
import * as db from "./store.js?v=17";
import * as ag from "./agrajz.js?v=5";
import * as show from "./gyozelem.js?v=1";
const root = document.querySelector("#tv"), $ = (s) => root.querySelector(s);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const id = new URLSearchParams(location.search).get("verseny") || "";
let last = "", d = null, live = {}, page = 0, shown = "", drawn = "", title = "CSOSZ";

root.innerHTML = `<header><img src="assets/cimer.svg?v=2" alt=""><h1>CSOSZ</h1><p id="off" role="status"></p><button class="btn quiet small" id="again" hidden>Bajnokavatás</button><button class="btn quiet small" id="snd" aria-pressed="false">Hang be</button><button class="btn quiet small" id="full">Teljes képernyő</button><time></time></header>
  <main><section id="left"></section><section id="right"><div id="fit"></div></section></main>`;
show.mount(root);
const name = (p) => esc(d.names[p]);
const score = (m, l) => `<div class="score">${[m.a, m.b].map((p, i) => `<div><span>${name(p)}</span><em class="serve ${ag.server(l) === i ? "" : "off"}"></em>${ag.wins(d) > 1 ? `<small>${l.g[i]}</small>` : ""}<b>${l.p[i]}</b></div>`).join("")}</div>`;
const versus = (m) => `<strong><span>${name(m.a)}</span><i>–</i><span>${name(m.b)}</span></strong>`;

function left() {
  const top = ag.podium(d), { now, later } = ag.nowPlaying(d, live);
  const done = ag.allMatches(d).filter((m) => m.score).length;
  const total = ag.groupMatches(d).length + (d.k >= 4 ? d.k : d.k - 1);
  $("#left").innerHTML = (top ? `<div class="t-win"><p>Győztes</p><strong>${esc(top[0])}</strong><ol>${top.slice(1, 3).map((n, i) => `<li>${i + 2}. ${esc(n)}</li>`).join("")}</ol></div>`
    : now.length ? `<div class="t-now ${now.length > 1 ? "many" : ""}">${now.map((m, i) => `<div><p>${now.length > 1 ? `${i + 1}. meccs` : live[m.key] ? "Most játszik" : "Következő meccs"} · ${ag.roundName(d, m.key)}</p>${live[m.key] ? score(m, live[m.key]) : versus(m)}</div>`).join("")}</div>
      ${later.length ? `<div class="t-next"><h2>Utánuk jön</h2><ol>${later.slice(0, now.length > 1 ? 2 : 3).map((m) => `<li>${name(m.a)} – ${name(m.b)}</li>`).join("")}</ol></div>` : ""}`
    : `<div class="t-now"><div><p>Vége a csoportkörnek</p><strong>Jön a kiesés!</strong></div></div>`)
    + `<div class="t-foot"><img src="assets/qr.svg?v=2" alt=""><p><b>Kövesd a telefonodon</b>${done} meccs kész a ${total} meccsből</p></div>`;
}
// Legfeljebb négy csoport fér ki egyszerre, a többi felváltva jön.
function right() {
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
const message = (a, b) => { d = null; show.hide(); $("#again").hidden = true; $("#left").innerHTML = `<div class="t-now"><div><p>${a}</p><strong>${b}</strong></div></div>`; $("#fit").innerHTML = ""; };

async function load() {
  try {
    const row = await db.bracket(id), key = JSON.stringify(row);
    $("#off").textContent = "";
    if (key === last) return;
    last = key;
    if (!row?.published) return message("Hamarosan kezdünk", "A sorsolás még nem nyilvános");
    const before = d; d = row.data; live = row.live || {}; left();
    $("#again").hidden = !ag.podium(d); show.react(before, d, title);
    const data = JSON.stringify(d); if (data !== drawn) { drawn = data; right(); }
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
setInterval(() => { if (d && !d.ko && d.g.length > 4) { page++; right(); } }, 12000);
document.fonts?.ready.then(fit);
db.list("events").then((l) => { const e = l.find((x) => x.id === id); if (e) $("h1").textContent = title = e.name; }).catch(() => {});
