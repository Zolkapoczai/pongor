// Mérkőzés elemzése. Cím: /elemzes.html#<forduló>/<mérkőzés>/<fül>. Futó meccsnél is él, minden új pontnál frissül.
import { analyse } from "/js/analysis.js";
import { donut, heat, line, onTable } from "/js/charts.js";
import { mount } from "/js/player.js";
import { adviceHtml, flowHtml, landsHtml, NO_CAMERA, pointsHtml, shotsHtml } from "/js/report.js";
import { formatText, names, score } from "/js/rules.js";
import { num } from "/js/stats.js";
import { avatar, day, esc, ico, mean, res } from "/js/ui.js";

const $ = (id) => document.getElementById(id);
const TABS = [["osszegzes", "Összegzés"], ["labdamenetek", "Labdamenetek"], ["utesek", "Ütések"], ["video", "Videó"]];
let [id, key, tab] = location.hash.slice(1).split("/");
const canEdit = (await pongo.me()).edit;
let round = null, rallies = {}, got = "", failed = false, film = null, error = "", playing = null;

const live = () => round?.live?.[key];
const nm = () => { const n = names(round, key); return { h: n.h.join(" / "), a: n.a.join(" / ") }; };

function render() {
  if (!TABS.some(([k]) => k === tab)) tab = "osszegzes";
  $("ful").innerHTML = TABS.map(([k, t]) => `<a href="#${esc(id)}/${esc(key ?? "")}/${k}" ${k === tab ? 'aria-current="page"' : ""}>${t}</a>`).join("");
  if (!round) return void ($("ki").innerHTML = `<h1>Ez a meccs nem található, lehet, hogy törölték.</h1><div class="sor"><a class="btn" href="/meccsek.html">Vissza a meccsekhez</a></div>`);
  if (!live()?.points.length) return void ($("ki").innerHTML = `<h1>Ehhez a mérkőzéshez még nincs elemzés</h1><p>Elemzés az élőben vezetett pontokból készül, a papírról beírt eredményből nem.</p><div class="sor"><a class="btn fo" href="${round.source === "single" ? "/elo.html#" + esc(id) : "/naplo.html#fordulo-" + esc(id)}">Megnyitom a meccset</a></div>`);
  const l = live(), s = score(l), n = nm(), r = analyse(l, rallies), date = l.points[0].t;
  document.title = `${n.h} – ${n.a}: elemzés`;
  const others = Object.keys(round.live).filter((k) => round.live[k].points.length);
  const head = `<div class="cim"><div><h1>Mérkőzés elemzése</h1><p>${esc(n.h)} vs. ${esc(n.a)} · ${day(date)}${formatText(l) && ` · ${formatText(l)}`}</p></div><div class="veg">${s.winner ? "Végeredmény" : "Most, szettben"}<b>${s.wins.h} – ${s.wins.a}</b></div></div>
    ${others.length > 1 ? `<nav class="ful" aria-label="A forduló mérkőzései">${others.map((k) => `<a href="#${esc(id)}/${k}/${tab}" ${k === key ? 'aria-current="page"' : ""}>${k === "P" ? "Páros" : k + "."}</a>`).join("")}</nav>` : ""}`;
  const keep = tab === "video" && $("lejatszo") && $("ki").dataset.at === [id, key].join(); // a futó videót az új pont ne indítsa újra
  if (keep) return void ($("film").innerHTML = filmHtml(l));
  $("ki").dataset.at = [id, key].join();
  $("ki").innerHTML = head + (failed ? '<p class="hiba" role="alert">A kamera adatait nem sikerült betölteni, az ütések és a sebesség hiányozhat.</p>' : "") + { osszegzes: summary, labdamenetek: rows, utesek: shots, video: videos }[tab](r, n, s, l);
  if (tab === "video") playing = null;
}

/* ---------- Összegzés ---------- */
function summary(r, n, s) {
  // a képhez hasonlóan a pontok sárgák, a nyerő ütésnél az kap sárgát, akinek több van
  const best = Math.max(r.h.winners, r.a.winners);
  const mark = (w, cls) => `<tr class="${cls}"><th scope="row"><span>${avatar(n[w])}${esc(n[w])}</span></th><td class="arany">${r[w].points}</td>${r.seen ? `<td class="${r[w].winners === best ? "arany" : ""}">${r[w].winners}</td><td>${r[w].errors}</td><td>${r[w].wonFor.length ? num(mean(r[w].wonFor), 1) + " s" : "–"}</td>` : "<td>–</td><td>–</td><td>–</td>"}</tr>`;
  const table = `<table class="adat fo4"><tr><th scope="col"><span class="rejtett">Játékos</span></th><th scope="col">Pontok</th><th scope="col">Nyerő ütés</th><th scope="col">Hiba</th><th scope="col">Átlagos rally</th></tr>${mark("h", "bal")}${mark("a", "jobb")}</table>`;
  const note = r.seen ? `A nyerő ütés, a hiba, az ütésfajta, a becsapódás és a sebesség a kamera becslése. Átlagos rally: a játékos által megnyert labdamenetek átlagos hossza. A térkép jobb felén ${esc(n.h)}, a bal felén ${esc(n.a)} ütései pattantak. A tempó egy pontja egy vagy több egymás utáni labdamenet átlaga, a két játékos együtt, adogatás nélkül.` : NO_CAMERA;
  return table + (r.seen ? `<div class="negyed">${share(r.h, r.a)}${map(r, n)}</div>${tempo(r, n)}` : "") + `<p class="apro">${s.winner ? "" : "A meccs még tart, a számok minden ponttal frissülnek. "}${note}</p><h2>${s.winner ? "Ezt vidd magaddal a következő meccsre" : "Eddigi tanácsok"}</h2>` + adviceHtml(r, n);
}
function share(...who) {
  const sum = (f) => who.reduce((a, o) => a + f(o), 0), fh = sum((o) => o.fh), bh = sum((o) => o.bh), all = sum((o) => o.shots);
  return `<section class="panel"><h2>Ütéseloszlás</h2>${donut([{ label: "Tenyeres", n: fh, color: "var(--pongo-yellow)" }, { label: "Fonák", n: bh, color: "var(--pongo-lila)" }, { label: "Egyéb", n: all - fh - bh, color: "var(--pongo-egyeb)" }], "ütés")}</section>`;
}
const map = (r, n) => `<section class="panel"><h2>Becsapódási térkép</h2>${r.h.lands.length + r.a.lands.length ? `${heat(onTable(r.h.lands, r.a.lands), `Becsapódások az asztalon: ${n.a} ${r.a.lands.length}, ${n.h} ${r.h.lands.length} ütése`)}` : '<p class="halk">Ezen a meccsen nem látott pattanást a kamera.</p>'}</section>`;
function tempo(r, n) {
  const pts = r.flow.flatMap((f) => { const v = (rallies[f.rally]?.shots ?? []).filter((x) => x.speed != null && x.kind !== "serve").map((x) => x.speed); return v.length ? [{ v: mean(v), title: `${f.set + 1}. szett, ${res(...f.score)}: ${num(mean(v))} km/h` }] : []; });
  const max = Math.max(r.h.max ?? 0, r.a.max ?? 0), timed = r.h.timed + r.a.timed, avg = timed ? ((r.h.avg ?? 0) * r.h.timed + (r.a.avg ?? 0) * r.a.timed) / timed : null;
  if (!pts.length) return "";
  // sok labdamenetnél néhányat egy ponttá átlagol, különben a görbe olvashatatlanul ugrál
  const size = Math.ceil(pts.length / 24), few = size < 2 ? pts : Array.from({ length: Math.ceil(pts.length / size) }, (_, i) => { const g = pts.slice(i * size, (i + 1) * size), v = mean(g.map((p) => p.v)); return { v, title: `${g[0].title.split(":")[0]} és a következők átlaga: ${num(v)} km/h` }; });
  return `<section class="panel"><div class="tempo"><div class="panel-bal"><h2>Tempó (ütési sebesség)</h2>${line(few, { label: `Átlagos ütési sebesség labdamenetenként, ${n.h} és ${n.a} együtt, km/h` })}</div>
    <dl><div>${ico("villam")}<dt>Max. sebesség</dt><dd>${num(max, 1)} <small>km/h</small></dd></div><div>${ico("meres")}<dt>Átlagsebesség</dt><dd>${num(avg, 1)} <small>km/h</small></dd></div></dl></div></section>`;
}

/* ---------- Labdamenetek ---------- */
function rows(r, n, s, l) {
  const list = r.flow.map((f, i) => {
    const x = rallies[f.rally], p = l.points[i];
    return `<li><b>${res(...f.score)}</b><span>${esc(n[f.w])} pontja${p.sure ? "" : ", jóváhagyásra vár"}<span class="rejtett">, ${f.set + 1}. szett</span></span><span class="k">${x ? `${num(x.dur, 1)} mp, ${x.shots.length} ütés` : "kézzel rögzítve"}</span>${x?.clips.length ? `<a class="ikon" href="#${esc(id)}/${key}/video" data-play="${f.rally}" aria-label="${f.set + 1}. szett, ${res(...f.score)}: videó">${ico("indit")}</a>` : "<span></span>"}</li>`;
  });
  return flowHtml(r, n) + pointsHtml(r, n) + `<section class="panel"><h2>Minden labdamenet</h2><ul class="menetek">${list.reverse().join("")}</ul></section>`;
}

/* ---------- Ütések ---------- */
function shots(r, n) {
  if (!r.seen) return `<section class="panel"><h2>Nincs adat az ütésekről</h2><p>${NO_CAMERA}</p></section>`;
  return `<div class="ket">${["h", "a"].map((w) => share(r[w]).replace("Ütéseloszlás", () => esc(n[w]))).join("")}</div><p class="apro">Egyéb: a kamera nem látta, tenyeres volt-e vagy fonák.</p>${shotsHtml(r, n)}${landsHtml(r, n)}`;
}

/* ---------- Videó: a labdamenetek klipjei és a letölthető meccsvideó, csak belépve ---------- */
let wanted = null; // ezt a labdamenetet kérte a Labdamenetek fül
function videos(r, n) {
  if (!canEdit) return `<section class="panel"><h2>A videó csak belépve látható</h2><p>A labdamenetek felvételeit csak a szerkesztők nézhetik meg.</p><div class="sor"><a class="btn fo" href="/belepes.html">Belépés</a></div></section>`;
  const with_ = r.flow.filter((f) => rallies[f.rally]?.clips.length);
  if (!with_.length) return `<section class="panel"><h2>Ehhez a meccshez nincs videó</h2><p>Videó akkor készül, ha meccs közben egy telefon kameraként figyel.</p><div class="sor"><a class="btn" href="/kamera.html">${ico("kamera")}Kamera</a></div></section>`;
  const first = with_.some((f) => f.rally === wanted) ? wanted : with_[0].rally;
  queueMicrotask(() => play(first));
  return `<div class="videok"><div id="lejatszo"></div><section class="panel"><h2>Labdamenetek videói</h2><ul class="menetek">${with_.map((f) => `<li><b>${res(...f.score)}</b><span>${esc(n[f.w])} pontja</span><span class="k">${f.set + 1}. szett, ${num(rallies[f.rally].dur, 1)} mp</span><button class="ikon" data-clip="${f.rally}" aria-pressed="false" aria-label="${f.set + 1}. szett, ${res(...f.score)} lejátszása">${ico("indit")}</button></li>`).join("")}</ul></section></div><div id="film">${filmHtml(live())}</div>`;
}
function play(rally) {
  if (!$("lejatszo") || playing === rally) return;
  playing = rally; wanted = null;
  mount($("lejatszo"), rallies[rally]);
  document.querySelectorAll("[data-clip]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.clip === rally));
}
function filmHtml(l) {
  if (!l.points.some((p) => p.clip)) return "";
  const f = film ?? { state: "none" }, again = `<button class="btn ${f.state === "ready" ? "" : "fo"}" data-film>${f.state === "ready" ? "Újra elkészítem" : "Meccsvideó készítése"}</button>`, bad = error || f.error;
  return `<section class="panel"><h2>Meccsvideó YouTube-ra</h2>${f.state === "working" ? `<p>Készül: ${f.done}/${f.total} rész</p><progress max="${f.total}" value="${f.done}"></progress>`
    : f.state === "ready" ? `<div class="sor"><a class="btn fo" href="/_film/${esc(f.file)}" download>Videó letöltése</a><a class="btn" href="https://www.youtube.com/upload" target="_blank" rel="noopener">YouTube megnyitása</a>${again}</div>
      <label class="mezo">Cím<textarea rows="2" readonly>${esc(f.title)}</textarea></label><label class="mezo">Leírás<textarea rows="6" readonly>${esc(f.description)}</textarea></label><p>Feltöltés előtt kérd el a játékosok hozzájárulását.</p>`
    : `<p>Csak a labdamenetek, az állással a sarokban.</p>${bad ? `<p class="hiba" role="alert">${esc(bad)}</p>` : ""}<div class="sor">${again}</div>`}</section>`;
}
const drawFilm = () => { if ($("film")) $("film").innerHTML = filmHtml(live()); };
async function watchFilm() {
  const at = id + key;
  while (at === id + key && film?.state === "working") {
    await new Promise((r) => setTimeout(r, 1500));
    const f = await pongo.send("GET", `/api/film?round=${encodeURIComponent(id)}&match=${key}`).catch(() => film);
    if (at === id + key) { film = f; drawFilm(); }
  }
}
$("ki").addEventListener("click", async (e) => {
  const p = e.target.closest("[data-play]"), c = e.target.closest("[data-clip]");
  if (p) wanted = p.dataset.play;
  if (c) { play(c.dataset.clip); $("lejatszo").scrollIntoView({ block: "nearest" }); }
  if (!e.target.closest("[data-film]")) return;
  error = "";
  try { film = await pongo.send("POST", "/api/film", { round: id, match: key }); } catch (x) { error = x.code + "."; }
  drawFilm(); watchFilm();
});

/* ---------- adatok ---------- */
async function load() {
  const l = live(), sig = id + key + JSON.stringify((l?.points ?? []).filter((p) => p.rally).map((p) => [p.rally, p.clip]));
  if (!l || sig === got) return;
  got = sig;
  const q = `round=${encodeURIComponent(id)}&match=${key}`;
  try {
    const d = await pongo.send("GET", "/api/rallies?" + q);
    if (sig !== got) return;
    rallies = d; failed = false;
    if (canEdit && film === null) { film = await pongo.send("GET", "/api/film?" + q); if (film.state === "working") watchFilm(); }
  } catch { got = ""; failed = true; }
  if (tab === "video" && $("lejatszo")) $("ki").dataset.at = ""; // új klip érkezett, a lista is frissül
  render();
}
let state = null;
function update() {
  round = state.rounds.find((r) => r.id === id) ?? null;
  if (round && !round.live?.[key]) key = sessionStorage.getItem("pongo-m-" + id) ?? Object.keys(round.live ?? {}).find((k) => round.live[k].points.length);
  // amíg a kamera adatai úton vannak, ne azt írja, hogy nem figyelt kamera
  if (got || !live()?.points.some((p) => p.rally)) render();
  load();
}
pongo.onState((s) => { state = s; update(); });
addEventListener("hashchange", () => {
  const was = id + key; [id, key, tab] = location.hash.slice(1).split("/");
  if (was !== id + key) { rallies = {}; film = null; got = ""; }
  $("ki").dataset.at = ""; if (state) update(); scrollTo(0, 0);
});
