// Grafikonok SVG szövegként. A feliratok a vonaldiagramnál HTML-ben vannak, így keskeny kijelzőn sem torzulnak.
import { esc } from "./ui.js";

const arc = (from, to, color, r = 40, width = 19) => {
  const L = 2 * Math.PI * r;
  return `<circle cx="50" cy="50" r="${r}" fill="none" stroke="${color}" stroke-width="${width}" stroke-dasharray="${((to - from) * L).toFixed(2)} ${L.toFixed(2)}" transform="rotate(${(from * 360 - 90).toFixed(2)} 50 50)"/>`;
};
// egészre kerekített százalékok, amelyek összege mindig 100
export function percents(ns) {
  const sum = ns.reduce((a, b) => a + b, 0);
  if (!sum) return ns.map(() => 0);
  const raw = ns.map((n) => (n / sum) * 100), out = raw.map(Math.floor);
  raw.map((v, i) => [v - out[i], i]).sort((a, b) => b[0] - a[0]).slice(0, 100 - out.reduce((a, b) => a + b, 0)).forEach(([, i]) => out[i]++);
  return out;
}
export function donut(parts, unit) {
  const sum = parts.reduce((a, p) => a + p.n, 0), pc = percents(parts.map((p) => p.n));
  let at = 0;
  return `<div class="fank"><svg viewBox="0 0 100 100" role="img" aria-label="${parts.map((p, i) => `${p.label} ${pc[i]}%`).join(", ")}">${arc(0, 1, "var(--pongo-surface-3)")}${parts.map((p) => { const from = at; at += sum ? p.n / sum : 0; return p.n ? arc(from, at, p.color) : ""; }).join("")}
    <text x="50" y="52" font-size="23" font-weight="700">${sum}</text><text x="50" y="65" font-size="12">${unit}</text></svg>
    <ul>${parts.map((p, i) => `<li><i style="background:${p.color}"></i>${p.label}<b>${pc[i]}%</b></li>`).join("")}</ul></div>`;
}
export const ring = (v, label) => `<svg class="gyuru" viewBox="0 0 100 100" role="img" aria-label="${label}: ${v} a 100-ból">${arc(0, 1, "#59636A", 43, 13)}${arc(0, v / 100, "var(--pongo-yellow-hot)", 43, 13)}
  <text x="50" y="53" font-size="33" font-weight="700">${v}</text><text x="50" y="70" font-size="13">/100</text></svg>`;

// tengelybeosztás kerek számokkal
export function ticks(lo, hi, want = 4) {
  const span = Math.max(hi - lo, 1), step = [1, 2, 5, 10, 20, 25, 50, 100].find((s) => span / s <= want) ?? 200;
  const from = Math.floor(lo / step) * step, out = [];
  for (let v = from; v < hi + step || out.length < 2; v += step) { out.push(v); if (v >= hi && out.length > 1) break; }
  return out;
}
// sima görbe a pontokon át, amely sosem lő túl két szomszédos érték közén (monoton köbös)
export function curve(p) {
  const n = p.length, d = p.slice(1).map((q, i) => (q[1] - p[i][1]) / (q[0] - p[i][0])), f = (v) => +v.toFixed(2);
  const m = p.map((_, i) => (i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : (2 * d[i - 1] * d[i]) / (d[i - 1] + d[i])));
  return `M${f(p[0][0])} ${f(p[0][1])}` + p.slice(1).map((q, i) => { const h = (q[0] - p[i][0]) / 3; return `C${f(p[i][0] + h)} ${f(p[i][1] + m[i] * h)} ${f(q[0] - h)} ${f(q[1] - m[i + 1] * h)} ${f(q[0])} ${f(q[1])}`; }).join("");
}
let made = 0; // a színátmenetnek oldalanként egyedi azonosító kell
// points: [{ v, title }], labels: feliratok a vízszintes tengelyen, egyenletesen elosztva
export function line(points, { labels = [], dots = false, label = "" } = {}) {
  const vs = points.map((p) => p.v), t = ticks(Math.min(...vs), Math.max(...vs)), lo = t[0], hi = t.at(-1), n = points.length;
  const X = (i) => (n < 2 ? 500 : (i / (n - 1)) * 1000), Y = (v) => 100 - ((v - lo) / (hi - lo)) * 100, path = curve(points.map((p, i) => [X(i), Y(p.v)])), w = 1000 / Math.max(1, n - 1), id = "g" + ++made, cols = dots ? points.map((_, i) => X(i)) : [0, 200, 400, 600, 800, 1000], last = [points.at(-1)];
  return `<div class="vonal"><div class="y">${[...t].reverse().map((v) => `<span>${v}</span>`).join("")}</div>
    <svg viewBox="0 0 1000 100" preserveAspectRatio="none" role="img" aria-label="${esc(label)}"><defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#F7ED00" stop-opacity=".36"/><stop offset="1" stop-color="#F7ED00" stop-opacity=".04"/></linearGradient></defs>${t.map((v) => `<path class="racs" d="M0 ${Y(v).toFixed(2)}H1000"/>`).join("")}${cols.map((x) => `<path class="racs" d="M${x.toFixed(1)} 0V100"/>`).join("")}
    <path fill="url(#${id})" d="${path}L${X(n - 1).toFixed(1)} 100L${X(0).toFixed(1)} 100Z"/><path class="fo" d="${path}"/>${(dots ? points : last).map((p) => `<path class="pont" d="M${X(points.indexOf(p)).toFixed(1)} ${Y(p.v).toFixed(2)}h.01"/>`).join("")}
    ${points.map((p, i) => `<rect x="${(X(i) - w / 2).toFixed(1)}" y="0" width="${w.toFixed(1)}" height="100"><title>${esc(p.title)}</title></rect>`).join("")}</svg>
    ${labels.length ? `<div class="x">${labels.map((l) => `<span>${esc(l)}</span>`).join("")}</div>` : ""}</div>`;
}

/* ---------- becsapódási térkép ---------- */
// A két játékos ütései egy asztalon: a bal oldali (h) mindig balról üt, akárhol állt az adott szettben. x: 0 a bal alapvonal, 1 a jobb.
export const onTable = (h, a) => [...h.map((l) => ({ x: 0.5 + l.depth / 2, y: l.across })), ...a.map((l) => ({ x: 0.5 - l.depth / 2, y: 1 - l.across }))];
const GW = 137, GH = 77, S = 7.5; // cella: 2 cm
const MAP = [[0, 13, 38, 140], [0.18, 14, 74, 190], [0.38, 30, 178, 214], [0.55, 62, 212, 96], [0.75, 250, 230, 20], [1, 240, 62, 24]];
export function density(points) {
  const g = new Float32Array(GW * GH);
  for (const p of points) {
    const cx = p.x * GW, cy = p.y * GH;
    for (let y = Math.max(0, Math.floor(cy - 3 * S)); y < Math.min(GH, cy + 3 * S); y++) for (let x = Math.max(0, Math.floor(cx - 3 * S)); x < Math.min(GW, cx + 3 * S); x++) g[y * GW + x] += Math.exp(-((x - cx) ** 2 + (y - cy) ** 2) / (2 * S * S));
  }
  // három egymásra eső pattanásig nem piros: egy-két labdából ne látsszon gócpont
  const top = Math.max(3, g.reduce((a, b) => Math.max(a, b), 0));
  return g.map((v) => v / top);
}
function color(v) {
  const i = Math.max(1, MAP.findIndex((m) => m[0] >= Math.min(v, 1))), [a, b] = [MAP[i - 1], MAP[i]], k = (Math.min(v, 1) - a[0]) / (b[0] - a[0]);
  return [1, 2, 3].map((j) => a[j] + (b[j] - a[j]) * k);
}
let last = { key: "", url: "" }; // ugyanahhoz a meccshez nem rajzoljuk újra
export function heat(points, label) {
  const key = JSON.stringify(points);
  if (last.key !== key) {
    const c = Object.assign(document.createElement("canvas"), { width: GW, height: GH }), ctx = c.getContext("2d"), im = ctx.createImageData(GW, GH);
    density(points).forEach((v, i) => { im.data.set([...color(v), 255], i * 4); });
    ctx.putImageData(im, 0, 0);
    last = { key, url: c.toDataURL() };
  }
  return `<div class="hoterkep"><svg viewBox="0 0 274 152.5" role="img" aria-label="${esc(label)}"><image href="${last.url}" width="274" height="152.5" preserveAspectRatio="none"/>
    <rect class="szel" x="1.500" y="1.500" width="271" height="149.5" stroke-width="2.4"/><line x1="0" x2="274" y1="76.25" y2="76.25" stroke-width="1.4"/><line x1="137" x2="137" y1="-7" y2="159.5" stroke-width="2.2"/></svg></div>`;
}
