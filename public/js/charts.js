// Grafikonok SVG szövegként. A feliratok a vonaldiagramnál HTML-ben vannak, így keskeny kijelzőn sem torzulnak.
import { esc } from "./ui.js";

const arc = (from, to, color, r = 40, width = 15) => {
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
    <text x="50" y="51" font-size="19" font-weight="850">${sum}</text><text x="50" y="63" font-size="9">${unit}</text></svg>
    <ul>${parts.map((p, i) => `<li><i style="background:${p.color}"></i>${p.label}<b>${pc[i]}%</b></li>`).join("")}</ul></div>`;
}
export const ring = (v, label) => `<svg class="gyuru" viewBox="0 0 100 100" role="img" aria-label="${label}: ${v} a 100-ból">${arc(0, 1, "var(--pongo-border)", 42, 11)}${arc(0, v / 100, "var(--pongo-yellow-hot)", 42, 11)}
  <text x="50" y="55" font-size="27" font-weight="850">${v}</text><text x="50" y="68" font-size="10">/100</text></svg>`;

// tengelybeosztás kerek számokkal
export function ticks(lo, hi, want = 4) {
  const span = Math.max(hi - lo, 1), step = [1, 2, 5, 10, 20, 25, 50, 100].find((s) => span / s <= want) ?? 200;
  const from = Math.floor(lo / step) * step, out = [];
  for (let v = from; v < hi + step || out.length < 2; v += step) { out.push(v); if (v >= hi && out.length > 1) break; }
  return out;
}
// points: [{ v, title }], labels: feliratok a vízszintes tengelyen, egyenletesen elosztva
export function line(points, { labels = [], dots = false, label = "" } = {}) {
  const vs = points.map((p) => p.v), t = ticks(Math.min(...vs), Math.max(...vs)), lo = t[0], hi = t.at(-1), n = points.length;
  const X = (i) => (n < 2 ? 500 : (i / (n - 1)) * 1000), Y = (v) => 100 - ((v - lo) / (hi - lo)) * 100, path = points.map((p, i) => `${i ? "L" : "M"}${X(i).toFixed(1)} ${Y(p.v).toFixed(2)}`).join(""), w = 1000 / Math.max(1, n - 1);
  return `<div class="vonal"><div class="y">${[...t].reverse().map((v) => `<span>${v}</span>`).join("")}</div>
    <svg viewBox="0 0 1000 100" preserveAspectRatio="none" role="img" aria-label="${esc(label)}">${t.map((v) => `<path class="racs" d="M0 ${Y(v).toFixed(2)}H1000"/>`).join("")}
    <path class="alatt" d="${path}L${X(n - 1).toFixed(1)} 100L${X(0).toFixed(1)} 100Z"/><path class="fo" d="${path}"/>${dots || n === 1 ? points.map((p, i) => `<path class="pont" d="M${X(i).toFixed(1)} ${Y(p.v).toFixed(2)}h.01"/>`).join("") : ""}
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
  return `<div class="hoterkep"><svg viewBox="0 0 274 152.5" role="img" aria-label="${esc(label)}"><image href="${last.url}" width="274" height="152.500" preserveAspectRatio="none"/>
    <rect class="szel" x="1.500" y="1.500" width="271" height="149.500" stroke-width="3"/><line x1="0" x2="274" y1="76.250" y2="76.250" stroke-width="1.200"/><line x1="137" x2="137" y1="-7" y2="159.500" stroke-width="3"/></svg></div>`;
}
