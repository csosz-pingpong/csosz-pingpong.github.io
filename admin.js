import * as db from "./store.js?v=15";
const root = document.querySelector("#admin");
const $ = (s, r = root) => r.querySelector(s);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const STATUS = { new: "Új", accepted: "Elfogadva", cancelled: "Törölve" };
const T = {
  entries: { tab: "Nevezések" },
  events: { tab: "Versenyek", add: "Új verseny", title: "name", fields: [["name", "Verseny neve", "text", 1], ["date", "Időpont", "date", 1], ["start_time", "Kezdés", "time"], ["venue", "Helyszín"], ["city", "Település"], ["deadline", "Nevezési határidő", "date", 1], ["categories", "Versenyszámok, vesszővel elválasztva", "tags", 1], ["capacity", "Legnagyobb létszám (üresen nincs korlát)", "number"], ["fee", "Nevezési díj"], ["format", "Lebonyolítás"], ["description", "Leírás", "area"]] },
  news: { tab: "Hírek", add: "Új hír", title: "title", fields: [["title", "Cím", "text", 1], ["date", "Dátum", "date", 1], ["category", "Témakör"], ["excerpt", "Rövid bevezető", "area"], ["body", "Szöveg (üres sor = új bekezdés)", "area"], ["image", "Kép", "image"]] },
  results: { tab: "Eredmények", add: "Új eredmény", title: "event_name", fields: [["event_name", "Verseny neve", "text", 1], ["date", "Dátum", "date", 1], ["category", "Versenyszám"], ["standings", "Helyezettek, soronként: Név; Klub", "places", 1], ["final_score", "Döntő eredménye, pl. 3 : 1"]] },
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
    ${rows.map((e) => `<div class="a-row"><div><strong>${esc(e.name)}</strong><small>${esc(name(e.event_id))} · ${esc(e.categories.join(", "))}</small><small>Szül.: ${esc(e.birth_date)}${e.club ? ` · ${esc(e.club)}` : ""}${e.guardian ? ` · Gondviselő: ${esc(e.guardian)}` : ""}</small><small>${esc(e.email)}${e.phone ? ` · ${esc(e.phone)}` : ""}</small>${e.note ? `<small>${esc(e.note)}</small>` : ""}<small>${e.mailed_at ? "Visszaigazoló levél elküldve" : "Visszaigazoló levél nem ment ki"}</small></div>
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

async function edit(row) {
  const t = T[tab], table = tab, info = table === "events" ? await db.eventInfo(row.id) : null; let image = row.image || "";
  const val = (k, type) => type === "tags" ? (row[k] || []).join(", ") : type === "places" ? (row[k] || []).map((p) => [p.name, p.club].filter(Boolean).join("; ")).join("\n") : row[k] ?? "";
  $("#body").innerHTML = `<form class="a-form"><h2>${row.id ? "Szerkesztés" : t.add}</h2>${t.fields.map(([k, l, type = "text", req]) => `<label class="field"><span>${l}</span>${type === "area" || type === "places" ? `<textarea name="${k}" rows="${k === "excerpt" ? 3 : 7}" ${req ? "required" : ""}>${esc(val(k, type))}</textarea>` : type === "image" ? `<input type="file" name="${k}" accept="image/*">${image ? `<img src="${esc(image)}" alt="">` : ""}` : `<input name="${k}" type="${type === "tags" ? "text" : type}" ${type === "number" ? 'min="1"' : ""} value="${esc(val(k, type))}" ${req ? "required" : ""}>`}</label>`).join("")}
    ${info ? `<h3>Csak a nevezőknek, automatikus levélben</h3><label class="field"><span>Pontos cím</span><input name="info_address" maxlength="200" value="${esc(info.address)}"></label><label class="field"><span>Tudnivalók, soronként egy</span><textarea name="info_text" rows="6">${esc(info.info)}</textarea></label>` : ""}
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
