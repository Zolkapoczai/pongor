// Élő állás és jóváhagyás: laptopon, táblagépen vagy másik telefonon. Kód nélkül csak nézni lehet.
import { MATCHES, names, score } from "/js/rules.js";
import { matchStats } from "/js/stats.js";

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const other = (s) => (s === "h" ? "a" : "h");
const num = (v, d = 0) => (v == null ? "–" : v.toFixed(d).replace(".", ","));
const id = location.hash.slice(1);
const canEdit = (await pongo.me()).edit;
let round = null, active = null, camera = null, seenCam = 0, key = sessionStorage.getItem("pongo-m-" + id), busy = false, error = "", showAll = false;
let pick = { first: null, left: "h" }, rallies = {}, ralliesOf = "", film = null, reviewing = null;

const holder = (k) => (k === "P" ? round.dbl : round.sg.find((m) => String(m.no) === k));
const plain = (sets) => ({ h: sets.filter((s) => s[0] >= 11 && s[0] - s[1] >= 2).length, a: sets.filter((s) => s[1] >= 11 && s[1] - s[0] >= 2).length });
const label = (k) => (k === "P" ? "Páros" : k + ". mérkőzés");
const off = () => (busy ? "disabled" : "");
const CAM = { watching: ["ok", "figyel"], slow: ["mid", "figyel, de lassú a telefon, pontok kimaradhatnak"], idle: ["mid", "indításra vár"], corners: ["mid", "sarkok beállítása"], "no-table": ["", "nem látja az asztalt"], unstable: ["", "mozog a kép"], dark: ["", "túl sötét a kép"] };
const KINDS = { drive: "Támadó ütés", smash: "Lecsapás", push: "Tolás", lob: "Ívelt ütés" };

function nm() { const n = names(round, key); return { h: n.h.join(" / ") || "Hazai", a: n.a.join(" / ") || "Vendég" }; }
function camLine() {
  const on = camera && Date.now() - seenCam < 15000, [cls, text] = on ? CAM[camera.state] ?? ["mid", camera.state] : ["", "nincs csatlakoztatva"];
  const slow = on && camera.state === "watching" && camera.fps != null && camera.fps < 25;
  return `<span class="cam"><i class="${slow ? "mid" : cls}"></i>Kamera: ${esc(text)}${on && camera.fps != null ? `, ${Math.round(camera.fps)} kép/mp${slow ? " (kevés, több fény segíthet)" : ""}` : ""}${on || !canEdit ? "" : ` <a href="/kamera.html" style="color:inherit">Ez a telefon legyen a kamera</a>`}</span>`;
}

/* ---------- állás ---------- */
function render() {
  if (!round) { $("top").innerHTML = `<p>Ez a meccs nem található, lehet, hogy törölték.</p><a class="btn" href="/">Vissza a főoldalra</a>`; $("review").innerHTML = $("rest").innerHTML = ""; return; }
  const single = round.source === "single"; // önálló meccs: nincs csapateredmény és mérkőzésválasztó
  if (single) key = "1";
  const wins = MATCHES.map((m) => plain(holder(m.key).sets)), won = (s) => wins.filter((w) => w[s] === 3).length;
  if (!key) key = active?.round === id ? active.match : MATCHES[Math.max(0, wins.findIndex((w) => w.h < 3 && w.a < 3))].key;
  const live = round.live?.[key], sets = holder(key).sets, n = nm();
  const s = live ? score(live) : { cur: null, server: null, event: null, winner: null, extra: 0, wins: plain(sets), sets };
  document.title = `${s.winner ? `${s.wins.h}:${s.wins.a} ` : s.cur ? s.cur.join(":") + " " : ""}${n.h} – ${n.a}`;

  const side = (w) => {
    const tag = canEdit && live && !s.winner ? "button" : "div";
    return `<${tag} class="side" ${tag === "button" ? `data-op="point" data-w="${w}" ${off()} aria-label="Pont: ${esc(n[w])}"` : ""}>
      <span class="nm">${esc(n[w])}</span><span class="serve">${s.server === w ? "<i></i>adogat" : ""}</span>
      <span class="pt">${s.cur && !s.winner ? s.cur[w === "h" ? 0 : 1] : s.wins[w]}</span>
      <span class="st">${s.cur && !s.winner ? `szett<b>${s.wins[w]}</b>` : "nyert szett"}</span></${tag}>`;
  };
  const event = { set: "Vége a szettnek. Térfélcsere.", ends: "Döntő szett, 5 pont: térfélcsere.", match: `Vége: ${esc(n[s.winner])} nyert, ${s.wins.h}:${s.wins.a}.` }[s.event];
  const x = document.querySelector(".picks")?.scrollLeft ?? 0;
  $("top").innerHTML = `<div class="head"><a class="btn" href="/${single ? "" : "naplo.html#fordulo-" + esc(id)}">Vissza</a>
    <h1>${esc(round.home)} – ${esc(round.away)}<small>${single ? esc(round.date) : (round.no ? esc(round.no) + ". forduló, " : "") + label(key)}</small></h1>${single ? "" : `<h1 style="flex:0 0 auto;font-size:26px" aria-label="Csapateredmény">${won("h")}:${won("a")}</h1>`}</div>
    ${single ? "" : `<nav class="picks" aria-label="Mérkőzés választása">${MATCHES.map((m, i) => `<button data-pick="${m.key}" aria-pressed="${m.key === key}" aria-label="${label(m.key)}">${m.key}<small>${holder(m.key).sets.length ? wins[i].h + ":" + wins[i].a : "–"}</small></button>`).join("")}</nav>`}
    <div class="row">${camLine()}${canEdit && live && !s.winner && !(active?.round === id && active.match === key) ? `<button class="btn" data-follow ${off()}>A kamera ezt a mérkőzést figyelje</button>` : ""}</div>
    <section class="board">${side("h")}<span class="net"></span>${side("a")}</section>
    <div role="status">${event ? `<div class="msg">${event}</div>` : ""}</div>
    <div role="alert">${error ? `<div class="msg err">${esc(error)}</div>` : ""}</div>
    ${s.extra ? `<div class="msg warn">${s.extra} pont a mérkőzés vége után szerepel, ezek nem számítanak. A pontlistában törölhetők.</div>` : ""}
    ${s.sets.length ? `<div class="row sets">${s.sets.map((q) => `<span>${q[0]}:${q[1]}</span>`).join("")}</div>` : ""}`;
  const picks = document.querySelector(".picks");
  if (picks) picks.scrollLeft = x;
  renderReview(live, n);
  renderRest(live, s, sets, n);
}

/* ---------- jóváhagyás: mindig a legrégebbi függő labdamenet ---------- */
function pending(live) {
  return [...(live?.points ?? []).map((p, i) => ({ ...p, i })).filter((p) => !p.sure), ...(live?.ask ?? []).map((q) => ({ ...q, ask: true }))].sort((a, b) => a.t.localeCompare(b.t));
}
function renderReview(live, n) {
  const list = canEdit ? pending(live) : [], p = list[0], box = $("review");
  if (!p) { box.innerHTML = ""; reviewing = null; return; }
  const at = p.ask ? null : score({ first: live.first, points: live.points.slice(0, p.i + 1) }).sets.at(-1);
  const what = p.ask ? "A gép nem tudja eldönteni. Kié a pont?" : `A gép szerint ${esc(n[p.w])} pontja${p.weak ? ", de bizonytalan" : ""}. Így ${at[0]}:${at[1]}.`;
  const btn = (w, text, cls = "") => `<button class="btn ${cls}" ${p.ask ? `data-op="answer" data-rally="${p.rally}"` : w ? `data-op="fix" data-i="${p.i}"` : `data-op="remove" data-i="${p.i}"`} ${w ? `data-w="${w}"` : ""} ${off()}>${text}</button>`;
  // a videó csak akkor cserélődik, ha másik labdamenet jön, különben minden pontnál újraindulna
  if (reviewing !== p.rally + key) {
    reviewing = p.rally + key;
    box.innerHTML = `<section class="card review" aria-label="Jóváhagyásra vár"><h2 id="rv-h"></h2><p id="rv-t"></p><div class="row" id="rv-b"></div><video id="rv-v" playsinline muted controls hidden></video></section>`;
  }
  $("rv-h").textContent = `Jóváhagyásra vár: ${list.length}`;
  $("rv-t").innerHTML = what + (p.clip ? "" : p.rally ? ' <span class="q">A klip még töltődik.</span>' : "");
  $("rv-b").innerHTML = (p.ask ? btn("h", esc(n.h)) + btn("a", esc(n.a)) : btn(p.w, `Jó, ${esc(n[p.w])}`, "solid") + btn(other(p.w), esc(n[other(p.w)]))) + btn("", "Nem volt pont")
    + (list.filter((q) => !q.ask).length > 1 ? `<button class="btn" data-op="approve" ${off()}>Mind jó (${list.filter((q) => !q.ask).length})</button>` : "");
  const clips = rallies[p.rally]?.clips, v = $("rv-v");
  if (clips?.length && v.hidden) { v.hidden = false; play(v, clips); }
}
// a labdamenet több darabban is lehet, ezeket egymás után játssza, elölről ismételve
function play(v, clips) {
  let k = 0;
  const last = clips.length - 1, load = () => { v.src = "/_clip/" + clips[k].file; };
  v.onloadedmetadata = () => { v.currentTime = k ? 0 : Math.max(0, clips[0].from - 1); v.play().catch(() => {}); };
  const next = () => { k = k === last ? 0 : k + 1; load(); };
  v.onended = next;
  v.ontimeupdate = () => { if (k === last && v.currentTime > clips[last].to + 0.6) { if (last) next(); else v.currentTime = Math.max(0, clips[0].from - 1); } };
  load();
}

/* ---------- többi ---------- */
function renderRest(live, s, sets, n) {
  let h = "";
  if (!live && canEdit) h += sets.length
    ? `<section class="card"><h2>Kézzel beírt eredmény</h2><p>Ezt a mérkőzést a naplóban lehet javítani. Élőben akkor vezethető, ha ott törlöd a szettjeit.</p></section>`
    : `<section class="card"><h2>Ki adogat először?</h2><div class="row">${["h", "a"].map((w) => `<button class="btn ${pick.first === w ? "on" : ""}" data-first-pick="${w}" aria-pressed="${pick.first === w}">${esc(n[w])}</button>`).join("")}</div>
       <h2>Ki áll a kamera képén bal oldalon?</h2><div class="row">${["h", "a"].map((w) => `<button class="btn ${pick.left === w ? "on" : ""}" data-left-pick="${w}" aria-pressed="${pick.left === w}">${esc(n[w])}</button>`).join("")}</div>
       <div class="row"><button class="btn solid" data-begin ${pick.first && !busy ? "" : "disabled"}>Mérkőzés indítása</button></div></section>`;
  if (!live && !canEdit && !sets.length) h += `<p>Ez a mérkőzés még nem kezdődött el.</p>`;
  if (live) {
    const P = live.points;
    if (canEdit) h += `<div class="row"><button class="btn" data-op="remove" data-i="${P.length - 1}" ${P.length && !busy ? "" : "disabled"}>Utolsó pont visszavonása</button>
      <button class="btn" data-op="start" data-first="${other(live.first)}" ${off()}>${esc(n[other(live.first)])} adogatott először</button>
      <button class="btn" data-op="start" data-left="${other(live.left)}" ${off()}>${esc(n[other(live.left)])} kezdett bal oldalon</button></div>`;
    h += stats(live, n) + filmCard(live);
    const idx = P.map((_, i) => i).reverse().slice(0, showAll ? undefined : 8);
    if (P.length) h += `<section class="card"><h2>Pontok</h2><ul class="pts">${idx.map((i) => {
      const last = score({ first: live.first, points: P.slice(0, i + 1) }).sets.at(-1), p = P[i];
      return `<li><span><b>${last[0]}:${last[1]}</b> ${esc(n[p.w])} pontja${p.src === "camera" ? ", kamera" : ""}${p.sure ? "" : ' <span class="q">jóváhagyásra vár</span>'}</span>${canEdit ? `<span class="row">
        <button class="btn" data-op="fix" data-i="${i}" data-w="${other(p.w)}" ${off()} aria-label="${last[0]}:${last[1]}, a pont ${esc(n[other(p.w)])} pontja volt">Másiké</button>
        <button class="btn" data-op="remove" data-i="${i}" ${off()} aria-label="${last[0]}:${last[1]}, a pont törlése">Törlés</button></span>` : ""}</li>`;
    }).join("")}</ul>${idx.length < P.length ? `<button class="btn" data-all>Mind a ${P.length} pont</button>` : ""}</section>`;
  }
  if (!canEdit) h += `<p>Csak nézed az állást. Pontozáshoz <a href="/belepes.html" style="color:inherit">lépj be</a>.</p>`;
  $("rest").innerHTML = h;
}
function stats(live, n) {
  if (!live.points.length) return "";
  const s = matchStats(live, rallies), row = (t, f) => `<tr><th scope="row">${t}</th><td>${f(s.h)}</td><td>${f(s.a)}</td></tr>`;
  const map = (w) => `<figure><svg viewBox="0 0 153 137" role="img" aria-label="${esc(n[w])} becsapódásai az ellenfél térfelén"><rect width="153" height="137" rx="3" fill="var(--table)"/><path d="M76.5 0V137" stroke="#fff" stroke-width=".8"/><path d="M0 136H153" stroke="#fff" stroke-width="3" stroke-dasharray="4 3"/>${s[w].lands.map((l) => `<circle cx="${(l.across * 153).toFixed(1)}" cy="${((1 - l.depth) * 137).toFixed(1)}" r="4" fill="var(--ball)" fill-opacity=".8"/>`).join("")}</svg><figcaption>${esc(n[w])}</figcaption></figure>`;
  const won = (o, k, m) => (o[m] ? `${o[k]}/${o[m]} (${num(o[k] / o[m] * 100)}%)` : "–");
  let h = `<section class="card"><h2>Statisztika</h2><div style="overflow-x:auto"><table><tr><th scope="row"></th><th scope="col">${esc(n.h)}</th><th scope="col">${esc(n.a)}</th></tr>
    ${row("Megnyert pont", (o) => o.points)}${row("Saját adogatásból nyert", (o) => won(o, "serveWon", "serves"))}`;
  if (!s.seen) return h + `</table></div><p>A sebesség, az ütések és a becsapódások akkor jelennek meg, ha a kamera figyel.</p></section>`;
  h += row("Leggyorsabb ütés, becslés", (o) => (o.max == null ? "–" : `${num(o.max)} km/h`)) + row("Átlagos sebesség, becslés", (o) => (o.avg == null ? "–" : `${num(o.avg)} km/h`))
    + row("Ütések", (o) => o.shots) + row("Tenyeres / fonák, becslés", (o) => (o.fh + o.bh ? `${o.fh} / ${o.bh}` : "–"))
    + Object.entries(KINDS).map(([k, t]) => row(t + ", becslés", (o) => o.kinds[k] ?? 0)).join("");
  return h + `</table></div><p>${s.seen} labdamenet a kamerától, átlagosan ${num(s.avgShots, 1)} ütés és ${num(s.avgDur, 1)} mp. A leghosszabb ${s.longest} ütés.</p>
    <h2>Hová ment a labda</h2><p>Az ütő játékos szemszögéből, alul a háló.</p><div class="maps">${map("h")}${map("a")}</div></section>`;
}
function filmCard(live) {
  if (!canEdit || !live.points.some((p) => p.clip)) return "";
  const f = film ?? { state: "none" }, again = `<button class="btn ${f.state === "ready" ? "" : "solid"}" data-film ${off()}>${f.state === "ready" ? "Újra elkészítem" : "Meccsvideó készítése"}</button>`;
  return `<section class="card"><h2>Meccsvideó YouTube-ra</h2>${f.state === "working" ? `<p>Készül: ${f.done}/${f.total} rész</p><progress max="${f.total}" value="${f.done}"></progress>`
    : f.state === "ready" ? `<div class="row"><a class="btn solid" href="/_film/${esc(f.file)}" download>Videó letöltése</a><a class="btn" href="https://www.youtube.com/upload" target="_blank" rel="noopener">YouTube megnyitása</a>${again}</div>
      <label>Cím<textarea rows="2" readonly>${esc(f.title)}</textarea></label><label>Leírás<textarea rows="6" readonly>${esc(f.description)}</textarea></label><p>Feltöltés előtt kérd el a játékosok hozzájárulását.</p>`
    : `<p>Csak a labdamenetek, az állással a sarokban.${f.error ? ` <span class="q">${esc(f.error)}</span>` : ""}</p><div class="row">${again}</div>`}</section>`;
}

/* ---------- műveletek ---------- */
async function act(f) {
  busy = true; error = ""; render();
  try { await f(); } catch (x) { error = "Nem rögzítettem: " + x.code + "."; }
  busy = false; render();
}
$("app").addEventListener("click", (e) => {
  const t = e.target.closest("button");
  if (!t || busy) return;
  const d = t.dataset;
  if (d.pick) { key = d.pick; sessionStorage.setItem("pongo-m-" + id, key); error = ""; showAll = false; film = null; pick = { first: null, left: "h" }; load(); return render(); }
  if ("all" in d) { showAll = true; return render(); }
  if (d.firstPick) { pick.first = d.firstPick; return render(); }
  if (d.leftPick) { pick.left = d.leftPick; return render(); }
  if ("begin" in d) return act(() => pongo.live(id, { op: "start", match: key, ...pick }));
  if ("follow" in d) return act(() => pongo.send("POST", "/api/active", { round: id, match: key }));
  if ("film" in d) return act(async () => { film = await pongo.send("POST", "/api/film", { round: id, match: key }); watchFilm(); });
  if (!d.op) return;
  // n: ennyi pontot látott, aki koppintott. Ha közben más is írt, a szerver elutasítja, így nem lesz dupla pont.
  act(() => pongo.live(id, { op: d.op, match: key, w: d.w ?? null, first: d.first, left: d.left, rally: d.rally, i: d.i && +d.i, n: round.live?.[key]?.points.length, src: "tap" }));
});
// a labdamenetek adatai nincsenek az élő csatornán, csak akkor kérjük le őket, ha új érkezett
async function load() {
  const l = round?.live?.[key], sig = key + JSON.stringify([...(l?.points ?? []), ...(l?.ask ?? [])].filter((p) => p.rally).map((p) => [p.rally, p.clip]));
  if (sig === ralliesOf) return;
  ralliesOf = sig;
  const k = key, q = `round=${encodeURIComponent(id)}&match=${k}`;
  try {
    const got = l ? await pongo.send("GET", "/api/rallies?" + q) : {};
    if (k !== key) return;
    rallies = got;
    if (canEdit && film === null && l) { film = await pongo.send("GET", "/api/film?" + q); if (film.state === "working") watchFilm(); }
  } catch { ralliesOf = ""; }
  render();
}
async function watchFilm() {
  const k = key;
  while (k === key && film?.state === "working") {
    await new Promise((r) => setTimeout(r, 1500));
    const f = await pongo.send("GET", `/api/film?round=${encodeURIComponent(id)}&match=${k}`).catch(() => film);
    if (k === key) { film = f; render(); }
  }
}
pongo.onState((s) => {
  round = s.rounds.find((r) => r.id === id) ?? null; active = s.active;
  if (s.camera !== camera) { camera = s.camera; seenCam = Date.now(); }
  render(); load();
});
setInterval(() => { const el = document.querySelector(".cam"); if (el && round) el.outerHTML = camLine(); }, 5000);
addEventListener("hashchange", () => location.reload());
// eredményjelzőként ne sötétüljön el a képernyő
const awake = () => { if (!document.hidden) navigator.wakeLock?.request("screen").catch(() => {}); };
document.addEventListener("visibilitychange", awake);
awake();
