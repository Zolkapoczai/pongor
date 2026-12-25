// Az elemzés megjelenítése: a meccs oldala és a nyitóoldal példája is ezt használja. n: a két név, sima szövegként.
import { CAMERA_ROWS, landMap, num, SERVE_ROW, share } from "/js/stats.js";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const ratio = (n, of) => (of ? n / of : 0);

/* ---------- rövid tanácsok, térfelenként ---------- */
export function adviceHtml(r, n) {
  const li = ({ text, why }) => `<li><b>${text}</b><small>${why}</small></li>`;
  const one = (w, cls) => {
    const { good, tips } = r[w].advice, few = r.flow.length < 20;
    return `<div class="${cls}"><h3>${esc(n[w])}</h3><ul>${good.map(li).join("")}${tips.map(li).join("")
      || `<li>${few ? "Ennyi pontból még nem lehet tanácsot adni." : good.length ? "Gyenge pontot nem találtam." : "Kiegyenlített meccs volt, semmi nem ugrik ki."}</li>`}</ul></div>`;
  };
  return `<section aria-label="Tanácsok"><div class="ket tanacs">${one("h", "bal")}${one("a", "jobb")}</div></section>`;
}

/* ---------- a meccs menete: középen a háló, aki vezet, annak a térfelére nyúlik a sáv, fentről lefelé telik az idő ---------- */
export function flowHtml(r, n) {
  const sets = Map.groupBy ? [...Map.groupBy(r.flow, (f) => f.set).values()] : r.flow.reduce((a, f) => { (a[f.set] ??= []).push(f); return a; }, []);
  const area = (pts, sign) => "M0 0" + pts.map((f, i) => { const x = sign * Math.max(0, -sign * f.lead); return `L${x} ${i}L${x} ${i + 1}`; }).join("") + `L0 ${pts.length}Z`;
  return `<section class="lap"><h2>A meccs menete</h2><p class="halk">A sáv annak a térfelére nyúlik, aki vezet. Felül a szett eleje, alul a vége.</p>
    <div class="kulcs"><span><i></i>${esc(n.h)}</span><span><i></i>${esc(n.a)}</span></div>
    <div class="menet">${sets.map((pts, k) => { const [h, a] = pts.at(-1).score; return `<div><span>${h}</span>
      <svg viewBox="-11 0 22 ${pts.length}" height="${Math.max(48, pts.length * 5)}" preserveAspectRatio="none" role="img" aria-label="${k + 1}. szett, ${h}:${a}">
        <path d="${area(pts, -1)}" fill="var(--grafit)"/><path d="${area(pts, 1)}" fill="var(--citrom)"/><line x1="0" y1="0" x2="0" y2="${pts.length}"/>
        ${pts.map((f, i) => `<rect x="-11" y="${i}" width="22" height="1"><title>${f.score.join(":")}, ${esc(n[f.w])} pontja</title></rect>`).join("")}</svg><span>${a}</span></div>`; }).join("")}</div></section>`;
}

/* ---------- mérleg: ugyanaz a szám a két játékosnál, a hálótól kifelé ---------- */
const POINT_ROWS = [["Megnyert pont", (o) => o.points, (o) => o.points], SERVE_ROW,
  ["Fogadásból nyert", (o) => share(o.receiveWon, o.receives), (o) => ratio(o.receiveWon, o.receives)],
  ["Leghosszabb pontsorozat", (o) => o.run, (o) => o.run],
  ["9:9 után nyert", (o) => share(o.tightWon, o.tight), (o) => ratio(o.tightWon, o.tight)]];
const RALLY_ROWS = [["Rövid labdamenet, legfeljebb 4 ütés", (o) => share(o.shortWon, o.short), (o) => ratio(o.shortWon, o.short)],
  ["Hosszú labdamenet, 5 ütéstől", (o) => share(o.longWon, o.long), (o) => ratio(o.longWon, o.long)],
  ["Nyerő ütés, becslés", (o) => o.winners, (o) => o.winners], ["Hiba, becslés", (o) => o.errors, (o) => o.errors]];

export function balanceHtml(r, n) {
  const rows = [...POINT_ROWS, ...(r.seen ? [...RALLY_ROWS, ...CAMERA_ROWS] : [])].map(([label, text, value]) => {
    const v = value ? [value(r.h) ?? 0, value(r.a) ?? 0] : [0, 0], most = Math.max(...v);
    return `<tr><td>${text(r.h)}</td><th scope="row">${label}</th><td>${text(r.a)}</td></tr>
      <tr class="sav" aria-hidden="true"><td colspan="3">${most ? `<div>${v.map((x, i) => (x ? `<${"iu"[i]} style="width:${((x / most) * 100).toFixed(1)}%"></${"iu"[i]}>` : "<span style='border:0'></span>")).join("")}</div>` : ""}</td></tr>`;
  }).join("");
  return `<section class="lap"><h2>Számokban</h2><table class="merleg"><tr><th scope="col">${esc(n.h)}</th><td></td><th scope="col">${esc(n.a)}</th></tr>${rows}</table>
    <p class="halk">${r.seen ? `${r.seen} labdamenet a kamerától, átlagosan ${num(r.avgShots, 1)} ütés és ${num(r.avgDur, 1)} mp. A leghosszabb ${r.longest} ütés.` : "A sebesség, az ütések és a becsapódások akkor jelennek meg, ha a kamera is figyel."}</p></section>
    ${r.h.lands.length + r.a.lands.length ? `<section class="lap"><h2>Hová ment a labda</h2><p class="halk">Az ütő játékos szemszögéből, alul a háló.</p>
      <div class="hova">${["h", "a"].map((w) => `<figure>${landMap(r[w].lands, esc(n[w]), w)}<figcaption>${esc(n[w])}</figcaption></figure>`).join("")}</div></section>` : ""}`;
}
