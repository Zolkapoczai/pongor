// Közös apróságok a modulos oldalaknak.
export const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export const ico = (n) => globalThis.pongo?.ico(n) ?? "";
export const other = (w) => (w === "h" ? "a" : "h");
export const mean = (v) => (v.length ? v.reduce((a, b) => a + b, 0) / v.length : null);

/* ---------- játékosjel, zászló, címer: amit egy szerkesztő beállított (store.js), különben kezdőbetűk ---------- */
export const monogram = (name) => String(name).split(/[\s/]+/).filter(Boolean).slice(0, 2).map((w) => w[0].toLocaleUpperCase("hu")).join("");
export const face = (kind, name) => globalThis.pongo?.face?.(kind, name) ?? {};
const image = (id) => `<img src="/_kep/${esc(id)}" alt="" decoding="sync">`; // sync: újrarajzoláskor ne villanjon üresre
export const avatar = (name, cls = "") => { const { photo } = face("players", name); return `<span class="avatar ${cls}" aria-hidden="true">${photo ? image(photo) : esc(monogram(name))}</span>`; };
// a rövidítésből álló csapatnév (FTC) egészben, a hosszabb a kezdőbetűivel fér a pajzsra
export const crest = (team) => {
  const { photo } = face("teams", team), first = String(team).split(/\s+/)[0], t = /^\p{Lu}{2,4}$/u.test(first) ? first : monogram(team);
  return `<span class="cimer" aria-hidden="true">${photo ? image(photo) : `<svg viewBox="0 0 44 46"><path d="M22 2 40 6.5V25c0 10-8 15.5-18 19.5C12 40.5 4 35 4 25V6.5Z"/><text x="22" y="28" font-size="${t.length > 3 ? 12 : t.length > 2 ? 14 : 17}">${esc(t)}</text></svg>`}</span>`;
};
// [kód, név, csíkok]: v függőleges, h vízszintes. Ahol a zászlóhoz címer kellene, ott csak a kód látszik.
export const COUNTRIES = [["HUN", "Magyarország", "h", "#CE2939", "#fff", "#477050"], ["AUT", "Ausztria", "h", "#ED2939", "#fff", "#ED2939"], ["CRO", "Horvátország"], ["CZE", "Csehország"], ["FRA", "Franciaország", "v", "#0055A4", "#fff", "#EF4135"],
  ["GER", "Németország", "h", "#000", "#D00", "#FFCE00"], ["ITA", "Olaszország", "v", "#009246", "#fff", "#CE2B37"], ["POL", "Lengyelország", "h", "#fff", "#DC143C"], ["ROU", "Románia", "v", "#002B7F", "#FCD116", "#CE1126"],
  ["SLO", "Szlovénia"], ["SRB", "Szerbia", "h", "#C6363C", "#0C4076", "#fff"], ["SVK", "Szlovákia"], ["UKR", "Ukrajna", "h", "#0057B7", "#FFD700"]];
export const flag = (name) => {
  const { country } = face("players", name), [, label, dir, ...c] = COUNTRIES.find(([k]) => k === country) ?? [];
  return c.length ? `<svg class="zaszlo" viewBox="0 0 6 6" preserveAspectRatio="none" role="img" aria-label="${label}">${c.map((x, i) => { const s = 6 / c.length; return dir === "h" ? `<path fill="${x}" d="M0 ${i * s}h6v${s}H0z"/>` : `<path fill="${x}" d="M${i * s} 0h${s}v6h-${s}z"/>`; }).join("")}</svg>` : "";
};
// zászló és klub a név alá; a csapatmeccs csapata erősebb, mint a profilban megadott klub
export const home = (name, team = "", code = false) => {
  const p = face("players", name), text = [code && p.country, team || p.club].filter(Boolean).map(esc).join(" · ");
  return p.country || text ? `<span class="hely">${flag(name)}${text || (p.country && !flag(name) ? p.country : "")}</span>` : "";
};

export const allapot = (cls, icon, text) => `<span class="allapot ${cls}">${ico(icon)}${text}</span>`;
export const day = (t) => { const d = new Date(t), two = (n) => String(n).padStart(2, "0"); return `${d.getFullYear()}.${two(d.getMonth() + 1)}.${two(d.getDate())}.`; };
export const clock = (s) => { const n = Math.max(0, Math.floor(s)), two = (x) => String(x).padStart(2, "0"); return `${two(Math.floor(n / 3600))}:${two(Math.floor(n / 60) % 60)}:${two(n % 60)}`; };
export const short = (s) => `${Math.floor(Math.max(0, s) / 60)}:${String(Math.floor(Math.max(0, s)) % 60).padStart(2, "0")}`;
export const res = (a, b) => `${a}–${b}`;
