import { config } from "./config.js?v=7";
import * as db from "./store.js?v=17";
import { startRally } from "./hero.js?v=4";
import { POINTS, TAKING_PART, ranking, years } from "./ranglista.js?v=1";
import { liveHtml } from "./agrajz.js?v=4";

const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const day = (iso) => new Date(iso + "T12:00:00");
const fmt = (iso, o = { year: "numeric", month: "long", day: "numeric" }) => day(iso).toLocaleDateString("hu-HU", o);
const paras = (t) => esc(t).split(/\n\s*\n/).map((p) => `<p>${p.replace(/\n/g, "<br>")}</p>`).join("");
const link = (u) => (/^https:\/\//.test(u) ? esc(u) : "");
const pic = (u) => (/^(https:\/\/|data:image\/)/.test(u || "") ? `<img src="${esc(u)}" alt="" loading="lazy">` : "");
const today = db.isoDay();
const NAV = [["hirek", "Hírek"], ["versenyek", "Versenyek"], ["eredmenyek", "Eredmények"], ["ranglista", "Ranglista"], ["szovetseg", "A szövetség"]];

let data, stop = () => {};

function state(ev) {
  const n = data.counts[ev.id] || 0, left = ev.capacity ? Math.max(0, ev.capacity - n) : null;
  if (ev.date < today) return { open: false, text: "Lezajlott" };
  if (ev.deadline < today) return { open: false, text: "A nevezés lezárult" };
  if (left === 0) return { open: false, text: "Betelt" };
  return { open: true, text: left === null ? "Nevezés nyitva" : `${left} szabad hely` };
}
const place = (e) => [e.venue, e.city].filter(Boolean).join(", ");
const upcoming = () => data.events.filter((e) => e.date >= today);

const eventRow = (e) => {
  const s = state(e);
  return `<li><a class="event" href="#/versenyek/${esc(e.id)}">
    <time datetime="${esc(e.date)}"><b>${day(e.date).getDate()}</b><span>${fmt(e.date, { month: "long" })}<br>${fmt(e.date, { weekday: "long" })}</span></time>
    <span class="event-name"><strong>${esc(e.name)}</strong><span>${esc(place(e))}</span></span>
    <span class="event-state ${s.open ? "is-open" : ""}">${s.text}${s.open ? `<small>Határidő: ${fmt(e.deadline, { month: "long", day: "numeric" })}</small>` : ""}</span>
    <span class="arrow" aria-hidden="true"></span></a></li>`;
};
const newsCard = (n, lead) => `<a class="news ${lead ? "lead" : ""} ${n.image ? "has-pic" : ""}" href="#/hirek/${esc(n.id)}">
  ${n.image ? `<span class="news-pic">${pic(n.image)}</span>` : ""}
  <span class="news-text"><span class="meta">${fmt(n.date)}${n.category ? ` · ${esc(n.category)}` : ""}</span><strong>${esc(n.title)}</strong><span>${esc(n.excerpt)}</span></span></a>`;
const resultBlock = (r) => `<article class="result"><header><h3>${esc(r.event_name)}</h3><p>${r.category ? `${esc(r.category)} · ` : ""}${fmt(r.date)}</p></header>
  <ol>${(r.standings || []).slice(0, 4).map((p) => `<li><strong>${esc(p.name)}</strong><span>${esc(p.club)}</span></li>`).join("")}</ol>
  ${(r.standings || []).length > 4 ? `<p class="others">További résztvevők: ${r.standings.slice(4).map((p) => esc(p.name)).join(", ")}</p>` : ""}
  ${r.final_score ? `<p class="final"><span>Döntő</span><b>${esc(r.final_score)}</b></p>` : ""}</article>`;
const empty = (t) => `<p class="empty">${t}</p>`;
const more = (href, t) => `<a class="more" href="${href}">${t}</a>`;
const page = (title, body, intro = "") => `<section class="wrap page"><h1>${title}</h1>${intro ? `<p class="intro">${intro}</p>` : ""}${body}</section>`;

// Környéktérképek település szerint. A kör csak a környéket mutatja, a pontos címet nem.
const maps = { "Ménfőcsanak": "assets/terkep-menfocsanak.svg?v=1" };
const mapBlock = (e) => maps[e.city] ? `<figure class="map"><h2>Hol lesz?</h2><img src="${maps[e.city]}" alt="Térkép: ${esc(e.city)} és környéke, körrel jelölve a verseny környéke" width="1200" height="760">
  <figcaption><p>Nagyjából a jelölt körön belül lesz a verseny. A pontos címet a nevezők e-mailben kapják meg.</p><p><a href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(place(e))}" target="_blank" rel="noopener">Megnyitás a Google Térképen</a><small>Térképadatok: © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> közreműködői</small></p></figcaption></figure>` : "";

const slogan = `<p class="slogan"><span>Labda, ütő, közösség,</span> <span>ez a Csanaki Olimpiai Szövetség.</span></p>`;

const views = {
  home() {
    const next = upcoming(), first = next.find((e) => state(e).open) || next[0], days = first && Math.round((day(first.date) - day(today)) / 864e5);
    return `<section class="hero"><canvas aria-hidden="true"></canvas>
      <div class="wrap hero-in"><h1><span class="ln"><span>Az asztal áll.</span></span> <span class="ln"><span>Te jössz.</span></span></h1>
      <p>Pingpongversenyek és kupák a Csanaki Olimpiai Szövetség rendezésében.</p>
      <div class="actions"><a class="btn" href="#/versenyek">Nevezés</a>${first && data.brackets.includes(first.id) ? `<a class="btn quiet" href="#/agrajz/${esc(first.id)}">${first.date === today ? "Élő közvetítés" : "Csoportok és ágrajz"}</a>` : `<a class="btn quiet" href="#/eredmenyek">Eredmények</a>`}</div></div>
      ${first ? `<a class="next" href="#/versenyek/${esc(first.id)}"><span class="wrap"><span class="next-name"><small>Következő verseny</small><strong>${esc(first.name)}</strong></span>
        <span><small>Időpont</small>${fmt(first.date, { month: "long", day: "numeric" })}</span><span class="next-place"><small>Helyszín</small>${esc(place(first))}</span>
        <span><small>Kezdésig</small>${days ? `<span data-count="${days}">${days}</span> nap` : "Ma!"}</span></span></a>` : ""}</section>
    <section class="wrap block"><div class="head"><h2>Versenykiírások</h2>${more("#/versenyek", "Minden verseny")}</div>
      ${next.length ? `<ul class="events">${next.slice(0, 4).map(eventRow).join("")}</ul>` : empty("Most nincs meghirdetett verseny. Az új kiírások itt jelennek meg.")}</section>
    <section class="table-band"><i class="fly" aria-hidden="true"></i><div class="wrap"><div class="head"><h2>Legutóbbi eredmények</h2>${more("#/eredmenyek", "Minden eredmény")}</div>
      ${data.results.length ? `<div class="results">${data.results.slice(0, 2).map(resultBlock).join("")}</div>` : empty("A következő verseny után itt lesznek az eredmények.")}</div></section>
    <section class="wrap block"><div class="head"><h2>Hírek</h2>${more("#/hirek", "Minden hír")}</div>
      ${data.news.length ? `<div class="news-grid">${data.news.slice(0, 3).map((n, i) => newsCard(n, !i)).join("")}</div>` : empty("Hamarosan itt olvashatók a szövetség hírei.")}</section>
    <section class="wrap closing">${slogan}</section>`;
  },
  hirek(id) {
    if (!id) return page("Hírek", data.news.length ? `<div class="news-list">${data.news.map((n) => newsCard(n)).join("")}</div>` : empty("Hamarosan itt olvashatók a szövetség hírei."));
    const n = data.news.find((x) => x.id === id);
    return n && `<article class="wrap page article">${more("#/hirek", "Hírek").replace("more", "more back")}<h1>${esc(n.title)}</h1><p class="meta">${fmt(n.date)}${n.category ? ` · ${esc(n.category)}` : ""}</p>
      ${pic(n.image)}<p class="intro">${esc(n.excerpt)}</p><div class="prose">${paras(n.body)}</div></article>`;
  },
  versenyek(id) {
    if (!id) {
      const past = data.events.filter((e) => e.date < today).reverse(), next = upcoming();
      return page("Versenyek", (next.length ? `<ul class="events">${next.map(eventRow).join("")}</ul>` : empty("Most nincs meghirdetett verseny. Az új kiírások itt jelennek meg."))
        + (past.length ? `<h2 class="sub">Korábbi versenyek</h2><ul class="events past">${past.map(eventRow).join("")}</ul>` : ""), "Válassz versenyt a részletes kiíráshoz és a nevezéshez.");
    }
    const e = data.events.find((x) => x.id === id);
    if (!e) return;
    const s = state(e), facts = [["Időpont", `${fmt(e.date, { year: "numeric", month: "long", day: "numeric", weekday: "long" })}${e.start_time ? `, ${esc(e.start_time)}` : ""}`], ["Helyszín", esc(place(e))], ["Nevezési határidő", fmt(e.deadline)], ["Versenyszámok", esc((e.categories || []).join(", "))], ["Lebonyolítás", esc(e.format)], ["Nevezési díj", esc(e.fee)], ["Létszám", e.capacity ? `${data.counts[e.id] || 0} nevezés, legfeljebb ${e.capacity}` : ""]];
    return `<section class="wrap page">${more("#/versenyek", "Versenyek").replace("more", "more back")}<h1>${esc(e.name)}</h1>${data.brackets.includes(e.id) ? `<p class="live-link"><a class="btn" href="#/agrajz/${esc(e.id)}">${e.date === today ? "Élő közvetítés" : "Csoportok és ágrajz"}</a></p>` : ""}
      <div class="detail"><div><dl>${facts.filter((f) => f[1]).map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join("")}</dl><div class="prose">${paras(e.description)}</div>${mapBlock(e)}</div>
      <aside class="entry" id="nevezes">${s.open ? entryForm(e) : `<h2>${s.text}</h2><p>Erre a versenyre most nem lehet nevezni.</p>${more("#/versenyek", "Többi verseny")}`}</aside></div></section>`;
  },
  // A kivetítő QR-kódja ide visz: mindig az éppen menő verseny élő állását mutatja.
  elo() {
    const on = data.events.filter((e) => data.brackets.includes(e.id)), e = on.find((x) => x.date >= today) || on.at(-1);
    return e ? views.agrajz(e.id) : page("Most nincs élő adás", `<button class="btn" onclick="location.reload()">Frissítés</button>`, "Amint elindul a közvetítés, itt követheted az állást.");
  },
  agrajz(id) {
    const e = data.events.find((x) => x.id === id);
    return e && `<section class="wrap page"><a class="more back" href="#/versenyek/${esc(e.id)}">A verseny adatai</a><h1>${esc(e.name)}</h1><div id="live" data-event="${esc(e.id)}"><p class="intro">Betöltés…</p></div></section>`;
  },
  eredmenyek: () => page("Eredmények", data.results.length ? `<div class="results">${data.results.map(resultBlock).join("")}</div>` : empty("A következő verseny után itt lesznek az eredmények.")),
  ranglista(year = "") {
    const all = years(data.results);
    if (year && !all.includes(year)) return;
    const rows = ranking(data.results, year);
    if (!rows.length) return page("Ranglista", empty("Az első verseny után itt lesz a ranglista."));
    const tab = (y, t) => `<a href="#/ranglista${y ? `/${y}` : ""}" ${y === year ? 'aria-current="page"' : ""}>${t}</a>`;
    return page("Ranglista", `${all.length > 1 ? `<nav class="years" aria-label="Időszak">${tab("", "Összes")}${all.map((y) => tab(y, y)).join("")}</nav>` : ""}
      <table class="rank"><thead><tr><th scope="col">Hely</th><th scope="col">Név</th><th scope="col">Verseny</th><th scope="col">Kupa</th><th scope="col">Pont</th></tr></thead>
      <tbody>${rows.map((r) => `<tr class="${r.rank <= 3 ? `r${r.rank}` : ""}"><td>${r.rank}.</td><th scope="row">${esc(r.name)}</th><td>${r.events}</td><td>${r.wins}</td><td>${r.points}</td></tr>`).join("")}</tbody></table>
      <p class="fine">Pontok versenyenként: ${POINTS.map((p, i) => `${i + 1}. hely ${p}`).join(", ")}, minden más résztvevő ${TAKING_PART}. Azonos pontszámnál a több megnyert kupa számít.</p>`, "Minden versenyen pontot lehet szerezni.");
  },
  szovetseg() {
    const c = [["E-mail", config.email && `<a href="mailto:${esc(config.email)}">${esc(config.email)}</a>`], ["Telefon", config.phone && `<a href="tel:${esc(config.phone.replace(/\s/g, ""))}">${esc(config.phone)}</a>`], ["Cím", esc(config.address)], ["Facebook", link(config.facebook) && `<a href="${link(config.facebook)}">Facebook-oldalunk</a>`], ["Instagram", link(config.instagram) && `<a href="${link(config.instagram)}">Instagram-oldalunk</a>`]].filter((x) => x[1]);
    return `<section class="wrap page about"><div><h1>A szövetség</h1>${slogan}<p class="intro">2022 óta rendezünk pingpongversenyeket és kupákat Ménfőcsanakon, gyerekeknek és tiniknek.</p>
      <div class="prose"><p>A CSOSZ két barát, Balázs és Titusz közös ötlete volt, és azóta is ketten szervezzük. Eddig tíz versenyünk volt.</p>
      <p>Nálunk vidám a hangulat. Az asztalnál mindenki nyerni szeretne, de azért jövünk össze, hogy jól érezzük magunkat.</p>
      <p>Szeretnénk minél több versenyt rendezni, és idővel a pingpong mellé más sportágakat is behozni.</p></div>
      <h2 class="sub">Kapcsolat</h2>${c.length ? `<dl>${c.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join("")}</dl>` : empty("Az elérhetőségeink hamarosan felkerülnek.")}</div>
      <div class="crest"><img src="assets/cimer.svg?v=2" alt="A Csanaki Olimpiai Szövetség címere" width="498" height="498"></div></section>`;
  },
  adatkezeles: () => page("Adatkezelési tájékoztató", `<div class="prose">
    <p><strong>Ki kezeli az adatokat?</strong><br>A Csanaki Olimpiai Szövetség.${config.email ? ` Elérhetőség: ${esc(config.email)}` : ""}</p>
    <p><strong>Milyen adatokat kérünk?</strong><br>Nevet, születési dátumot, e-mail-címet és a választott versenyszámot. Megadhatsz telefonszámot, klubot és megjegyzést is. Kiskorú versenyzőnél a szülő vagy gondviselő nevét is kérjük.</p>
    <p><strong>Mire használjuk?</strong><br>A verseny megszervezésére, a korosztály ellenőrzésére és a kapcsolattartásra. A verseny előtt emlékeztető levelet is küldünk.</p>
    <p><strong>Mi nyilvános?</strong><br>A nevezéseknek csak a száma látszik az oldalon. A verseny csoportjaiban és ágrajzán a játékosok rövidített neve látszik, például „K. Bulcsú”. Az eredmények között és a ranglistán a résztvevők rövidített neve, helyezése és pontszáma jelenik meg, az eredményeknél a klubjuk is.</p>
    <p><strong>Hol tároljuk?</strong><br>A nevezéseket a Supabase nevű szolgáltató németországi szerverén tároljuk. Csak a verseny szervezői férnek hozzájuk. A visszaigazoló levelet a Google szolgáltatásával (Gmail) küldjük.</p>
    <p><strong>Meddig őrizzük?</strong><br>A nevezéskor megadott adatokat a verseny után legfeljebb 1 évig őrizzük, utána töröljük.</p>
    <p><strong>Milyen jogaid vannak?</strong><br>Kérheted az adataid megtekintését, javítását és törlését, és bármikor visszavonhatod a hozzájárulásodat. Panasszal a Nemzeti Adatvédelmi és Információszabadság Hatósághoz fordulhatsz.</p></div>`),
};

const field = (n, label, attrs = "", hint = "") => `<label class="field"><span>${label}</span><input name="${n}" ${attrs}>${hint ? `<small>${hint}</small>` : ""}</label>`;
function entryForm(e) {
  return `<h2>Nevezés</h2><form novalidate data-event="${esc(e.id)}">
    ${field("name", "Versenyző neve", 'required minlength="3" maxlength="120" autocomplete="name"')}
    ${field("birth_date", "Születési dátum", `type="date" required min="1900-01-01" max="${today}" autocomplete="bday"`)}
    <div data-guardian hidden>${field("guardian", "Szülő vagy gondviselő neve", 'maxlength="120"', "18 év alatti versenyzőnél kötelező.")}</div>
    ${field("email", "E-mail-cím (ide küldjük a pontos helyszínt)", 'type="email" required maxlength="200" autocomplete="email"')}
    ${field("phone", "Telefonszám (nem kötelező)", 'type="tel" maxlength="40" autocomplete="tel"')}
    ${field("club", "Klub vagy település (nem kötelező)", 'maxlength="120"')}
    <fieldset><legend>Versenyszám</legend>${(e.categories || []).map((c) => `<label class="chip"><input type="checkbox" name="categories" value="${esc(c)}"><span>${esc(c)}</span></label>`).join("")}</fieldset>
    <label class="field"><span>Megjegyzés, páros neve (nem kötelező)</span><textarea name="note" rows="2" maxlength="1000"></textarea></label>
    <label class="trap" aria-hidden="true">Weboldal<input name="website" tabindex="-1" autocomplete="off"></label>
    <label class="check"><input type="checkbox" name="consent" required><span>Elolvastam és elfogadom az <a href="#/adatkezeles" target="_blank">adatkezelési tájékoztatót</a>.</span></label>
    <p class="error" role="alert"></p><button class="btn">Nevezés elküldése</button></form>`;
}
function wireForm() {
  const form = $(".entry form");
  if (!form) return;
  const ev = data.events.find((x) => x.id === form.dataset.event), err = $(".error", form), g = $("[data-guardian]", form);
  const minor = () => {
    const b = form.birth_date.value;
    return !!b && `${+b.slice(0, 4) + 18}${b.slice(4)}` > ev.date;
  };
  form.birth_date.addEventListener("input", () => { g.hidden = !minor(); });
  form.addEventListener("submit", async (x) => {
    x.preventDefault();
    if (form.website.value) return;
    const cats = [...form.querySelectorAll("[name=categories]:checked")].map((c) => c.value);
    const fail = (t, el) => { err.textContent = t; el?.focus(); };
    err.textContent = "";
    if (!form.elements.name.value.trim() || !form.elements.name.checkValidity()) return fail("Írd be a versenyző teljes nevét.", form.elements.name);
    if (!form.birth_date.checkValidity()) return fail("Add meg a születési dátumot.", form.birth_date);
    if (minor() && form.guardian.value.trim().length < 3) return fail("Add meg a szülő vagy gondviselő nevét.", form.guardian);
    if (!form.email.checkValidity()) return fail("Adj meg egy működő e-mail-címet.", form.email);
    if (!cats.length) return fail("Válassz legalább egy versenyszámot.", form.querySelector("[name=categories]"));
    if (!form.consent.checked) return fail("A nevezéshez fogadd el az adatkezelési tájékoztatót.", form.consent);
    const btn = $("button", form); btn.disabled = true; btn.textContent = "Küldés…";
    const v = (n) => form.elements[n].value.trim();
    try {
      await db.submitEntry({ event_id: ev.id, name: v("name"), birth_date: v("birth_date"), guardian: minor() ? v("guardian") : "", email: v("email"), phone: v("phone"), club: v("club"), categories: cats, note: v("note"), consent: true });
      const box = $(".entry");
      box.innerHTML = `<div class="done" tabindex="-1"><span class="ball" aria-hidden="true"></span><h2>Megvan a nevezésed</h2><p>${esc(v("name"))}, várunk a versenyen: ${esc(ev.name)}, ${fmt(ev.date)}</p><p>${esc(cats.join(", "))}</p><p>A pontos helyszínt és a tudnivalókat e-mailben küldjük ide: ${esc(v("email"))}. Ha pár percen belül nem látod, nézd meg a levélszemét mappát is.</p>${db.demo ? "<p><small>Próbamód: a nevezés csak ebben a böngészőben tárolódik.</small></p>" : ""}</div>`;
      $(".done").focus();
      data.counts = await db.counts().catch(() => data.counts);
    } catch (e2) { fail(e2.message); btn.disabled = false; btn.textContent = "Nevezés elküldése"; }
  });
}

// Az ágrajz pár másodpercenként magától frissül, amíg nyitva van az oldal.
let liveTimer;
function wireLive() {
  clearInterval(liveTimer);
  const box = $("#live"); if (!box) return;
  let last;
  const load = async () => {
    if (!box.isConnected) return clearInterval(liveTimer);
    if (document.hidden && last) return;
    try {
      const b = await db.bracket(box.dataset.event), key = JSON.stringify(b);
      if (key === last) return;
      const x = $(".ko-scroll", box)?.scrollLeft; last = key;
      box.innerHTML = b?.published ? liveHtml(b.data, b.live) : `<p class="intro">A sorsolás még nem nyilvános. A verseny előtt itt lesznek a csoportok.</p>`;
      if (x) $(".ko-scroll", box).scrollLeft = x;
    } catch (e) { if (!last) box.innerHTML = `<p class="intro">${esc(e.message)}</p>`; }
  };
  load(); liveTimer = setInterval(load, 8000);
}
document.addEventListener("visibilitychange", () => { if (!document.hidden && $("#live")) wireLive(); });

const calm = matchMedia("(prefers-reduced-motion: reduce)");
let seen;
function animate() {
  seen?.disconnect();
  if (calm.matches) return;
  const main = $("#main");
  const items = main.querySelectorAll(".head, .slogan > span, .events > li, .result header, .result li, .final, .news, .page .intro, .page dl > div, .page .prose p, .sub, .entry, .empty");
  seen = new IntersectionObserver((list) => list.forEach((e) => {
    if (!e.isIntersecting && e.boundingClientRect.top > 0) return;
    seen.unobserve(e.target); e.target.classList.add("in");
  }), { rootMargin: "0px 0px -9% 0px" });
  items.forEach((el) => {
    el.style.setProperty("--i", Math.min([...el.parentElement.children].indexOf(el), 7));
    el.classList.add("rv"); seen.observe(el);
    el.addEventListener("transitionend", (x) => { if (x.target === el && x.propertyName === "translate") el.classList.remove("rv", "in"); });
  });
  main.querySelectorAll(".table-band").forEach((b) => { b.classList.add("draw"); seen.observe(b); });
  main.querySelectorAll("[data-count]").forEach((el) => {
    const n = +el.dataset.count, t0 = performance.now() + 900;
    el.textContent = 0;
    const tick = (t) => { const k = Math.min(1, Math.max(0, (t - t0) / 1300)); el.textContent = Math.round(n * (1 - Math.pow(1 - k, 3))); if (k < 1 && el.isConnected) requestAnimationFrame(tick); };
    requestAnimationFrame(tick); setTimeout(() => { el.textContent = n; }, 2600);
  });
  const crest = $(".crest", main);
  crest?.addEventListener("pointermove", (e) => {
    const r = crest.getBoundingClientRect();
    crest.style.setProperty("--ry", `${((e.clientX - r.left) / r.width - 0.5) * 16}deg`);
    crest.style.setProperty("--rx", `${(0.5 - (e.clientY - r.top) / r.height) * 16}deg`);
  });
  crest?.addEventListener("pointerleave", () => { crest.style.setProperty("--ry", "0deg"); crest.style.setProperty("--rx", "0deg"); });
}

function render(first) {
  const [, name = "", id] = location.hash.split("/");
  const html = (name ? Object.hasOwn(views, name) && views[name](id && decodeURIComponent(id)) : views.home())
    || page("Ez az oldal nem található", more("#/", "Vissza a kezdőlapra"), "Lehet, hogy a tartalmat időközben levették.");
  const paint = () => {
    stop(); stop = () => {};
    $("#main").innerHTML = html;
    document.body.classList.toggle("on-home", !name);
    document.querySelectorAll(".top nav a").forEach((a) => a.hash === `#/${name}` ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current"));
    $(".top").classList.remove("open"); $(".menu").setAttribute("aria-expanded", "false");
    const h = $("#main h1"); document.title = name ? `${h.textContent} – CSOSZ` : "CSOSZ – Csanaki Olimpiai Szövetség";
    if (!first) { scrollTo({ top: 0, behavior: "instant" }); $("#main").focus({ preventScroll: true }); }
    const cv = $(".hero canvas"); if (cv) stop = startRally(cv, { intro: first });
    animate();
    wireForm(); wireLive();
  };
  !first && document.startViewTransition && !matchMedia("(prefers-reduced-motion: reduce)").matches ? document.startViewTransition(paint).ready.catch(() => {}) : paint();
}

$("#top").innerHTML = `<div class="wrap"><a class="brand" href="#/"><img src="assets/fejlec.svg?v=2" alt="CSOSZ, kezdőlap"></a>
  <button class="menu" aria-expanded="false" aria-controls="nav">Menü</button>
  <nav id="nav" aria-label="Főmenü">${NAV.map(([h, t]) => `<a href="#/${h}">${t}</a>`).join("")}<a class="btn small" href="#/versenyek">Nevezés</a></nav></div>`;
$("#foot").innerHTML = `<div class="wrap"><img src="assets/cimer.svg?v=2" alt="" width="120" height="120" loading="lazy"><p><strong>Csanaki Olimpiai Szövetség</strong><br>Pingpongversenyek és kupák${config.email ? `<br><a href="mailto:${esc(config.email)}">${esc(config.email)}</a>` : ""}</p>
  <nav aria-label="Lábléc">${NAV.map(([h, t]) => `<a href="#/${h}">${t}</a>`).join("")}<a href="#/adatkezeles">Adatkezelés</a><a href="admin.html">Admin</a></nav></div>
  ${db.demo ? `<p class="demo">Próbamód: az oldalon látható versenyek, hírek és eredmények minták.</p>` : ""}`;
$(".menu").onclick = (e) => e.target.setAttribute("aria-expanded", $(".top").classList.toggle("open"));
$(".skip").onclick = (e) => { e.preventDefault(); $("#main").focus(); };
addEventListener("scroll", () => {
  $(".top").classList.toggle("solid", scrollY > 20);
  const hero = $(".hero-in"); if (hero && !calm.matches) hero.style.setProperty("--q", Math.min(1, scrollY / (innerHeight * 0.7)).toFixed(3));
}, { passive: true });

try {
  const [events, news, results, counts, brackets] = await Promise.all([db.list("events"), db.list("news"), db.list("results"), db.counts(), db.bracketIds().catch(() => [])]);
  data = { events, news, results, counts, brackets };
  render(true); addEventListener("hashchange", () => render());
} catch (e) {
  $("#main").innerHTML = page("Most nem tudjuk betölteni az oldalt", `<button class="btn" onclick="location.reload()">Újrapróbálom</button>`, esc(e.message));
}
