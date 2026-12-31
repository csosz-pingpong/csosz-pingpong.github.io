import * as db from "./store.js?v=17";
import * as ag from "./agrajz.js?v=5";
const root = document.querySelector("#admin");
const $ = (s, r = root) => r.querySelector(s);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const STATUS = { new: "Új", accepted: "Elfogadva", cancelled: "Törölve" };
const T = {
  entries: { tab: "Nevezések" },
  live: { tab: "Élő adás" },
  bracket: { tab: "Ágrajz" },
  events: { tab: "Versenyek", add: "Új verseny", title: "name", fields: [["name", "Verseny neve", "text", 1], ["date", "Időpont", "date", 1], ["start_time", "Kezdés", "time"], ["venue", "Helyszín"], ["city", "Település"], ["deadline", "Nevezési határidő", "date", 1], ["categories", "Versenyszámok, vesszővel elválasztva", "tags", 1], ["capacity", "Legnagyobb létszám (üresen nincs korlát)", "number"], ["fee", "Nevezési díj"], ["format", "Lebonyolítás"], ["description", "Leírás", "area"]] },
  news: { tab: "Hírek", add: "Új hír", title: "title", fields: [["title", "Cím", "text", 1], ["date", "Dátum", "date", 1], ["category", "Témakör"], ["excerpt", "Rövid bevezető", "area"], ["body", "Szöveg (üres sor = új bekezdés)", "area"], ["image", "Kép", "image"]] },
  results: { tab: "Eredmények", add: "Új eredmény", title: "event_name", fields: [["event_name", "Verseny neve", "text", 1], ["date", "Dátum", "date", 1], ["category", "Versenyszám"], ["standings", "Résztvevők helyezés szerint, soronként: Név; Klub (a ranglista név szerint számol, ezért mindig ugyanúgy írjátok)", "places", 1], ["final_score", "Döntő eredménye, pl. 3 : 1"]] },
};
let tab = "entries", filter = "";

function login() {
  root.innerHTML = `<form class="a-login"><img src="assets/cimer.svg?v=2" alt="" width="96"><h1>Belépés</h1><label class="field"><span>E-mail-cím</span><input name="email" type="email" required autocomplete="username"></label><label class="field"><span>Jelszó</span><input name="password" type="password" required autocomplete="current-password"></label><p class="error" role="alert"></p><button class="btn">Belépés</button></form>`;
  $("form").onsubmit = async (e) => {
    e.preventDefault(); const f = e.target; $("button").disabled = true;
    try { await db.signIn(f.email.value, f.password.value); shell(); } catch (x) { $(".error").textContent = x.message; $("button").disabled = false; }
  };
}
function shell() {
  root.innerHTML = `<div class="a-top"><img src="assets/cimer.svg?v=2" alt=""><h1>CSOSZ admin</h1><div><a class="btn quiet small" href="index.html">Weboldal</a>${db.demo ? `<button class="btn quiet small" id="reset">Minták visszaállítása</button>` : `<button class="btn quiet small" id="out">Kilépés</button>`}</div></div>
    ${db.demo ? `<p class="a-note">Próbamód: minden módosítás csak ebben a böngészőben látszik.</p>` : ""}
    <div class="a-tabs" role="tablist">${Object.entries(T).map(([k, t]) => `<button role="tab" data-tab="${k}">${t.tab}</button>`).join("")}</div><section id="body"></section>`;
  root.querySelectorAll("[data-tab]").forEach((b) => (b.onclick = () => { tab = b.dataset.tab; show(); }));
  if ($("#reset")) $("#reset").onclick = () => { if (confirm("Visszaállítod a mintákat? A próbamódban felvitt adataid elvesznek.")) { db.resetDemo(); show(); } };
  if ($("#out")) $("#out").onclick = async () => { await db.signOut(); login(); };
  show();
}
const guard = async (fn) => { try { await fn(); } catch (e) { if (!db.signedIn()) login(); else alert(e.message); } };

const show = () => guard(async () => {
  root.querySelectorAll("[data-tab]").forEach((b) => b.setAttribute("aria-selected", b.dataset.tab === tab));
  const here = tab, body = $("#body");
  if (here === "bracket" || here === "live") return bracketTab(body);
  const rows = await db.list(here, { all: true }), events = here === "entries" ? await db.list("events", { all: true }) : [];
  if (here !== tab) return;
  if (here === "entries") return entries(body, rows, events);
  const t = T[here];
  body.innerHTML = `<div class="a-bar"><h2>${t.tab}</h2><button class="btn small" id="add">${t.add}</button></div>${rows.map((r) => `<div class="a-row"><div><strong>${esc(r[t.title])}</strong><small>${esc(r.date)}${r.category ? ` · ${esc(r.category)}` : ""} · ${r.published ? "Nyilvános" : "Piszkozat"}</small></div><button class="btn quiet small" data-edit="${esc(r.id)}">Szerkesztés</button><button class="btn quiet small" data-del="${esc(r.id)}">Törlés</button></div>`).join("") || `<p class="empty">Még nincs itt semmi.</p>`}`;
  $("#add").onclick = () => guard(() => edit({ date: db.isoDay(), published: true }));
  body.querySelectorAll("[data-edit]").forEach((b) => (b.onclick = () => guard(() => edit(rows.find((r) => r.id === b.dataset.edit)))));
  body.querySelectorAll("[data-del]").forEach((b) => (b.onclick = () => guard(async () => {
    const r = rows.find((x) => x.id === b.dataset.del);
    if (here === "events" && (await db.list("entries", { all: true })).some((e) => e.event_id === r.id)) return alert("Ehhez a versenyhez vannak nevezések, ezért nem törölhető. Szerkesztésnél leveheted a nyilvános oldalról.");
    if (confirm(`Végleg törlöd? ${r[t.title]}`)) { await db.remove(here, r.id); show(); }
  })));
});

function entries(body, all, events) {
  const name = (id) => events.find((e) => e.id === id)?.name || "Törölt verseny";
  const rows = all.filter((e) => !filter || e.event_id === filter);
  body.innerHTML = `<div class="a-bar"><h2>Nevezések (${rows.length})</h2><select aria-label="Verseny"><option value="">Minden verseny</option>${events.map((e) => `<option value="${esc(e.id)}" ${e.id === filter ? "selected" : ""}>${esc(e.name)}</option>`).join("")}</select><button class="btn small" id="csv" ${rows.length ? "" : "disabled"}>Letöltés táblázatként</button></div>
    ${rows.map((e) => `<div class="a-row"><div><strong>${esc(e.name)}</strong><small>${esc(name(e.event_id))} · ${esc(e.categories.join(", "))}</small><small>Szül.: ${esc(e.birth_date)}${e.club ? ` · ${esc(e.club)}` : ""}${e.guardian ? ` · Gondviselő: ${esc(e.guardian)}` : ""}</small><small>${esc(e.email)}${e.phone ? ` · ${esc(e.phone)}` : ""}</small>${e.note ? `<small>${esc(e.note)}</small>` : ""}<small>${e.mailed_at ? "Visszaigazoló levél elküldve" : "Visszaigazoló levél nem ment ki"}${e.reminded_at ? " · Emlékeztető elküldve" : ""}</small></div>
      <select data-st="${esc(e.id)}" aria-label="Állapot">${Object.entries(STATUS).map(([k, v]) => `<option value="${k}" ${k === e.status ? "selected" : ""}>${v}</option>`).join("")}</select><button class="btn quiet small" data-del="${esc(e.id)}">Végleges törlés</button></div>`).join("") || `<p class="empty">Még nem érkezett nevezés.</p>`}`;
  $(".a-bar select").onchange = (e) => { filter = e.target.value; entries(body, all, events); };
  body.querySelectorAll("[data-st]").forEach((s) => (s.onchange = () => guard(async () => { try { await db.put("entries", { id: s.dataset.st, status: s.value }); } finally { show(); } })));
  body.querySelectorAll("[data-del]").forEach((b) => (b.onclick = () => guard(async () => { if (confirm("Végleg törlöd ezt a nevezést?")) { await db.remove("entries", b.dataset.del); show(); } })));
  $("#csv").onclick = () => {
    // A képletnek látszó cellákat szövegként írjuk ki, hogy az Excel ne futtassa le.
    const cell = (v) => { v = String(v ?? ""); if (/^[=+\-@\t\r]/.test(v)) v = "'" + v; return `"${v.replace(/"/g, '""')}"`; };
    const lines = [["Verseny", "Név", "Születési dátum", "Klub", "Versenyszám", "E-mail", "Telefon", "Gondviselő", "Megjegyzés", "Állapot"], ...rows.map((e) => [name(e.event_id), e.name, e.birth_date, e.club, e.categories.join(", "), e.email, e.phone, e.guardian, e.note, STATUS[e.status]])];
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob(["\ufeff" + lines.map((l) => l.map(cell).join(";")).join("\r\n")], { type: "text/csv" })); a.download = `csosz-nevezesek-${db.isoDay()}.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
}

/* ---------- Sorsolás és ágrajz ---------- */
let bracketEvent = "";
async function bracketTab(body) {
  const here = tab;
  const events = await db.list("events", { all: true });
  if (tab !== here) return;
  if (!events.length) { body.innerHTML = `<p class="empty">Előbb vegyél fel egy versenyt.</p>`; return; }
  if (!events.some((e) => e.id === bracketEvent)) bracketEvent = (events.find((e) => e.date >= db.isoDay()) || events.at(-1)).id;
  const id = bracketEvent, row = await db.bracket(id);
  if (tab !== here || id !== bracketEvent) return;
  body.innerHTML = `<div class="a-bar"><h2>${T[here].tab}</h2><select aria-label="Verseny">${events.map((e) => `<option value="${esc(e.id)}" ${e.id === id ? "selected" : ""}>${esc(e.name)}</option>`).join("")}</select></div><div id="bk"></div>`;
  $(".a-bar select").onchange = (e) => { bracketEvent = e.target.value; show(); };
  if (row) return bracketEdit($("#bk"), id, row);
  if (here === "live") {
    $("#bk").innerHTML = `<div class="a-next"><h2>Előbb sorsolni kell</h2><p>A sorsolás után innen indítható az élő adás.</p><div class="actions"><button class="btn" id="todraw">Sorsolás</button><a class="btn quiet" href="kivetito.html?verseny=${encodeURIComponent(id)}${db.demo ? "&demo" : ""}" target="_blank">Visszaszámláló a kivetítőre</a></div></div>`;
    $("#todraw").onclick = () => { tab = "bracket"; show(); };
    return;
  }
  const names = (await db.list("entries", { all: true })).filter((e) => e.event_id === id && e.status === "accepted").reverse().map((e) => ag.shortName(e.name));
  if (tab === here && id === bracketEvent) bracketSetup($("#bk"), id, ag.uniqueNames(names));
}
function bracketSetup(box, id, names, size = 4) {
  box.innerHTML = `<form class="a-draw"><label class="field"><span>Játékosok, soronként egy</span><textarea name="names" rows="10">${esc(names.join("\n"))}</textarea><small>Az elfogadott nevezőkből töltöttük ki, rövidített névvel, mert az ágrajz nyilvános. Aki nem jött el, azt töröld ki.</small></label>
    <div class="a-cols"><label class="field"><span>Egy csoportban</span><select name="size">${[3, 4, 5].map((n) => `<option value="${n}" ${n === size ? "selected" : ""}>legfeljebb ${n} fő</option>`).join("")}</select></label><label class="field"><span>Kiesésbe jut</span><select name="k"></select></label><label class="field"><span>Asztalok</span><input name="tables" type="number" min="1" max="20" value="1"></label><label class="field"><span>Egy meccs</span><select name="win"><option value="1">1 játszma 11-ig</option><option value="2">2 nyert játszma</option><option value="3">3 nyert játszma</option></select></label><label class="field"><span>Egy meccs, perc</span><input name="min" type="number" min="1" max="60" value="6"></label></div>
    <p class="a-est" role="status"></p><p class="error" role="alert"></p><div class="actions"><button class="btn">Sorsolás</button></div></form>`;
  const f = $("form", box), el = f.elements, list = () => el.names.value.split("\n").map((s) => s.trim()).filter(Boolean);
  const calc = (reset) => {
    const n = list().length, s = +el.size.value, ok = n >= 3;
    if (reset) { const keep = ag.defaultKo(n, s); el.k.innerHTML = ag.koSizes(n).map((k) => `<option value="${k}" ${k === keep ? "selected" : ""}>${k} játékos</option>`).join(""); }
    $("button", f).disabled = !ok;
    if (!ok) { $(".a-est", f).textContent = `${n} játékos. A sorsoláshoz legalább 3 kell.`; return; }
    const m = ag.matchCount(n, s, +el.k.value), t = Math.ceil((m * (+el.min.value || 10)) / (+el.tables.value || 1) / 5) * 5;
    $(".a-est", f).textContent = `${n} játékos, ${ag.groupCount(n, s)} csoport, ${m} meccs. Várható idő: kb. ${Math.floor(t / 60)} óra ${t % 60} perc.`;
  };
  el.names.oninput = el.size.onchange = () => calc(true); el.win.onchange = () => { el.min.value = { 1: 6, 2: 12, 3: 20 }[el.win.value]; calc(false); }; el.k.onchange = el.tables.oninput = el.min.oninput = () => calc(false); calc(true);
  f.onsubmit = (e) => { e.preventDefault(); guard(async () => { await db.putBracket(id, { ...ag.draw(ag.uniqueNames(list()), +el.size.value, +el.k.value), tables: +el.tables.value || 1, win: +el.win.value }, false, true); show(); }); };
}
let bracketPoll, pauseTimer;
function bracketEdit(box, id, row) {
  clearInterval(bracketPoll);
  const onAir = tab === "live", tv = `kivetito.html?verseny=${encodeURIComponent(id)}${db.demo ? "&demo" : ""}`;
  const d = row.data, live = row.live || {}, y = scrollY, started = Object.keys(d.s).length + Object.keys(live).length > 0, { now } = ag.nowPlaying(d, live), top = ag.podium(d);
  const name = (p) => (p === null ? "…" : esc(d.names[p]));
  const inputs = (m, off) => `<span>${name(m.a)}</span><input data-side="0" type="number" inputmode="numeric" min="0" max="99" value="${m.score?.[0] ?? ""}" aria-label="${name(m.a)} eredménye" ${off ? "disabled" : ""}><i>:</i><input data-side="1" type="number" inputmode="numeric" min="0" max="99" value="${m.score?.[1] ?? ""}" aria-label="${name(m.b)} eredménye" ${off ? "disabled" : ""}><span>${name(m.b)}</span>`;
  const rows = (ms, lock) => ms.map((m) => `<div class="a-score" data-key="${m.key}">${inputs(m, lock || m.a === null || m.b === null)}</div>`).join("");
  const ko = ag.koMatches(d), titles = [...new Set(ko.map((m) => ag.roundName(d, m.key)))];
  const air = `<div class="a-air ${row.published ? "on" : ""}"><h2>${row.published ? "Élő adás megy" : "Az adás áll"}</h2><p>${row.published ? "Minden pont pár másodpercen belül látszik a kivetítőn és az oldalon." : "Indításkor megnyílik a kivetítő nézet, és az oldalon is követhető lesz a verseny."}</p>
    <div class="actions">${row.published ? `<a class="btn" href="${esc(tv)}" target="_blank">Kivetítő megnyitása</a><button class="btn quiet" id="stop">Adás leállítása</button></div><div class="actions" id="brk">` : `<button class="btn" id="start">Élő adás indítása</button>`}</div></div>`;
  box.innerHTML = (onAir ? air : "") + `<div class="actions" ${onAir ? "hidden" : ""}><button class="btn small" id="pub">${row.published ? "Elrejtés az oldalról" : "Közzététel az oldalon"}</button>${row.published ? `<a class="btn quiet small" href="index.html${location.search}#/agrajz/${esc(id)}" target="_blank">Megnézem az oldalon</a><a class="btn quiet small" href="kivetito.html?verseny=${esc(id)}${db.demo ? "&demo" : ""}" target="_blank">Kivetítő</a>` : ""}${started ? "" : `<button class="btn quiet small" id="again">Újrasorsolás</button>`}<button class="btn quiet small" id="drop">Sorsolás törlése</button></div>
    <p class="a-note" ${onAir ? "hidden" : ""}>${row.published ? "Nyilvános: az állás és az eredmények pár másodpercen belül megjelennek." : "Még csak ti látjátok."}</p>
    ${top ? `<div class="a-next"><p>Vége a versenynek</p><h2>${esc(top[0])} nyert</h2><p>${top.slice(1, 3).map((n, i) => `${i + 2}. ${esc(n)}`).join(", ")}</p><button class="btn" id="toresults">Átvitel az eredményekhez</button><p class="a-note">Felkerül az Eredmények közé, és mindenki megkapja a pontját a ranglistán.</p></div>`
    : now.length ? now.map((m) => `<div class="a-next" data-live="${m.key}"></div>`).join("")
    : !d.ko ? `<div class="a-next"><p>Minden csoportmeccs megvan.</p><button class="btn" id="ko">Kiesés indítása</button></div>` : ""}
    <p class="error" id="net" role="status"></p>
    <div class="a-list" ${onAir ? "hidden" : ""}><p class="a-note">Eredményt itt is beírhatsz vagy javíthatsz. ${ag.scoreHelp(d)}</p>${ko.length ? `${titles.map((t) => `<h3>${t}</h3>${rows(ko.filter((m) => ag.roundName(d, m.key) === t))}`).join("")}<p class="a-note">A csoporteredmények a kiesés alatt zárolva vannak.</p><button class="btn quiet small" id="back">Kiesés törlése, vissza a csoportokhoz</button>` : ""}
    ${d.g.map((_, g) => `<h3>${String.fromCharCode(65 + g)} csoport</h3>${rows(ag.groupMatches(d, g), !!d.ko)}`).join("")}</div>`;
  scrollTo(0, y);

  // Mentés előtt mindig a legfrissebb állapotot kérjük le, mert ketten is dolgozhattok egyszerre.
  const save = (fn, { published, done, fresh } = {}) => guard(async () => {
    try {
      if (done) { dirty.delete(done); await sending; }
      const latest = await db.bracket(id);
      if (!latest) return show();
      const copy = structuredClone(latest.data); fn(copy);
      await db.putBracket(id, copy, published ?? latest.published, fresh);
      if (done) await db.liveScore(id, done, null);
    } finally { if (db.signedIn()) { const r = await db.bracket(id).catch(() => null); if (r) bracketEdit(box, id, r); } }
  });

  // Élő számláló: a koppintás azonnal látszik, a küldés a háttérben megy, hiba esetén újrapróbálja.
  const dirty = new Map(); let sending = null;
  const flush = () => {
    if (sending || !dirty.size) return;
    sending = (async () => {
      try {
        while (dirty.size) {
          const [key, st] = dirty.entries().next().value, sent = JSON.stringify(st);
          await db.liveScore(id, key, JSON.parse(sent));
          if (JSON.stringify(dirty.get(key)) === sent) dirty.delete(key);
        }
        if ($("#net")) $("#net").textContent = "";
      } catch (e) {
        if (!db.signedIn()) return login();
        if ($("#net")) $("#net").textContent = "Nincs kapcsolat. Számolhatsz tovább, magától elküldjük.";
        setTimeout(flush, 3000);
      } finally { sending = null; }
    })();
  };
  const counter = (el, m) => {
    const st = live[m.key] || { g: [0, 0], p: [0, 0], f: 0 }, n = ag.wins(d);
    const paint = () => {
      const over = ag.gameWon(st.p), w = st.p[0] > st.p[1] ? 0 : 1, sets = st.g.map((x, i) => x + (over && i === w)), end = over && sets[w] >= n, serve = ag.server(st);
      el.innerHTML = `<p>${live[m.key] ? "Most játszik" : "Következő meccs"} · ${ag.roundName(d, m.key)}</p>
        <div class="count">${[m.a, m.b].map((p, i) => `<div><button type="button" class="tap ${over && i === w ? "won" : ""}" data-up="${i}" ${over ? "disabled" : ""} aria-label="Pont: ${name(p)}, most ${st.p[i]}"><span>${name(p)}</span><b>${st.p[i]}</b><small>${n > 1 ? `Játszmák: ${st.g[i]}` : ""}${serve === i && !over ? `${n > 1 ? " · " : ""}szervál` : ""}&nbsp;</small></button><button type="button" class="btn quiet small" data-down="${i}" ${st.p[i] ? "" : "disabled"} aria-label="Egy pont vissza: ${name(p)}">−1</button></div>`).join("")}</div>
        <div class="actions">${end ? `<button type="button" class="btn" data-end>${name(w ? m.b : m.a)} nyert, mentés</button>` : over ? `<button type="button" class="btn" data-game>Jöhet a következő játszma</button>` : `<button type="button" class="btn quiet small" data-serve>Szerva csere</button>`}</div>`;
      const push = () => { live[m.key] = st; dirty.set(m.key, st); paint(); flush(); };
      el.querySelectorAll("[data-up]").forEach((b) => (b.onclick = () => { st.p[b.dataset.up]++; push(); }));
      el.querySelectorAll("[data-down]").forEach((b) => (b.onclick = () => { st.p[b.dataset.down]--; push(); }));
      const on = (q, fn) => { const b = el.querySelector(q); if (b) b.onclick = () => fn(b); };
      on("[data-serve]", () => { st.f = 1 - st.f; push(); });
      on("[data-game]", () => { st.g = sets; st.p = [0, 0]; st.f = 1 - st.f; push(); });
      on("[data-end]", (b) => { b.disabled = true; save((c) => ag.setScore(c, m.key, n === 1 ? [...st.p] : sets), { done: m.key }); });
    };
    paint();
  };
  box.querySelectorAll("[data-live]").forEach((el) => counter(el, now.find((m) => m.key === el.dataset.live)));

  // Ha a másik telefonon változott valami, itt is megjelenik.
  bracketPoll = setInterval(async () => {
    if (!box.isConnected) return clearInterval(bracketPoll);
    if (document.hidden || dirty.size || sending) return;
    const mine = JSON.stringify(live), r = await db.bracket(id).catch(() => null);
    if (!r || !box.isConnected || dirty.size || sending || mine !== JSON.stringify(live) || box.contains(document.activeElement) && document.activeElement.matches("input")) return;
    if (JSON.stringify([r.data, r.live, r.published]) !== JSON.stringify([d, live, row.published])) bracketEdit(box, id, r);
  }, 6000);

  // Az ablakot rögtön a kattintáskor nyitjuk, különben a böngésző letiltaná; a nézet magától elindul.
  if ($("#start")) $("#start").onclick = () => { window.open(tv, "_blank"); save(() => {}, { published: true }); };
  if ($("#stop")) $("#stop").onclick = () => { if (confirm("Leállítod az adást? A csoportok és az ágrajz is lekerül az oldalról, az eredmények megmaradnak.")) save(() => {}, { published: false }); };
  // Szünet: a végét a sorsolás mellé mentjük, így bármelyik eszközről indítható, és a kivetítő mutatja.
  const pause = () => {
    const el = $("#brk"); if (!el || !box.contains(el)) return clearInterval(pauseTimer);
    const on = d.br > Date.now(); if (el.dataset.on === String(on)) return;
    el.dataset.on = on;
    el.innerHTML = on ? `<span>Szünet ${new Date(d.br).toLocaleTimeString("hu-HU", { hour: "2-digit", minute: "2-digit" })}-ig</span><button class="btn quiet small" data-min="0">Szünet vége</button>` : `<span>Szünet a kivetítőn:</span>${[5, 10, 15, 30].map((n) => `<button class="btn quiet small" data-min="${n}">${n} perc</button>`).join("")}`;
    el.querySelectorAll("[data-min]").forEach((b) => (b.onclick = () => { const n = +b.dataset.min; save((c) => { if (n) c.br = Date.now() + n * 60000; else delete c.br; }); }));
  };
  clearInterval(pauseTimer); pause(); pauseTimer = setInterval(pause, 1000);
  $("#pub").onclick = () => save(() => {}, { published: !row.published });
  $("#drop").onclick = () => { if (confirm("Törlöd a sorsolást és minden beírt eredményt?")) guard(async () => { await db.removeBracket(id); show(); }); };
  if ($("#again")) $("#again").onclick = () => save((c) => Object.assign(c, ag.draw(c.names, c.size, c.k)), { fresh: true });
  if ($("#toresults")) $("#toresults").onclick = () => guard(async () => {
    const ev = (await db.list("events", { all: true })).find((e) => e.id === id), end = ag.finalOrder(d);
    const old = (await db.list("results", { all: true })).find((r) => r.event_name === ev.name && r.date === ev.date);
    if (!confirm(`${old ? "Ennek a versenynek már van eredménye, ezt felülírjuk." : "Nyilvánosan megjelenik az oldalon."} Folytatod?`)) return;
    await db.put("results", { ...(old ? { id: old.id } : {}), event_name: ev.name, date: ev.date, category: (ev.categories || []).length === 1 ? ev.categories[0] : "", final_score: end.final, standings: end.names.map((name) => ({ name, club: "" })), published: true });
    tab = "results"; show();
  });
  if ($("#ko")) $("#ko").onclick = () => save((c) => { if (!c.ko) ag.startKo(c); });
  if ($("#back")) $("#back").onclick = () => { if (confirm("A kieséses meccsek eredményei elvesznek. Folytatod?")) save((c) => { c.ko = null; for (const k of Object.keys(c.s)) if (k[0] !== "g") delete c.s[k]; }); };
  box.querySelectorAll(".a-list .a-score").forEach((r) => (r.onchange = () => {
    const i = [...r.querySelectorAll("[data-side]")], v = i.map((x) => x.value.trim());
    i.forEach((x) => x.setCustomValidity(""));
    if (ag.validScore(d, v)) save((c) => ag.setScore(c, r.dataset.key, v.map(Number)), { done: r.dataset.key });
    else if (!v[0] && !v[1]) save((c) => ag.setScore(c, r.dataset.key, null));
    else if (v[0] && v[1]) { i[1].setCustomValidity(ag.scoreHelp(d)); i[1].reportValidity(); }
  }));
}

async function edit(row) {
  const t = T[tab], table = tab, info = table === "events" ? await db.eventInfo(row.id) : null; let image = row.image || "";
  const val = (k, type) => type === "tags" ? (row[k] || []).join(", ") : type === "places" ? (row[k] || []).map((p) => [p.name, p.club].filter(Boolean).join("; ")).join("\n") : row[k] ?? "";
  $("#body").innerHTML = `<form class="a-form"><h2>${row.id ? "Szerkesztés" : t.add}</h2>${t.fields.map(([k, l, type = "text", req]) => `<label class="field"><span>${l}</span>${type === "area" || type === "places" ? `<textarea name="${k}" rows="${k === "excerpt" ? 3 : 7}" ${req ? "required" : ""}>${esc(val(k, type))}</textarea>` : type === "image" ? `<input type="file" name="${k}" accept="image/*">${image ? `<img src="${esc(image)}" alt="">` : ""}` : `<input name="${k}" type="${type === "tags" ? "text" : type}" ${type === "number" ? 'min="1"' : ""} value="${esc(val(k, type))}" ${req ? "required" : ""}>`}</label>`).join("")}
    ${info ? `<h3>Csak a nevezőknek, automatikus levélben</h3><p class="a-note">Nevezéskor rögtön megkapják, és 2 nappal a verseny előtt emlékeztetőként újra.</p><label class="field"><span>Pontos cím</span><input name="info_address" maxlength="200" value="${esc(info.address)}"></label><label class="field"><span>Tudnivalók, soronként egy</span><textarea name="info_text" rows="6">${esc(info.info)}</textarea></label>` : ""}
    ${image ? `<label class="check"><input type="checkbox" name="noimage"><span>Kép eltávolítása</span></label>` : ""}
    <label class="check"><input type="checkbox" name="published" ${row.published ? "checked" : ""}><span>Megjelenik a nyilvános oldalon</span></label><p class="error" role="alert"></p><div class="actions"><button class="btn">Mentés</button><button type="button" class="btn quiet" id="cancel">Mégse</button></div></form>`;
  scrollTo(0, 0); $("#cancel").onclick = show;
  $("form").onsubmit = async (e) => {
    e.preventDefault(); const f = e.target.elements, b = $("form .btn"); b.disabled = true;
    try {
      const out = { published: f.published.checked }; if (row.id) out.id = row.id;
      for (const [k, , type] of t.fields) {
        const v = type === "image" ? "" : f[k].value.trim();
        if (type === "tags") out[k] = [...new Set(v.split(",").map((s) => s.trim()).filter(Boolean))];
        else if (type === "places") out[k] = v.split("\n").filter((l) => l.trim()).map((l) => { const [name, ...c] = l.split(";"); return { name: name.trim(), club: c.join(";").trim() }; });
        else if (type === "number") out[k] = v ? Number(v) : null;
        else if (type === "image") out[k] = f[k].files[0] ? await db.uploadImage(f[k].files[0]) : f.noimage?.checked ? "" : image;
        else out[k] = v;
      }
      if (table === "events" && out.deadline > out.date) throw new Error("A nevezési határidő nem lehet a verseny napja után.");
      const id = await db.put(table, out);
      if (info) await db.putEventInfo(row.id || id, { address: f.info_address.value.trim(), info: f.info_text.value.trim() });
      show();
    } catch (x) { if (!db.signedIn()) return login(); $(".error").textContent = x.message; b.disabled = false; }
  };
}
db.signedIn() ? shell() : login();
