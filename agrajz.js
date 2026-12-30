// Sorsolás, csoporttabella, egyenes kiesés. Csak rövidített nevekkel dolgozik, mert az ágrajz nyilvános.
// d = { size, k, names: [...], g: [[játékosindex…]…], s: { meccskulcs: [szett, szett] }, ko: null | [játékosindex…] }
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export function shortName(full) {
  const p = full.trim().split(/\s+/).filter((x) => !/^(dr|ifj|id|özv)\.?$/i.test(x));
  return p.length < 2 ? p[0] || "" : `${p[0][0].toUpperCase()}. ${p[1][0].toUpperCase()}${p[1].slice(1)}`;
}
export function uniqueNames(list) {
  const n = {};
  return list.map((x) => { n[x] = (n[x] || 0) + 1; return n[x] > 1 ? `${x} (${n[x]})` : x; });
}

/* ---------- Sorsolás ---------- */
const pairs = (m) => (m * (m - 1)) / 2;
export const koSizes = (n) => [2, 4, 8, 16, 32].filter((k) => k <= n);
export const groupCount = (n, size) => Math.max(1, Math.ceil(n / size));
export const defaultKo = (n, size) => koSizes(n).filter((k) => k <= 2 * groupCount(n, size)).pop() || 2;
export function matchCount(n, size, k) {
  const c = groupCount(n, size);
  let t = 0;
  for (let i = 0; i < c; i++) t += pairs(Math.floor(n / c) + (i < n % c ? 1 : 0));
  return t + (k >= 4 ? k : k - 1);
}
export function draw(names, size, k, rnd = Math.random) {
  const order = names.map((_, i) => i);
  for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  const g = Array.from({ length: groupCount(names.length, size) }, () => []);
  order.forEach((p, i) => g[i % g.length].push(p));
  return { size, k, names, g, s: {}, ko: null };
}

/* ---------- Csoportkör ---------- */
const groupRounds = (players) => {
  const l = [...players]; if (l.length % 2) l.push(null);
  return Array.from({ length: l.length - 1 }, () => {
    const r = [];
    for (let i = 0; i < l.length / 2; i++) { const a = l[i], b = l[l.length - 1 - i]; if (a !== null && b !== null) r.push([a, b]); }
    l.splice(1, 0, l.pop());
    return r;
  });
};
export function groupMatches(d, only) {
  const all = d.g.map(groupRounds), out = [];
  for (let r = 0; r < Math.max(...all.map((x) => x.length)); r++)
    all.forEach((rounds, g) => { if (only === undefined || only === g) (rounds[r] || []).forEach(([a, b]) => { const key = `g${g}-${a}-${b}`; out.push({ key, g, a, b, score: d.s[key] }); }); });
  return out;
}
const tally = (players, matches) => {
  const t = Object.fromEntries(players.map((p) => [p, { p, n: 0, w: 0, sw: 0, sl: 0 }]));
  for (const m of matches) if (m.score && t[m.a] && t[m.b]) {
    const [x, y] = m.score, A = t[m.a], B = t[m.b];
    A.n++; B.n++; A.sw += x; A.sl += y; B.sw += y; B.sl += x; (x > y ? A : B).w++;
  }
  return t;
};
// Sorrend: győzelmek, azonos győzelemnél az egymás elleni meccsek, majd a szettkülönbség és a nyert szettek.
export function standings(d, g) {
  const ms = groupMatches(d, g), all = tally(d.g[g], ms), rows = Object.values(all);
  for (const r of rows) r.mini = tally(rows.filter((x) => x.w === r.w).map((x) => x.p), ms)[r.p];
  return rows.sort((a, b) => b.w - a.w || b.mini.w - a.mini.w || (b.mini.sw - b.mini.sl) - (a.mini.sw - a.mini.sl) || (b.sw - b.sl) - (a.sw - a.sl) || b.sw - a.sw || d.g[g].indexOf(a.p) - d.g[g].indexOf(b.p));
}
export const groupsDone = (d) => groupMatches(d).every((m) => m.score);

/* ---------- Egyenes kiesés ---------- */
const ranked = (d) => {
  const all = d.g.flatMap((_, g) => standings(d, g).map((r, place) => ({ ...r, g, place })));
  const per = (r, v) => (r.n ? v / r.n : 0);
  all.sort((a, b) => a.place - b.place || per(b, b.w) - per(a, a.w) || per(b, b.sw - b.sl) - per(a, a.sw - a.sl) || per(b, b.sw) - per(a, a.sw) || a.g - b.g);
  return all;
};
export function startKo(d) {
  const seeds = ranked(d).slice(0, d.k);
  let order = [0];
  while (order.length < d.k) { const n = order.length * 2; order = order.flatMap((x) => [x, n - 1 - x]); }
  const slots = order.map((i) => seeds[i]);
  // Lehetőleg ne azonos csoportból jöjjön az első ellenfél.
  for (let i = 0; i < slots.length; i += 2) {
    if (slots[i].g !== slots[i + 1].g) continue;
    for (let j = 1; j < slots.length; j += 2)
      if (slots[j].g !== slots[i].g && slots[i + 1].g !== slots[j - 1].g) { [slots[i + 1], slots[j]] = [slots[j], slots[i + 1]]; break; }
  }
  d.ko = slots.map((x) => x.p);
}
const won = (m) => (m.score ? (m.score[0] > m.score[1] ? m.a : m.b) : null);
const lost = (m) => (m.score ? (m.score[0] > m.score[1] ? m.b : m.a) : null);
export function koRounds(d) {
  if (!d.ko) return { rounds: [], bronze: null };
  const rounds = [], mk = (key, a, b) => ({ key, a, b, score: d.s[key] });
  let cur = d.ko;
  for (let r = 0; cur.length > 1; r++) {
    const ms = [];
    for (let i = 0; i < cur.length; i += 2) ms.push(mk(`k${r}-${i / 2}`, cur[i], cur[i + 1]));
    rounds.push(ms); cur = ms.map(won);
  }
  const semi = rounds.at(-2);
  return { rounds, bronze: semi ? mk("b", lost(semi[0]), lost(semi[1])) : null };
}
export function koMatches(d) {
  const { rounds, bronze } = koRounds(d);
  return [...rounds.slice(0, -1).flat(), ...(bronze ? [bronze] : []), ...(rounds.at(-1) || [])];
}
export const allMatches = (d) => [...groupMatches(d), ...koMatches(d)];
export const upNext = (d) => allMatches(d).filter((m) => !m.score && m.a !== null && m.b !== null);
/* ---------- Játszma: 11 pontig, legalább 2 pont különbséggel ---------- */
export const gameWon = ([a, b]) => Math.max(a, b) >= 11 && Math.abs(a - b) >= 2;
export const wins = (d) => d.win || 1;
// Egy játszmás meccsnél a pontokat írjuk be (11 : 9), többjátszmásnál a nyert játszmákat (3 : 1).
export function validScore(d, [a, b]) {
  if (![a, b].every((x) => /^\d{1,2}$/.test(x))) return false;
  const hi = Math.max(a, b), lo = Math.min(a, b), n = wins(d);
  return n === 1 ? (hi === 11 && lo <= 9) || (hi > 11 && hi - lo === 2) : hi === n && lo < n;
}
export const scoreHelp = (d) => (wins(d) === 1 ? "11 pontig megy, és 2 ponttal kell nyerni. Például 11 : 8 vagy 13 : 11." : `${wins(d)} nyert játszmáig megy. Például ${wins(d)} : 1.`);
// Két szerva után cserélnek, 10 : 10-től minden pont után. f: ki szerválta az elsőt.
export const server = ({ p: [a, b], f = 0 }) => (f + (a >= 10 && b >= 10 ? a + b : Math.floor((a + b) / 2))) % 2;

// Annyi meccs, ahány asztal van; egy játékos egyszerre csak egy asztalnál lehet. Az elkezdett meccsek az elsők.
export function nowPlaying(d, live = {}) {
  const busy = new Set(), now = [], later = [];
  for (const m of upNext(d).sort((x, y) => !!live[y.key] - !!live[x.key])) {
    if (now.length < (d.tables || 1) && !busy.has(m.a) && !busy.has(m.b)) { now.push(m); busy.add(m.a); busy.add(m.b); } else later.push(m);
  }
  return { now, later };
}
export function setScore(d, key, score) {
  const before = allMatches(d).find((m) => m.key === key), old = before && won(before);
  if (score) d.s[key] = score; else delete d.s[key];
  const after = allMatches(d).find((m) => m.key === key);
  // Ha egy kieséses meccs győztese megváltozik, az arra épülő későbbi eredmények érvénytelenek.
  const k = /^k(\d+)-(\d+)$/.exec(key);
  if (k && old !== null && won(after) !== old) {
    for (let r = +k[1] + 1, i = +k[2] >> 1; r < 6; r++, i >>= 1) delete d.s[`k${r}-${i}`];
    // A döntőtől nem függ a bronzmeccs, csak az elődöntőktől.
    if (d.ko.length / 2 ** +k[1] > 2) delete d.s.b;
  }
}
export function podium(d) {
  const { rounds, bronze } = koRounds(d), final = rounds.at(-1)?.[0];
  if (!final?.score || (bronze && !bronze.score)) return null;
  return [won(final), lost(final), ...(bronze ? [won(bronze), lost(bronze)] : [])].map((p) => d.names[p]);
}
// Teljes végeredmény: dobogó, aztán akik kiestek, végül a csoportkörben maradtak.
export function finalOrder(d) {
  const top = podium(d); if (!top) return null;
  const [a, b] = koRounds(d).rounds.at(-1)[0].score;
  const rest = ranked(d).map((r) => r.p).filter((p) => !top.includes(d.names[p]));
  const names = [...top, ...[...rest.filter((p) => d.ko.includes(p)), ...rest.filter((p) => !d.ko.includes(p))].map((p) => d.names[p])];
  return { names, final: `${Math.max(a, b)} : ${Math.min(a, b)}` };
}
export const roundName = (d, key) => {
  if (key === "b") return "Bronzmeccs";
  if (key[0] === "g") return `${String.fromCharCode(65 + parseInt(key.slice(1)))} csoport`;
  const left = d.ko.length / 2 ** +key.slice(1).split("-")[0];
  return { 2: "Döntő", 4: "Elődöntő", 8: "Negyeddöntő", 16: "Nyolcaddöntő" }[left] || `Legjobb ${left}`;
};

/* ---------- Megjelenítés ---------- */
const nm = (d, p) => (p === null || p === undefined ? "<i>még nem dőlt el</i>" : esc(d.names[p]));
const koBox = (d, m) => `<li class="km"><div class="${m.score && won(m) === m.a ? "w" : ""}"><span>${nm(d, m.a)}</span><b>${m.score ? m.score[0] : ""}</b></div><div class="${m.score && won(m) === m.b ? "w" : ""}"><span>${nm(d, m.b)}</span><b>${m.score ? m.score[1] : ""}</b></div></li>`;
export function koHtml(d) {
  const { rounds, bronze } = koRounds(d);
  if (!rounds.length) return "";
  return `<div class="ko-scroll" tabindex="0" role="region" aria-label="Egyenes kiesés"><div class="ko">${rounds.map((ms) => `<section><h3>${roundName(d, ms[0].key)}</h3><ol>${ms.map((m) => koBox(d, m)).join("")}</ol></section>`).join("")}</div></div>
    ${bronze ? `<div class="ko-bronze"><h3>Bronzmeccs</h3><ol>${koBox(d, bronze)}</ol></div>` : ""}`;
}
export function groupsHtml(d, only) {
  const through = new Set(d.ko || []);
  return `<div class="groups">${d.g.map((_, g) => only && !only.includes(g) ? "" : `<section><h3>${String.fromCharCode(65 + g)} csoport</h3>
    <table><thead><tr><th scope="col">Név</th><th scope="col">Győzelem</th><th scope="col">Vereség</th><th scope="col">${wins(d) === 1 ? "Pontok" : "Játszmák"}</th></tr></thead><tbody>${standings(d, g).map((r) => `<tr class="${through.has(r.p) ? "q" : ""}"><th scope="row">${nm(d, r.p)}</th><td>${r.w}</td><td>${r.n - r.w}</td><td>${r.sw}:${r.sl}</td></tr>`).join("")}</tbody></table>
    <ul>${groupMatches(d, g).map((m) => `<li><span>${nm(d, m.a)} – ${nm(d, m.b)}</span><b>${m.score ? m.score.join(":") : ""}</b></li>`).join("")}</ul></section>`).join("")}</div>`;
}
export function liveHtml(d, live = {}) {
  const top = podium(d), { now, later } = nowPlaying(d, live);
  const head = top ? `<div class="podium"><p>Győztes</p><strong>${esc(top[0])}</strong><ol start="2">${top.slice(1, 3).map((n, i) => `<li>${i + 2}. ${esc(n)}</li>`).join("")}</ol></div>`
    : now.length ? `<div class="now">${now.map((m) => { const l = live[m.key]; return `<p>${l ? "Élőben" : "Következő meccs"} · ${roundName(d, m.key)}</p>${l ? `<div class="score">${[m.a, m.b].map((p, i) => `<div><span>${nm(d, p)}</span><em class="serve ${server(l) === i ? "" : "off"}"></em>${wins(d) > 1 ? `<small>${l.g[i]}</small>` : ""}<b>${l.p[i]}</b></div>`).join("")}</div>` : `<strong>${nm(d, m.a)} <i>–</i> ${nm(d, m.b)}</strong>`}`; }).join("")}${later.length ? `<ul><li>Utána:</li>${later.slice(0, 3).map((m) => `<li>${nm(d, m.a)} – ${nm(d, m.b)}</li>`).join("")}</ul>` : ""}</div>`
    : `<div class="now"><p>A csoportkör véget ért</p><strong>Hamarosan jön a kiesés</strong></div>`;
  return `${head}${d.ko ? `<h2 class="sub">Egyenes kiesés</h2>${koHtml(d)}` : ""}<h2 class="sub">Csoportkör</h2>${groupsHtml(d)}
    <p class="fine">${d.ko ? "Arany színnel a továbbjutók." : `A csoportkör után ${d.k} játékos jut a kiesésbe: előbb a csoportelsők, utána a legjobb másodikok és így tovább.`} Azonos győzelemszámnál az egymás elleni eredmény, utána a ${wins(d) === 1 ? "pontkülönbség" : "játszmakülönbség"} dönt.</p>`;
}
