import { config } from "./config.js?v=7";

const local = ["localhost", "127.0.0.1"].includes(location.hostname) && new URLSearchParams(location.search).has("demo");
export const demo = local || !(config.supabaseUrl && config.supabaseKey);
const base = config.supabaseUrl.replace(/\/$/, "");

export const isoDay = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const offset = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return isoDay(d); };

/* ---------- Próbamód: minden ebben a böngészőben marad ---------- */
const KEY = "csosz.demo.v1";
const seed = () => ({
  events: [
    { id: "e1", name: "Minta Kupa", date: offset(24), start_time: "09:00", venue: "Minta Sportcsarnok", city: "Mintaváros", deadline: offset(18), capacity: 64, fee: "Minta díj", categories: ["Férfi egyes", "Női egyes", "Páros"], format: "Csoportkör, majd egyenes kieséses főtábla", description: "Ez egy mintakiírás. Itt jelenik meg a verseny leírása: a program, a lebonyolítás, a díjazás és minden, amit a játékosoknak tudniuk kell.\n\nAz adminfelületen írhatod át vagy törölheted.", published: true },
    { id: "e2", name: "Minta Ifjúsági Verseny", date: offset(52), start_time: "10:00", venue: "Minta Iskola tornaterme", city: "Mintaváros", deadline: offset(45), capacity: 32, fee: "Ingyenes", categories: ["U13", "U18"], format: "Körmérkőzés", description: "Mintakiírás ifjúsági versenyhez.", published: true },
    { id: "e3", name: "Minta Csapatbajnokság", date: offset(87), start_time: "09:30", venue: "Minta Sportcsarnok", city: "Mintaváros", deadline: offset(75), capacity: 16, fee: "Minta díj", categories: ["Háromfős csapat"], format: "Csapatmérkőzések", description: "Mintakiírás csapatversenyhez.", published: true },
  ],
  news: [
    { id: "n1", title: "Mintahír: megnyílt a nevezés a következő kupára", category: "Verseny", date: offset(-2), excerpt: "Itt olvasható majd a legfrissebb hír rövid bevezetője, két-három mondatban.", body: "Ez egy mintahír. A teljes cikk szövege kerül ide.\n\nAz új bekezdéseket üres sor választja el. A hírekhez képet is feltölthetsz az adminfelületen.", image: "", published: true },
    { id: "n2", title: "Mintahír: így zajlott a legutóbbi verseny", category: "Beszámoló", date: offset(-9), excerpt: "Összefoglaló a versenynapról, a döntőkről és a legjobb pillanatokról.", body: "Ez egy mintabeszámoló.", image: "", published: true },
    { id: "n3", title: "Mintahír: a szövetség közleménye", category: "Szövetség", date: offset(-21), excerpt: "Hivatalos közlemények, változások és felhívások helye.", body: "Ez egy mintaközlemény.", image: "", published: true },
  ],
  results: [
    { id: "r1", event_name: "Minta Őszi Kupa", date: offset(-10), category: "Férfi egyes", final_score: "3 : 2", standings: [{ name: "Minta Márton", club: "Minta SE" }, { name: "Példa Péter", club: "Példa TK" }, { name: "Teszt Tamás", club: "Minta SE" }, { name: "Próba Pál", club: "" }], published: true },
    { id: "r2", event_name: "Minta Őszi Kupa", date: offset(-10), category: "Női egyes", final_score: "3 : 1", standings: [{ name: "Példa Petra", club: "Példa TK" }, { name: "Minta Mária", club: "Minta SE" }, { name: "Teszt Tímea", club: "" }], published: true },
  ],
  entries: [],
});
let mem;
const load = () => {
  if (mem) return mem;
  try { mem = JSON.parse(localStorage.getItem(KEY)); } catch {}
  return (mem ||= seed());
};
const save = () => localStorage.setItem(KEY, JSON.stringify(mem));
export const resetDemo = () => { mem = seed(); save(); };

/* ---------- Supabase ---------- */
const SKEY = "csosz.session";
let session = null;
try { session = JSON.parse(sessionStorage.getItem(SKEY)); } catch {}
const keep = (s) => {
  session = s && { access: s.access_token, refresh: s.refresh_token, until: Date.now() + (s.expires_in - 60) * 1000 };
  session ? sessionStorage.setItem(SKEY, JSON.stringify(session)) : sessionStorage.removeItem(SKEY);
};

async function call(path, { method = "GET", body, headers = {}, auth = true } = {}) {
  if (auth && session && Date.now() > session.until) {
    try { keep(await call("/auth/v1/token?grant_type=refresh_token", { method: "POST", body: { refresh_token: session.refresh }, auth: false })); }
    catch { keep(null); throw new Error("Lejárt a belépésed. Lépj be újra."); }
  }
  const raw = body instanceof Blob;
  let res;
  try {
    res = await fetch(base + path, {
      method,
      headers: {
        apikey: config.supabaseKey,
        ...(auth && session ? { Authorization: `Bearer ${session.access}` } : {}),
        ...(body && !raw ? { "Content-Type": "application/json" } : {}),
        ...headers,
      },
      body: raw ? body : body && JSON.stringify(body),
    });
  } catch { throw new Error("Nincs kapcsolat a szerverrel. Ellenőrizd az internetet, és próbáld újra."); }
  const text = await res.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch {}
  if (!res.ok) throw new Error(data?.message || data?.msg || data?.error_description || "A művelet nem sikerült. Próbáld újra.");
  return data;
}

export const signedIn = () => demo || !!session;
export async function signIn(email, password) {
  try { keep(await call("/auth/v1/token?grant_type=password", { method: "POST", body: { email, password }, auth: false })); }
  catch (e) { throw new Error(/invalid/i.test(e.message) ? "Hibás e-mail-cím vagy jelszó." : e.message); }
  if (!(await call("/rest/v1/rpc/is_admin", { method: "POST", body: {} }))) {
    keep(null);
    throw new Error("Ennek a fióknak nincs adminjogosultsága.");
  }
}
export async function signOut() {
  try { await call("/auth/v1/logout", { method: "POST" }); } catch {}
  keep(null);
}

/* ---------- Közös műveletek ---------- */
const ORDER = { events: ["date", 1], news: ["date", -1], results: ["date", -1], entries: ["created_at", -1] };

export async function list(table, { all = false } = {}) {
  const [col, dir] = ORDER[table];
  if (demo) {
    return load()[table].filter((r) => all || r.published !== false)
      .sort((a, b) => (a[col] < b[col] ? -dir : a[col] > b[col] ? dir : 0));
  }
  return call(`/rest/v1/${table}?select=*${all ? "" : "&published=is.true"}&order=${col}.${dir > 0 ? "asc" : "desc"}`);
}

export async function put(table, row) {
  if (demo) {
    const rows = load()[table];
    const i = rows.findIndex((r) => r.id === row.id);
    if (i >= 0) rows[i] = { ...rows[i], ...row }; else rows.push({ ...row, id: crypto.randomUUID() });
    return save();
  }
  const { id, ...rest } = row;
  const saved = await call(id ? `/rest/v1/${table}?id=eq.${encodeURIComponent(id)}` : `/rest/v1/${table}`, { method: id ? "PATCH" : "POST", body: rest, headers: { Prefer: "return=representation" } });
  return saved?.[0]?.id;
}

/* A pontos cím és a tudnivalók: csak az admin látja, a nevezők levélben kapják meg. */
export async function eventInfo(id) {
  if (demo || !id) return {};
  return (await call(`/rest/v1/event_info?select=*&event_id=eq.${encodeURIComponent(id)}`))[0] || {};
}
export async function putEventInfo(id, info) {
  if (demo) return;
  await call("/rest/v1/event_info", { method: "POST", body: { event_id: id, ...info }, headers: { Prefer: "resolution=merge-duplicates" } });
}

/* Ágrajz: versenyenként egy sor, a nyilvános oldal csak a közzétettet látja. */
export async function bracket(id) {
  if (demo) return load().brackets?.[id] || null;
  return (await call(`/rest/v1/brackets?select=*&event_id=eq.${encodeURIComponent(id)}`))[0] || null;
}
export async function bracketIds() {
  if (demo) return Object.entries(load().brackets || {}).filter(([, b]) => b.published).map(([id]) => id);
  return (await call("/rest/v1/brackets?select=event_id&published=is.true")).map((b) => b.event_id);
}
export async function putBracket(id, data, published, fresh) {
  if (demo) { const b = (load().brackets ||= {}); b[id] = structuredClone({ event_id: id, data, published, live: fresh ? {} : b[id]?.live || {} }); return save(); }
  await call("/rest/v1/brackets", { method: "POST", body: { event_id: id, data, published, ...(fresh ? { live: {} } : {}) }, headers: { Prefer: "resolution=merge-duplicates" } });
}
// Az élő állás meccsenként külön mentődik; state = null törli.
export async function liveScore(id, match, state) {
  if (demo) { const l = (load().brackets[id].live ||= {}); if (state) l[match] = structuredClone(state); else delete l[match]; return save(); }
  await call("/rest/v1/rpc/live_score", { method: "POST", body: { event: id, match, state } });
}
export async function removeBracket(id) {
  if (demo) { delete load().brackets?.[id]; return save(); }
  await call(`/rest/v1/brackets?event_id=eq.${encodeURIComponent(id)}`, { method: "DELETE" });
}

export async function remove(table, id) {
  if (demo) { const d = load(); d[table] = d[table].filter((r) => r.id !== id); return save(); }
  await call(`/rest/v1/${table}?id=eq.${encodeURIComponent(id)}`, { method: "DELETE" });
}

export async function counts() {
  if (demo) {
    const c = {};
    for (const e of load().entries) if (e.status !== "cancelled") c[e.event_id] = (c[e.event_id] || 0) + 1;
    return c;
  }
  const rows = await call("/rest/v1/rpc/entry_counts", { method: "POST", body: {} });
  return Object.fromEntries(rows.map((r) => [r.event_id, Number(r.entries)]));
}

export async function submitEntry(e) {
  if (!demo) return call("/rest/v1/rpc/submit_entry", { method: "POST", body: { payload: e } });
  const d = load(), ev = d.events.find((x) => x.id === e.event_id);
  const live = d.entries.filter((x) => x.event_id === e.event_id && x.status !== "cancelled");
  const same = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();
  if (!ev || ev.deadline < isoDay()) throw new Error("Erre a versenyre már lezárult a nevezés.");
  if (live.some((x) => same(x.email, e.email) && same(x.name, e.name))) throw new Error("Ezzel a névvel és e-mail-címmel már van nevezés erre a versenyre.");
  if (ev.capacity && live.length >= ev.capacity) throw new Error("Ez a verseny közben betelt.");
  d.entries.push({ ...e, id: crypto.randomUUID(), status: "accepted", created_at: new Date().toISOString() });
  save();
}

export async function uploadImage(file) {
  const bmp = await createImageBitmap(file).catch(() => { throw new Error("Ezt a képet nem lehet megnyitni. Próbáld JPG vagy PNG formátumban."); });
  const k = Math.min(1, (demo ? 900 : 1800) / Math.max(bmp.width, bmp.height));
  const c = Object.assign(document.createElement("canvas"), { width: Math.round(bmp.width * k), height: Math.round(bmp.height * k) });
  c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height);
  if (demo) return c.toDataURL("image/jpeg", 0.75);
  const blob = await new Promise((r) => c.toBlob(r, "image/jpeg", 0.85));
  const name = `${crypto.randomUUID()}.jpg`;
  await call(`/storage/v1/object/kepek/${name}`, { method: "POST", body: blob, headers: { "Content-Type": "image/jpeg" } });
  return `${base}/storage/v1/object/public/kepek/${name}`;
}
