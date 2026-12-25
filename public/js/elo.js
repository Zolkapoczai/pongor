// Élő pontozás és pont jóváhagyás: laptopon, táblagépen vagy másik telefonon. Belépés nélkül csak nézni lehet.
// Cím: /elo.html#<forduló> az állás, /elo.html#<forduló>/jovahagyas a függő pontok.
import { analyse } from "/js/analysis.js";
import { mount } from "/js/player.js";
import { adviceHtml } from "/js/report.js";
import { format, formatText, MATCHES, names, NEEDS, POINTS, score } from "/js/rules.js";
import { num } from "/js/stats.js";
import { avatar, clock, day, esc, flag, home, ico, other, res } from "/js/ui.js";

const $ = (id) => document.getElementById(id);
const [id] = location.hash.slice(1).split("/");
const approving = () => location.hash.endsWith("/jovahagyas");
const canEdit = (await pongo.me()).edit;
let round = null, active = null, camera = null, seenCam = 0, key = sessionStorage.getItem("pongo-m-" + id), busy = false, error = "", info = "", showAll = false;
let pick = { first: null, left: "h" }, rallies = {}, ralliesOf = "", reviewing = null, clip = null, shown = "", bump = { w: null, at: 0 };

const holder = (k) => (k === "P" ? round.dbl : round.sg.find((m) => String(m.no) === k));
// kézzel beírt eredmény csak csapatmeccsen van, ott a szett mindig 11 pontig megy
const plain = (sets) => ({ h: sets.filter((s) => s[0] >= 11 && s[0] - s[1] >= 2).length, a: sets.filter((s) => s[1] >= 11 && s[1] - s[0] >= 2).length });
const label = (k) => (k === "P" ? "Páros" : k + ". mérkőzés");
const off = () => (busy ? "disabled" : "");
const SIDE = { h: "bal", a: "jobb" };
const CAM = { watching: ["jo", "figyel"], slow: ["varo", "figyel, de lassú a telefon, pontok kimaradhatnak"], idle: ["varo", "indításra vár"], corners: ["varo", "sarkok beállítása"], "no-table": ["rossz", "nem látja az asztalt"], unstable: ["rossz", "mozog a kép"], dark: ["rossz", "túl sötét a kép"] };

function nm() { const n = names(round, key); return { h: n.h.join(" / ") || "Hazai", a: n.a.join(" / ") || "Vendég" }; }
function camLine() {
  const on = camera && Date.now() - seenCam < 15000, [cls, text] = on ? CAM[camera.state] ?? ["varo", camera.state] : ["rossz", "nincs csatlakoztatva"];
  const slow = on && camera.state === "watching" && camera.fps != null && camera.fps < 25, c = slow ? "varo" : cls;
  return `<span class="allapot ${c}" id="cam">${ico({ jo: "pipa", varo: "ora", rossz: "x" }[c])}<span>Kamera: ${esc(text)}${on && camera.fps != null ? `, ${Math.round(camera.fps)} kép/mp${slow ? " (kevés, több fény segíthet)" : ""}` : ""}${on || !canEdit ? "" : ` <a href="/kamera.html">Ez a telefon legyen a kamera</a>`}</span></span>`;
}
const pending = (live) => [...(live?.points ?? []).map((p, i) => ({ ...p, i })).filter((p) => !p.sure), ...(live?.ask ?? []).map((q) => ({ ...q, ask: true }))].sort((a, b) => a.t.localeCompare(b.t));
const upTo = (live, i) => score({ ...live, points: live.points.slice(0, i + 1) }).sets.at(-1);
const team = (w) => (round.source === "single" ? "" : w === "h" ? round.home : round.away);

/* ---------- az oldal ---------- */
function render() {
  if (!round) { $("cimke").innerHTML = ""; $("top").innerHTML = `<h1>Ez a meccs nem található, lehet, hogy törölték.</h1><div class="sor"><a class="btn" href="/meccsek.html">Vissza a meccsekhez</a></div>`; $("review").innerHTML = $("rest").innerHTML = ""; $("ora").hidden = true; return; }
  const single = round.source === "single"; // önálló meccs: nincs csapateredmény és mérkőzésválasztó
  if (single) key = "1";
  const wins = MATCHES.map((m) => plain(holder(m.key).sets));
  if (!key) key = active?.round === id ? active.match : MATCHES[Math.max(0, wins.findIndex((w) => w.h < 3 && w.a < 3))].key;
  const live = round.live?.[key], sets = holder(key).sets, n = nm();
  const s = live ? score(live) : { cur: null, server: null, event: null, winner: null, extra: 0, wins: plain(sets), sets };
  document.title = `${s.winner ? `${res(s.wins.h, s.wins.a)} ` : s.cur ? res(...s.cur) + " " : ""}${n.h} – ${n.a}`;
  const review = approving() && canEdit && live;
  $("vissza").href = review ? "#" + id : single ? "/meccsek.html" : "/naplo.html#fordulo-" + id;
  $("cimke").innerHTML = review ? "<h1>Pont jóváhagyás</h1>" : `${live && !s.winner ? '<span class="elo">ÉLŐ MÉRKŐZÉS</span>' : `<span class="elo nyugi">${s.winner || sets.length ? "BEFEJEZETT" : "NEM INDULT EL"}</span>`}<span>Asztal 1 · ${single ? formatText(live) || "Egyéni meccs" : "Csapatmeccs"}</span>`;
  $("beall").hidden = !canEdit || !live || !!review;
  $("ora").hidden = !!review;
  tick();
  if (review) { $("top").innerHTML = alerts(s); $("rest").innerHTML = ""; renderReview(live, n); return; }
  $("review").innerHTML = ""; reviewing = null;
  renderScore(live, s, n, wins, single);
  renderRest(live, s, sets, n);
  renderSettings(live, n);
}
const alerts = () => `<div role="alert">${error ? `<div class="uzenet rossz">${esc(error)}</div>` : ""}</div>`;

/* ---------- élő pontozás ---------- */
function renderScore(live, s, n, wins, single) {
  // csak az a szám mozdul, amelyik most nőtt, az újrarajzolás önmagában nem mozgat semmit
  const total = live ? live.points.length : 0, [was, wasTotal] = shown.split("|");
  if (was === key && total === +wasTotal + 1) bump = { w: live.points.at(-1).w, at: Date.now() };
  if (was !== key || total !== +wasTotal) info = "";
  const fresh = Date.now() - bump.at < 300 ? bump.w : null; // egy pont több kirajzolással jár
  shown = key + "|" + total;
  const running = s.cur && !s.winner, done = s.sets.slice(0, s.wins.h + s.wins.a), tap = canEdit && live && !s.winner;
  const side = (w) => {
    const tag = tap ? "button" : "div", serve = s.server === w ? '<span class="adogat" title="Ő adogat"><span class="rejtett">adogat</span></span>' : "";
    return `<${tag} class="oldal ${SIDE[w]}" ${tap ? `data-op="point" data-w="${w}" ${off()} aria-label="Pont: ${esc(n[w])}"` : ""}>${avatar(n[w])}
      <span class="nm">${esc(n[w])}${home(n[w], team(w) === n[w] ? "" : team(w))}</span>
      <span class="szam"><b class="${fresh === w ? "uj" : ""}">${running ? s.cur[w === "h" ? 0 : 1] : s.wins[w]}</b></span>${serve}</${tag}>`;
  };
  const mid = running ? `<span>${done.length + 1}. szett</span><b>${s.wins.h} – ${s.wins.a}</b>${done.length && done.length < 5 ? `<small>(${done.map((q) => `<span>${res(...q)}</span>`).join(", ")})</small>` : ""}` : `<span>${s.winner ? "Végeredmény" : "nyert szett"}</span>`;
  const { need, half } = format(live ?? undefined), cols = Array.from({ length: 2 * need - 1 }, (_, k) => k);
  const event = { set: "Vége a szettnek. Térfélcsere.", ends: `${need > 1 ? "Döntő szett, " : ""}${half} pont: térfélcsere.` }[s.event], P = live?.points ?? [];
  const row = (w, i) => `<tr class="${SIDE[w]}"><th scope="row"><span>${flag(n[w])}${esc(n[w])}</span></th>${cols.map((k) => { const q = s.sets[k], cur = running && k === done.length; return `<td class="${cur ? "most" : q ? "" : "ures"} ${q && !cur && q[i] > q[1 - i] ? "nyert" : ""}">${q ? q[i] : cur ? 0 : "–"}</td>`; }).join("")}</tr>`;
  const wait = canEdit ? pending(live) : [], p = wait[0];
  $("top").innerHTML = `<h1 class="rejtett">${esc(n.h)} – ${esc(n.a)}</h1>
    <section class="allas ${s.winner ? "zart" : ""}" aria-label="Állás">${side("h")}${side("a")}<div class="kozep">${mid}</div></section>
    ${tap ? `<div class="gombsor"><button class="btn fo" data-op="point" data-w="h" ${off()}>${ico("plusz")}Pont (bal)</button><button class="btn" data-op="remove" data-i="${P.length - 1}" ${P.length && !busy ? "" : "disabled"}>${ico("undo")}Visszavonás</button>
      <button class="btn" data-setend>${ico("zaszlo")}Szett vége</button><button class="btn feher" data-op="point" data-w="a" ${off()}>${ico("plusz")}Pont (jobb)</button></div>` : ""}
    <div role="status">${event ? `<div class="uzenet">${event}</div>` : info ? `<div class="uzenet">${esc(info)}</div>` : ""}</div>${alerts()}
    ${p ? `<section class="panel varakozo" aria-label="Jóváhagyásra vár"><p><b>${wait.length} pont vár jóváhagyásra</b>${question(live, p, n)}</p><div class="sor">${p.ask || p.weak ? "" : `<button class="btn" data-op="fix" data-i="${p.i}" data-w="${p.w}" ${off()}>${ico("pipa")}Jó így</button>`}<a class="btn fo" href="#${id}/jovahagyas">Megnézem</a></div></section>` : ""}
    ${s.extra ? `<div class="uzenet figy">${s.extra} pont a mérkőzés vége után szerepel, ezek nem számítanak. A pontlistában törölhetők.</div>` : ""}
    ${live || s.sets.length ? `<section class="panel tabla"><table class="adat szettek"><tr><th scope="col">Szettek</th>${cols.map((k) => `<th scope="col">${k + 1}</th>`).join("")}</tr>${row("h", 0)}${row("a", 1)}</table></section>` : ""}
    ${single ? "" : `<p class="csapat">${esc(round.home)} <b aria-label="Csapateredmény">${wins.filter((w) => w.h === 3).length} – ${wins.filter((w) => w.a === 3).length}</b> ${esc(round.away)}<span class="apro">${round.no ? esc(round.no) + ". forduló, " : ""}${label(key)}</span></p>
    <nav class="valaszto" aria-label="Mérkőzés választása">${MATCHES.map((m, i) => `<button data-pick="${m.key}" aria-pressed="${m.key === key}" aria-label="${label(m.key)}">${m.key}<small>${holder(m.key).sets.length ? res(wins[i].h, wins[i].a) : "–"}</small></button>`).join("")}</nav>`}`;
}
function question(live, p, n) {
  if (p.ask) return "A gép nem tudja eldönteni. Kié a pont?";
  return `A gép szerint ${esc(n[p.w])} pontja${p.weak ? ", de bizonytalan" : ""}. Így ${res(...upTo(live, p.i))}.`;
}

/* ---------- jóváhagyás: mindig a legrégebbi függő labdamenet ---------- */
function renderReview(live, n) {
  const list = pending(live), p = list[0], box = $("review");
  if (!p) { box.innerHTML = `<section class="panel"><h2>Nincs több függő pont</h2><p>Minden labdamenetről döntöttél.</p><div class="sor"><a class="btn fo" href="#${id}">Vissza az álláshoz</a></div></section>`; reviewing = clip = null; return; }
  // a videó csak akkor cserélődik, ha másik labdamenet jön, különben minden pontnál újraindulna
  const r = rallies[p.rally], tag = [p.rally ?? p.i, key, !!r?.clips?.length].join();
  if (reviewing !== tag) {
    reviewing = tag; clip = null;
    box.innerHTML = `<div class="jova"><div id="rv-video"></div><div><section class="panel"><h2>Esemény észlelve</h2><ul class="esemeny" id="rv-lista"></ul></section><p id="rv-t" role="status"></p></div></div><section class="dontes" id="rv-b" aria-label="Döntés"></section>`;
    if (r?.clips?.length) clip = mount($("rv-video"), r);
    else $("rv-video").innerHTML = `<div class="nincsklip">${ico("kamera")}<p>${p.rally ? "A klip még töltődik." : "Ehhez a ponthoz nincs videó."}</p></div>`;
  }
  // a hiba kérdése: aki utoljára ért a labdához, elvesztette-e a pontot
  const last = r?.shots.at(-1), winner = p.ask ? null : p.side, fault = !last || !winner ? null : last.side !== winner;
  const item = (icon, text, cls = "") => `<li class="${cls}">${ico(icon)}<span>${text}</span></li>`;
  $("rv-lista").innerHTML = item("uto", "Labdamenet vége")
    + item(r?.bounces.length ? "pipa" : "x", `Asztal érintés: ${r ? (r.bounces.length ? "Igen" : "Nem") : "nincs adat"}`, r?.bounces.length ? "jo" : "")
    + item("x", `Hiba: ${fault === null ? "nem dönthető el" : fault ? "Igen" : "Nem"}`)
    + item("plusz", p.ask ? "Javaslat: nincs, döntsd el" : `Javaslat: Pont (${SIDE[p.w]})${p.weak ? ", bizonytalan" : ""}`);
  $("rv-t").innerHTML = `<b>Jóváhagyásra vár: ${list.length}</b>${question(live, p, n)}${r ? ` <span class="halk">${num(r.dur, 1)} mp, ${r.shots.length} ütés. A felismerés becslés.</span>` : ""}`;
  const lead = p.ask || p.weak ? null : p.w; // bizonytalan javaslatnál egyik játékos sincs előre kijelölve
  const to = (w, text) => `<button class="btn ${lead === w ? (w === "h" ? "fo" : "feher") : ""}" ${p.ask ? `data-op="answer" data-rally="${p.rally}"` : `data-op="fix" data-i="${p.i}"`} data-w="${w}" title="${esc(n[w])}" ${off()}>${ico(lead === w ? "pipa" : "zaszlo")}${text}</button>`;
  const sure = list.filter((q) => !q.ask).length;
  $("rv-b").innerHTML = `<h2>Döntés</h2>${to("h", "Pont a bal játékosnak")}${to("a", "Pont a jobb játékosnak")}<hr><button class="btn" data-replay ${clip ? "" : "disabled"}>${ico("undo")}Újranézés</button>
    <div class="sor tovabbi"><button class="btn" ${p.ask ? `data-op="answer" data-rally="${p.rally}"` : `data-op="remove" data-i="${p.i}"`} ${off()}>${ico("x")}Nem volt pont</button>
    ${sure > 1 ? `<button class="btn" data-op="approve" ${off()}>${ico("pipa")}Mind jóváhagyása (${sure})</button>` : ""}</div>`;
}

/* ---------- az állás alatt ---------- */
function renderRest(live, s, sets, n) {
  let h = "";
  if (!live && canEdit) h += sets.length
    ? `<section class="panel"><h2>Kézzel beírt eredmény</h2><p>Ezt a mérkőzést a naplóban lehet javítani. Élőben akkor vezethető, ha ott törlöd a szettjeit.</p></section>`
    : `<section class="panel"><h2>Ki adogat először?</h2><div class="sor">${["h", "a"].map((w) => `<button class="btn ${pick.first === w ? "on" : ""}" data-first-pick="${w}" aria-pressed="${pick.first === w}">${esc(n[w])}</button>`).join("")}</div>
       <h2>Ki áll a kamera képén bal oldalon?</h2><div class="sor">${["h", "a"].map((w) => `<button class="btn ${pick.left === w ? "on" : ""}" data-left-pick="${w}" aria-pressed="${pick.left === w}">${esc(n[w])}</button>`).join("")}</div>
       <div class="sor"><button class="btn fo" data-begin ${pick.first && !busy ? "" : "disabled"}>Mérkőzés indítása</button></div></section>`;
  if (!live && !canEdit && !sets.length) h += `<p>Ez a mérkőzés még nem kezdődött el.</p>`;
  if (live) {
    const P = live.points, link = `<a class="btn ${s.winner ? "fo" : ""}" href="/elemzes.html#${id}/${key}">${ico("grafikon")}${s.winner ? "Részletes elemzés" : "Elemzés"}</a>`;
    if (s.winner) h += `<div class="vege"><h2>${esc(n[s.winner])} nyert</h2><p>Ezt vidd magaddal a következő meccsre${P.some((p) => !p.sure) ? ". Van még jóváhagyásra váró pont, a tanács változhat" : ""}.</p></div>${adviceHtml(analyse(live, rallies), n)}`;
    const mine = active?.round === id && active.match === key; // az éppen élő meccsnél a kijelző magától megy tovább a következőre
    h += `<div class="sor" style="justify-content:space-between">${s.winner ? "" : camLine()}<span class="sor"><a class="btn" href="/kijelzo.html${mine ? "" : `#${id}/${key}`}">${ico("teljes")}Eredményjelző</a>${P.length ? link : ""}</span></div>`;
    if (s.winner && canEdit) h += `<div class="sor"><button class="btn" data-op="remove" data-i="${P.length - 1}" ${off()}>${ico("undo")}Utolsó pont visszavonása</button></div>`;
    const idx = P.map((_, i) => i).reverse().slice(0, showAll ? undefined : 6);
    if (P.length) h += `<section class="panel"><h2>Pontok</h2><ul class="pontok">${idx.map((i) => {
      const last = upTo(live, i), p = P[i];
      return `<li><span><b>${res(...last)}</b> ${esc(n[p.w])} pontja${p.src === "camera" ? ", kamera" : ""}${p.sure ? "" : ' <span class="q">jóváhagyásra vár</span>'}</span>${canEdit ? `<span class="sor">
        <button class="btn" data-op="fix" data-i="${i}" data-w="${other(p.w)}" ${off()} aria-label="${res(...last)}, a pont ${esc(n[other(p.w)])} pontja volt">Másiké</button>
        <button class="btn" data-op="remove" data-i="${i}" ${off()} aria-label="${res(...last)}, a pont törlése">Törlés</button></span>` : ""}</li>`;
    }).join("")}</ul>${idx.length < P.length ? `<div class="sor"><button class="btn" data-all>Mind a ${P.length} pont</button></div>` : ""}</section>`;
  }
  if (!canEdit) h += `<p class="halk">Csak nézed az állást. Pontozáshoz <a href="/belepes.html">lépj be</a>.</p>`;
  $("rest").innerHTML = h;
}
function renderSettings(live, n) {
  if (!live) return;
  const now = format(live), group = (title, name, opts) => `<div class="valasz" role="group" aria-label="${title}"><span>${title}</span>${opts.map((v) => `<button class="btn ${v === now[name] ? "on" : ""}" data-op="start" data-${name}="${v}" aria-pressed="${v === now[name]}" ${off()}>${v}</button>`).join("")}</div>`;
  const f = other(live.first), l = other(live.left), mine = active?.round === id && active.match === key;
  $("beallitas").innerHTML = `<div class="panel" style="border:0;padding:0"><h2>Beállítások</h2>${camLine()}
    ${mine ? "" : `<button class="btn" data-follow ${off()}>A kamera ezt a mérkőzést figyelje</button>`}
    <a class="btn" href="/kamera.html">${ico("kamera")}Ez a telefon legyen a kamera</a>
    <button class="btn" data-op="start" data-first="${f}" ${off()}>${esc(n[f])} adogatott először</button>
    <button class="btn" data-op="start" data-left="${l}" ${off()}>${esc(n[l])} kezdett bal oldalon</button>
    ${round.source === "single" ? group("Nyert szettig", "need", NEEDS) + group("Egy szett, pontig", "to", POINTS) : ""}
    <form method="dialog"><button class="btn fo" style="width:100%">Kész</button></form></div>`;
}
// eltelt idő: egyéni meccsnél az indítástól, csapatmeccsnél az első ponttól; befejezett meccsnél megáll
function tick() {
  const live = round?.live?.[key], P = live?.points ?? [], from = Date.parse(round?.source === "single" ? round.savedAt : P[0]?.t);
  const end = live && score(live).winner ? Date.parse(P.at(-1).t) : Date.now(), s = (end - from) / 1000;
  $("ora").textContent = !live || !Number.isFinite(s) ? "" : s < 6 * 3600 ? clock(s) : day(from); // egy régi, félbemaradt meccsnél a dátum mond többet
}

/* ---------- műveletek ---------- */
async function act(f) {
  busy = true; error = ""; render();
  try { await f(); } catch (x) { error = "Nem rögzítettem: " + x.code + "."; }
  busy = false; render();
}
document.addEventListener("click", (e) => {
  if (e.target.closest("#beall")) return $("beallitas").showModal();
  if (e.target === $("beallitas")) return $("beallitas").close();
  const t = e.target.closest("#app button, #beallitas button");
  if (!t || busy) return;
  const d = t.dataset;
  if (d.pick) { key = d.pick; sessionStorage.setItem("pongo-m-" + id, key); error = ""; showAll = false; pick = { first: null, left: "h" }; load(); return render(); }
  if ("all" in d) { showAll = true; return render(); }
  if ("replay" in d) return clip?.replay();
  // a szett a szabály szerint magától zárul, kézzel nem lehet korábban lezárni: a gomb megmondja, hol tart
  if ("setend" in d) { const s = score(round.live[key]), [x, y] = s.cur, { to } = format(round.live[key]), most = Math.max(x, y), left = Math.max(to - most, 2 - Math.abs(x - y)); info = s.event === "set" ? "" : `A szett ${to} pontnál, legalább két pont különbséggel magától lezárul. Most ${res(x, y)}, ${x === y ? "még legalább" : "a vezetőnek még"} ${left} pont kell.`; return render(); }
  if (d.firstPick) { pick.first = d.firstPick; return render(); }
  if (d.leftPick) { pick.left = d.leftPick; return render(); }
  if ("begin" in d) return act(() => pongo.live(id, { op: "start", match: key, ...pick }));
  if ("follow" in d) return act(() => pongo.send("POST", "/api/active", { round: id, match: key }));
  if (!d.op) return;
  // n: ennyi pontot látott, aki koppintott. Ha közben más is írt, a szerver elutasítja, így nem lesz dupla pont.
  act(() => pongo.live(id, { op: d.op, match: key, w: d.w ?? null, first: d.first, left: d.left, need: d.need && +d.need, to: d.to && +d.to, rally: d.rally, i: d.i && +d.i, n: round.live?.[key]?.points.length, src: "tap" }));
});
// a labdamenetek adatai nincsenek az élő csatornán, csak akkor kérjük le őket, ha új érkezett
async function load() {
  const l = round?.live?.[key], sig = key + JSON.stringify([...(l?.points ?? []), ...(l?.ask ?? [])].filter((p) => p.rally).map((p) => [p.rally, p.clip]));
  if (sig === ralliesOf) return;
  ralliesOf = sig;
  const k = key;
  try {
    const got = l ? await pongo.send("GET", `/api/rallies?round=${encodeURIComponent(id)}&match=${k}`) : {};
    if (k !== key) return;
    rallies = got;
  } catch { ralliesOf = ""; }
  render();
}
pongo.onState((s) => {
  round = s.rounds.find((r) => r.id === id) ?? null; active = s.active;
  if (s.camera !== camera) { camera = s.camera; seenCam = Date.now(); }
  render(); load();
});
setInterval(() => { const el = $("cam"); if (el && round) el.outerHTML = camLine(); }, 5000);
setInterval(tick, 1000);
addEventListener("hashchange", () => { if (location.hash.slice(1).split("/")[0] !== id) return location.reload(); error = ""; scrollTo(0, 0); render(); });
// eredményjelzőként ne sötétüljön el a képernyő
const awake = () => { if (!document.hidden) navigator.wakeLock?.request("screen").catch(() => {}); };
document.addEventListener("visibilitychange", awake);
awake();
