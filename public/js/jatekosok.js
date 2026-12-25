// Játékosok: lista, és a #<név>/<fül> címen egy játékos profilja. Minden szám a felvett egyesekből, név szerint összesítve.
import { careers, change, index, LAST, trend } from "/js/career.js";
import { heat, line, onTable, ring } from "/js/charts.js";
import { NO_CAMERA, RALLY_ROWS, tipsHtml } from "/js/report.js";
import { recorded } from "/js/single.js";
import { CAMERA_ROWS, landMap, num, SERVE_ROW, share } from "/js/stats.js";
import { editFace } from "/js/kep.js";
import { avatar, day, esc, home, ico, res } from "/js/ui.js";

const $ = (id) => document.getElementById(id);
const TABS = [["attekintes", "Áttekintés"], ["statisztikak", "Statisztikák"], ["fejlodes", "Fejlődés"], ["videok", "Videók"], ["tanacsok", "Tanácsok"]];
const { edit } = await pongo.me();
let state = null, list = [];
const rallies = {}, got = new Map();
const at = () => { const [n, tab] = location.hash.slice(1).split("/"); return { id: decodeURIComponent(n), tab: TABS.some(([k]) => k === tab) ? tab : "attekintes" }; };
const est = '<span class="becsles">becslés</span>';

function render() {
  list = careers(state.rounds, rallies, state.aliases?.map);
  const { id, tab } = at(), p = list.find((x) => x.id === id);
  $("vissza").href = p ? "/jatekosok.html" : "/";
  $("cim").hidden = !!p;
  document.title = `${p ? p.name : "Játékosok"}: Pongo`;
  $("ki").innerHTML = p ? profile(p, tab) : (id && list.length ? '<p class="hiba">Ilyen nevű játékos nincs a felvett meccsek között.</p>' : "") + players();
}

/* ---------- lista ---------- */
function players() {
  if (!list.length) return `<p>Még nincs névvel felvett meccs. <a href="/#uj">Írd be a két nevet a Játék oldalon, és indítsd el az elsőt.</a></p>`;
  return `<div><div class="listafej jatekosok"><span>Játékos</span><span>Győzelem – vereség</span><span>Megnyert pont</span><span>Index</span></div><ul class="lista jatekosok">${list.map((p) => `<li><a class="nev" href="#${encodeURIComponent(p.id)}">${avatar(p.name)}<span>${esc(p.name)}<small>${p.team ? esc(p.team) + ", " : ""}${p.matches.length} meccs</small></span></a>
    <span class="ered">${p.won} – ${p.lost}</span><span class="apro">${share(p.points, p.played)}</span><b class="index">${index(p.matches)}</b></li>`).join("")}</ul></div>
    <p class="halk">Név szerint összesít, ezért mindig ugyanúgy írd be a nevet. A páros és a név nélkül indított oldal nem számít bele. A jóváhagyásra váró pontok igen, ezért egy javítás után a számok változhatnak.</p>`;
}

/* ---------- profil ---------- */
function profile(p, tab) {
  return `<div class="fej">${edit ? `<button class="arcgomb" data-arc aria-label="Fénykép, ország és klub beállítása" title="Fénykép, ország és klub beállítása">${avatar(p.name)}${ico("kamera")}</button>` : avatar(p.name)}<div><h1>${esc(p.name)}</h1>${home(p.name, p.team, true) || `<p class="halk">${p.won} győzelem, ${p.lost} vereség</p>`}</div>${edit ? `<a class="btn fo" href="/#uj" data-uj>${ico("plusz")}Mérkőzés hozzáadása</a>` : ""}</div>
    <nav class="ful" aria-label="Profil részei">${TABS.map(([k, t]) => `<a href="#${encodeURIComponent(p.id)}/${k}" ${k === tab ? 'aria-current="page"' : ""}>${t}</a>`).join("")}</nav>${{ attekintes: overview, statisztikak: stats, fejlodes: progress, videok: videos, tanacsok: advice }[tab](p)}`;
}
function overview(p) {
  const v = index(p.matches), d = change(p.matches), seen = p.short + p.long, pc = (n, of) => (of ? Math.round((n / of) * 100) : null);
  const bar = (label, val, unit, fill = val) => `<div><dt>${label}</dt><dd>${val === null ? "–" : `${unit === "s" ? num(val, 1) : val}${unit === "s" ? " s" : "%"}`}</dd><i style="--p:${Math.min(100, fill ?? 0)}%"></i></div>`;
  return `<div class="harom"><section class="panel"><h2>Teljesítmény index</h2>${ring(v, "Teljesítmény index")}
      ${d === null ? `<p class="valt"><small>A változás ${LAST + 1} meccstől látszik.</small></p>` : `<p class="valt ${d > 0 ? "fel" : d < 0 ? "le" : ""}">${d ? ico(d > 0 ? "fel" : "lefele") : ""}${d > 0 ? "+" : ""}${d} pont<small>(utolsó ${LAST} mérkőzés)</small></p>`}</section>
    <section class="panel"><h2>Fő mutatók <small>(átlag)</small></h2><dl class="mutatok">${bar("Nyerő ütés arány", pc(p.winners, seen), "%")}${bar("Hibaarány", pc(p.errors, seen), "%")}${bar("Átlagos rally", p.rally, "s", (p.rally ?? 0) * 10)}${bar("Adogatás eredményesség", pc(p.serveWon, p.serves), "%")}${bar("Fogadás eredményesség", pc(p.receiveWon, p.receives), "%")}</dl>${seen ? "" : `<p class="halk">${NO_CAMERA}</p>`}</section>
    <section class="panel"><h2>Fejlődési trend</h2>${chart(p)}</section></div>${personal(p)}<p class="apro">Teljesítmény index: a megnyert pontok, szettek és meccsek arányának átlaga (${p.won} győzelem, ${p.lost} vereség).${seen ? " A nyerő ütés, a hiba és a labdamenet hossza a kamera becslése." : ""}</p>${matches(p)}`;
}
function chart(p) {
  const t = trend(p.matches);
  if (t.length < 2) return '<p class="halk">Két meccstől látszik a változás.</p>';
  // sok pontnál csak annyi felirat, amennyi elfér
  const every = Math.ceil(t.length / 5), labels = t.filter((_, i) => i % every === 0 || i === t.length - 1).map((x) => x.label);
  return line(t.map((x) => ({ v: x.v, title: `${x.label}: ${x.v}${x.count > 1 ? `, ${x.count} meccs` : ""}` })), { labels: every === 1 ? labels : [t[0].label, t.at(-1).label], dots: true, label: `Teljesítmény index: ${t.map((x) => `${x.label} ${x.v}`).join(", ")}` });
}
const personal = (p) => `<section class="panel szemelyes"><h2>${ico("ember")}Személyre szabott tanácsok</h2>${tipsHtml(p.advice, p.played < 20)}</section>`;
function matches(p, only = p.matches, to = "") {
  return `<section><h2 style="margin:.4rem 0 .8rem">Meccsek</h2><ul class="lista meccsei">${only.map((m) => `<li><span class="datum">${day(m.at)}</span><a class="nev" href="/elemzes.html#${esc(m.id)}/${m.key}${to}" data-m="${esc(m.id)}" data-k="${m.key}">${avatar(m.versus, "kicsi")}<span>${esc(m.versus)}${m.done ? "" : `<small>${state.active?.round === m.id && state.active.match === m.key ? "most megy" : "félbemaradt"}</small>`}</span></a>
    <span class="ered">${res(...m.sets)}</span><span class="apro">${m.avg == null ? "" : `átlag ${num(m.avg)}, max. ${num(m.max)} km/h, becslés`}</span><span class="gombok"><a class="ikon" href="/elemzes.html#${esc(m.id)}/${m.key}${to}" data-m="${esc(m.id)}" data-k="${m.key}" aria-label="Megnyitás: ${esc(m.versus)}, ${day(m.at)}">${ico(to ? "indit" : "grafikon")}</a></span></li>`).join("")}</ul></section>`;
}
function stats(p) {
  const row = ([t, f]) => `<tr><th scope="row">${t}</th><td>${f(p)}</td></tr>`;
  const points = [["Megnyert pont", (o) => share(o.points, o.played)], SERVE_ROW, ["Fogadásból nyert", (o) => share(o.receiveWon, o.receives)], ["Szoros szettvégen nyert", (o) => share(o.tightWon, o.tight)], ...(p.seen ? RALLY_ROWS : [])];
  return `<div class="ket"><section class="panel"><h2>Pontok</h2><table class="adat">${points.map(row).join("")}</table></section><section class="panel"><h2>Ütések</h2>${p.shots ? `<table class="adat">${CAMERA_ROWS.map(row).join("")}</table>` : `<p class="halk">${NO_CAMERA}</p>`}</section></div>
    ${p.lands.length ? `<div class="ket"><section class="panel"><h2>Becsapódási térkép ${est}</h2>${heat(onTable(p.lands, []), `${p.name} ${p.lands.length} ütésének becsapódása`)}<div class="felirat"><span>Innen üt</span><span>Ide érkezik a labda</span></div></section>
    <section class="panel"><h2>Hová ment a labda ${est}</h2><div class="terkep">${landMap(p.lands, esc(p.name), "h")}</div><p class="halk">Az ütő játékos szemszögéből, alul a háló.</p></section></div>` : ""}`;
}
function progress(p) {
  const s = [...p.matches].reverse().filter((m) => m.avg != null);
  return `<section class="panel nagy"><h2>Teljesítmény index</h2>${chart(p)}<p class="halk">Havonta egy pont. Ha csak egy hónapból van adat, akkor meccsenként egy.</p></section>
    <section class="panel nagy"><h2>Átlagos ütési sebesség ${est}</h2>${s.length > 1 ? line(s.map((m) => ({ v: m.avg, title: `${day(m.at)} ${m.versus}: ${num(m.avg)} km/h` })), { labels: [day(s[0].at), day(s.at(-1).at)], dots: true, label: "Átlagos ütési sebesség meccsenként, km/h" }) : '<p class="halk">Két, kamerával felvett meccstől látszik.</p>'}</section>`;
}
function videos(p) {
  const v = p.matches.filter((m) => m.clip);
  if (!v.length) return `<section class="panel"><h2>Még nincs videó</h2><p>Videó akkor készül, ha meccs közben egy telefon kameraként figyel.</p></section>`;
  return `${edit ? "" : '<p class="halk">A felvételeket csak belépve lehet megnézni.</p>'}${matches(p, v, "/video")}`;
}
const advice = (p) => `${personal(p)}<p class="halk">Az összes felvett egyeséből számolva. Egy-egy meccs tanácsai a meccs elemzésében vannak.</p>${matches(p)}`;

$("ki").addEventListener("click", (e) => {
  const m = e.target.closest("[data-m]"), { id } = at();
  if (m) sessionStorage.setItem("pongo-m-" + m.dataset.m, m.dataset.k); // csapatmeccsnél ez a mérkőzés nyílik meg
  if (e.target.closest("[data-arc]")) editFace($("arc"), list.find((p) => p.id === id).name);
  if (e.target.closest("[data-uj]")) sessionStorage.setItem("pongo-nev", list.find((p) => p.id === id).name);
});

// a labdamenetek nincsenek az élő csatornán: csak azt a meccset kérjük le, amelyikhez új érkezett
// shortcut: meccsenként egy kérés, száz meccs fölött egyetlen összevont végpont kell
async function load(first) {
  const jobs = recorded(state.rounds).filter((x) => x.key !== "P").map(async ({ round, key }) => {
    const k = round.id + "/" + key, sig = round.live[key].points.map((p) => p.rally).filter(Boolean).join();
    if (!sig || got.get(k) === sig) return false;
    got.set(k, sig);
    try { Object.assign(rallies, await pongo.send("GET", `/api/rallies?round=${encodeURIComponent(round.id)}&match=${key}`)); return true; }
    catch (x) { got.delete(k); throw x; }
  });
  const done = await Promise.allSettled(jobs);
  $("err").hidden = !done.some((d) => d.status === "rejected");
  if (first || done.some((d) => d.value)) render();
}
// a profil az első betöltéskor megvárja a kamera adatait, a listának nincs rájuk szüksége
pongo.onState((s) => { const first = !state; state = s; if (!first || !at().id) render(); load(first); });
addEventListener("hashchange", () => { if (state) { render(); scrollTo(0, 0); } });
