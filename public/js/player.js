// Egy labdamenet videója saját vezérlővel, a képen a labda ívével. A labdamenet több darabban is lehet, ezek egyetlen idővonalként látszanak.
import { ico, short } from "./ui.js";

const PRE = 1, POST = 0.6; // ennyivel előbb kezdődik és tovább tart, mint a labdamenet
const TAIL = 1.2; // a labda útjából ennyi másodperc látszik

// clips: [{ file, from, to }] -> darabok a közös idővonalon
export function timeline(clips) {
  let at = 0;
  return clips.map((c, k) => { const a = k ? 0 : Math.max(0, c.from - PRE), b = k === clips.length - 1 ? c.to + POST : c.to, s = { file: c.file, a, b, at }; at += b - a; return s; });
}
// path: [[t, x, y]], x és y a kép arányában. Az utolsó ütés óta megtett út: ott kezdődik, ahol a labda legutóbb vízszintes irányt váltott.
export function flight(path, t) {
  const seen = path.filter((p) => p[0] <= t && p[0] > t - TAIL);
  let i = seen.length - 1;
  const dir = i > 0 ? Math.sign(seen[i][1] - seen[Math.max(0, i - 3)][1]) : 0;
  while (i > 0 && (seen[i][1] - seen[i - 1][1]) * dir >= -0.004) i--;
  return seen.slice(Math.max(0, i));
}

export function mount(box, rally) {
  const segs = timeline(rally.clips), total = segs.at(-1).at + segs.at(-1).b - segs.at(-1).a, lead = rally.clips[0].from - segs[0].a, path = rally.path ?? [];
  box.innerHTML = `<div class="lejatszo"><div class="kep"><video playsinline muted preload="auto"></video><svg class="iv" preserveAspectRatio="xMidYMid slice" aria-hidden="true"></svg></div><div class="vezerlo"><button type="button" data-v="indit" aria-label="Lejátszás"></button><time></time>
    <input type="range" min="0" max="${total.toFixed(2)}" step="0.05" value="0" aria-label="Hely a videóban"><button type="button" data-v="0.5" aria-pressed="false">0.5x</button><button type="button" data-v="1" aria-pressed="true">1x</button><button type="button" data-v="teljes" aria-label="Teljes képernyő">${ico("teljes")}</button></div></div>`;
  const wrap = box.firstElementChild, v = wrap.querySelector("video"), bar = wrap.querySelector("input"), time = wrap.querySelector("time"), go = wrap.querySelector("[data-v=indit]"), arc = wrap.querySelector(".iv");
  let k = -1, rate = 1;
  const pos = () => Math.min(total, Math.max(0, segs[k].at + v.currentTime - segs[k].a));
  const draw = () => {
    const p = pos(), w = v.videoWidth, h = v.videoHeight, f = w ? flight(path, p - lead) : [];
    bar.value = p; bar.style.setProperty("--p", `${(p / total) * 100}%`); time.textContent = `${short(p)} / ${short(total)}`;
    if (w) arc.setAttribute("viewBox", `0 0 ${w} ${h}`);
    const at = ([, x, y]) => `${(x * w).toFixed(1)} ${(y * h).toFixed(1)}`, u = h / 360, dot = (q, r) => `<circle cx="${q[1] * w}" cy="${q[2] * h}" r="${r * u}"/>`;
    // a képhez hasonlóan: szaggatott ív, rajta pár pötty, a végén a labda
    arc.innerHTML = f.length > 1 ? `<path d="M${f.map(at).join("L")}" stroke-width="${5 * u}" stroke-dasharray="${15 * u} ${9 * u}"/>${f.filter((_, i) => i && i % 6 === 0).map((q) => dot(q, 5)).join("")}${dot(f.at(-1), 7.5)}` : "";
    if (go.dataset.all !== String(v.paused)) { go.dataset.all = v.paused; go.innerHTML = ico(v.paused ? "indit" : "allj"); go.setAttribute("aria-label", v.paused ? "Lejátszás" : "Megállítás"); }
  };
  function seek(t, play = !v.paused) {
    const i = Math.max(0, segs.findLastIndex((s) => s.at <= t)), s = segs[i], to = s.a + t - s.at;
    const land = () => { v.currentTime = to; v.playbackRate = rate; if (play) v.play().catch(() => {}); draw(); };
    if (i === k) return land();
    k = i; v.onloadedmetadata = land; v.src = "/_clip/" + s.file;
  }
  const next = () => seek(k === segs.length - 1 ? 0 : segs[k + 1].at, true);
  v.onended = next;
  // a timeupdate másodpercenként csak négyszer jön, az ív attól darabos lenne
  const run = () => { if (v.paused || !v.isConnected) return; if (v.currentTime >= segs[k].b) next(); else draw(); requestAnimationFrame(run); };
  v.onplay = () => { draw(); run(); };
  v.onpause = v.onseeked = draw;
  bar.oninput = () => seek(+bar.value);
  wrap.onclick = (e) => {
    const d = e.target.closest("[data-v]")?.dataset.v;
    if (d === "indit") v.paused ? v.play().catch(() => {}) : v.pause();
    else if (d === "teljes") { if (document.fullscreenElement) document.exitFullscreen(); else if (wrap.requestFullscreen) wrap.requestFullscreen().catch(() => {}); else v.webkitEnterFullscreen?.(); }
    else if (d) { rate = +d; v.playbackRate = rate; wrap.querySelectorAll("[aria-pressed]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.v === d)); }
  };
  seek(0, true);
  return { replay: () => seek(0, true) };
}
