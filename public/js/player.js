// Egy labdamenet videója saját vezérlővel. A labdamenet több darabban is lehet, ezek egyetlen idővonalként látszanak.
import { ico, short } from "./ui.js";

const PRE = 1, POST = 0.6; // ennyivel előbb kezdődik és tovább tart, mint a labdamenet

// clips: [{ file, from, to }] -> darabok a közös idővonalon
export function timeline(clips) {
  let at = 0;
  return clips.map((c, k) => { const a = k ? 0 : Math.max(0, c.from - PRE), b = k === clips.length - 1 ? c.to + POST : c.to, s = { file: c.file, a, b, at }; at += b - a; return s; });
}
// a labda pattanásai felülnézetben; a kamera nem küldi el a labda útját a képen, ezért a videóra nem lehet pontosan ráírni
const path = (bounces) => `<div class="ut"><svg viewBox="-3 -8 280 170" aria-hidden="true"><rect width="274" height="153" fill="#123B8C" stroke="#fff" stroke-width="5"/><path d="M0 76.5h274" stroke="#fff" stroke-width="1.5"/><path d="M137-7v167" stroke="#fff" stroke-width="5"/>
  <path class="iv" d="" fill="none" stroke="var(--pongo-yellow)" stroke-width="6" stroke-dasharray="1 11" stroke-linecap="round"/>${bounces.map((b) => `<circle cx="${(b.x * 274).toFixed(1)}" cy="${(b.y * 153).toFixed(1)}" r="8" fill="var(--pongo-yellow)" hidden/>`).join("")}</svg>Pattanások, becslés</div>`;

export function mount(box, rally) {
  const segs = timeline(rally.clips), total = segs.at(-1).at + segs.at(-1).b - segs.at(-1).a, lead = rally.clips[0].from - segs[0].a, bounces = [...rally.bounces].sort((a, b) => a.t - b.t);
  box.innerHTML = `<div class="lejatszo"><video playsinline muted preload="auto"></video>${bounces.length ? path(bounces) : ""}<div class="vezerlo"><button type="button" data-v="indit" aria-label="Lejátszás"></button><time></time>
    <input type="range" min="0" max="${total.toFixed(2)}" step="0.05" value="0" aria-label="Hely a videóban"><button type="button" data-v="0.5" aria-pressed="false">0.5x</button><button type="button" data-v="1" aria-pressed="true">1x</button><button type="button" data-v="teljes" aria-label="Teljes képernyő">${ico("teljes")}</button></div></div>`;
  const wrap = box.firstElementChild, v = wrap.querySelector("video"), bar = wrap.querySelector("input"), time = wrap.querySelector("time"), go = wrap.querySelector("[data-v=indit]");
  const balls = [...wrap.querySelectorAll(".ut circle")], arc = wrap.querySelector(".ut .iv");
  let k = -1, rate = 1;
  const pos = () => Math.min(total, Math.max(0, segs[k].at + v.currentTime - segs[k].a));
  const draw = () => {
    const p = pos(), seen = bounces.filter((b) => b.t <= p - lead);
    bar.value = p; time.textContent = `${short(p)} / ${short(total)}`;
    balls.forEach((el, i) => el.toggleAttribute("hidden", i >= seen.length));
    arc?.setAttribute("d", seen.map((b, i) => `${i ? "L" : "M"}${(b.x * 274).toFixed(1)} ${(b.y * 153).toFixed(1)}`).join(""));
    go.innerHTML = ico(v.paused ? "indit" : "allj"); go.setAttribute("aria-label", v.paused ? "Lejátszás" : "Megállítás");
  };
  function seek(t, play = !v.paused) {
    const i = Math.max(0, segs.findLastIndex((s) => s.at <= t)), s = segs[i], to = s.a + t - s.at;
    const land = () => { v.currentTime = to; v.playbackRate = rate; if (play) v.play().catch(() => {}); draw(); };
    if (i === k) return land();
    k = i; v.onloadedmetadata = land; v.src = "/_clip/" + s.file;
  }
  const next = () => seek(k === segs.length - 1 ? 0 : segs[k + 1].at, true);
  v.onended = next;
  v.ontimeupdate = () => { if (v.currentTime >= segs[k].b) next(); else draw(); };
  v.onplay = v.onpause = draw;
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
