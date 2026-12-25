// Közös apróságok a modulos oldalaknak.
export const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export const ico = (n) => globalThis.pongo?.ico(n) ?? "";
export const other = (w) => (w === "h" ? "a" : "h");
export const mean = (v) => (v.length ? v.reduce((a, b) => a + b, 0) / v.length : null);
// profilkép nincs az adatok között, ezért a név kezdőbetűi állnak a helyén
export const monogram = (name) => String(name).split(/[\s/]+/).filter(Boolean).slice(0, 2).map((w) => w[0].toLocaleUpperCase("hu")).join("");
export const avatar = (name, w = "h", cls = "") => `<span class="avatar ${w === "a" ? "jobb" : ""} ${cls}" aria-hidden="true">${esc(monogram(name))}</span>`;
export const allapot = (cls, icon, text) => `<span class="allapot ${cls}">${ico(icon)}${text}</span>`;
export const day = (t) => { const d = new Date(t), two = (n) => String(n).padStart(2, "0"); return `${d.getFullYear()}.${two(d.getMonth() + 1)}.${two(d.getDate())}.`; };
export const clock = (s) => { const n = Math.max(0, Math.floor(s)), two = (x) => String(x).padStart(2, "0"); return `${two(Math.floor(n / 3600))}:${two(Math.floor(n / 60) % 60)}:${two(n % 60)}`; };
export const short = (s) => `${Math.floor(Math.max(0, s) / 60)}:${String(Math.floor(Math.max(0, s)) % 60).padStart(2, "0")}`;
export const res = (a, b) => `${a}–${b}`;
