// Advisory setup thresholds: docs/camera-guide-qa.md
// (2026-11-04), steps 1-4. None of these judgements rejects a calibration.
import { quadFraction } from "./guards.js";

const deg = (v) => Math.round(Math.abs(v)) + "°";

// a deviceorientation esemény szögeiből: pitch = mennyit néz lefelé a kamera, roll = mennyire ferde a kép (camera-guide-ui.js)
export function phoneTilt(beta, gamma, angle) {
  if (!Number.isFinite(beta) || !Number.isFinite(gamma)) return null;
  const b = beta * Math.PI / 180, g = gamma * Math.PI / 180;
  const roll = Math.atan2(-Math.cos(b) * Math.sin(g), Math.sin(b)) * 180 / Math.PI - angle;
  return { pitch: Math.asin(Math.cos(b) * Math.cos(g)) * 180 / Math.PI, roll: ((roll + 540) % 360) - 180 };
}

export function judgePosition(quad, w, h) {
  if (!quad || quad.length !== 4 || !w || !h) return { ok: null, value: null, text: "Hely: a sarkok után látszik" };
  const d = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const value = (d(quad[1], quad[2]) + d(quad[3], quad[0])) / (d(quad[0], quad[1]) + d(quad[2], quad[3]));
  // Same <2 end-on proxy as pipeline.js:endOnView; >=3 is preferred, not camera azimuth.
  return { ok: value >= 2, value, text: value >= 3 ? "Hely: jó, oldalról látszik az asztal" : value >= 2 ? "Hely: kicsit ferde, jobb a háló vonalában" : "Hely: az asztal vége mögött állsz, vidd az oldala mellé" };
}

export function judgeFraming(quad, w, h) {
  if (!quad || quad.length !== 4 || !w || !h) return { ok: null, value: null, text: "Méret: a sarkok után látszik" };
  const value = quadFraction(quad, w, h);
  const inside = quad.every((p) => p.x >= w * 0.02 && p.x <= w * 0.98 && p.y >= h * 0.02 && p.y <= h * 0.98);
  // Evidence step_3_table_frame: 2% margin, 5% warning (guards.js), 6-8% target.
  return { ok: inside && value >= 0.05, value, text: !inside ? "Méret: az asztal kilóg a képről, menj hátrébb" : value < 0.05 ? "Méret: kicsi az asztal, menj közelebb" : "Méret: jó" };
}

// Orientation is { pitch, roll } in physical degrees, not a table edge's perspective slope.
export function judgeLevel(orientation) {
  const value = orientation?.roll;
  if (!Number.isFinite(value)) return { ok: null, value: null, text: "Vízszint: nincs érzékelő" };
  // Evidence step_4_level_shake: target <=3 degrees, warn >5; provisional.
  return { ok: Math.abs(value) <= 3, value, text: Math.abs(value) > 3 ? `Vízszint: ferdén áll, ${deg(value)}` : `Vízszint: ${deg(value)}` };
}

export function judgeAngle(orientation) {
  const value = orientation?.pitch;
  if (!Number.isFinite(value)) return { ok: null, value: null, text: "Lefelé nézés: nincs érzékelő" };
  // Evidence step_2_height_angle: physical pitch is provisional, not homography angle.
  return { ok: value >= 10 && value <= 25, value, text: `Lefelé nézés: ${Math.round(value)}°${value < 10 ? ", döntsd lejjebb" : value > 25 ? ", döntsd feljebb" : ""}` };
}

// Samples are consecutive-frame translation magnitudes, normalized to 960px frame width.
export function judgeShake(samples) {
  if (!samples.length) return { ok: null, value: null, text: "Remegés: mérem" };
  const sorted = [...samples].sort((a, b) => a - b);
  const value = sorted[Math.max(0, Math.ceil(sorted.length * 0.9) - 1)];
  // Evidence step_4_level_shake: p90 <=1px target, >2px warning, at 960px width.
  return { ok: value <= 1, value, text: value > 2 ? "Remegés: erős, rögzítsd az állványt" : value > 1 ? "Remegés: kicsit mozog" : "Remegés: nincs" };
}

// Projection-profile matching at ~160px width. Four arguments describe one image pair's
// buffer layout (not independent options). Subpixel interpolation keeps the 960px threshold
// meaningful after downscaling; flat frames cannot establish motion and return null.
export function estimateShift(prevGrey, grey, w, h) {
  const shifts = [];
  for (const axis of [0, 1]) {
    const n = axis === 0 ? w : h;
    const a = new Float64Array(n), b = new Float64Array(n);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = axis === 0 ? x : y;
      a[i] += prevGrey[y * w + x];
      b[i] += grey[y * w + x];
    }
    const mean = a.reduce((s, v) => s + v, 0) / n;
    if (a.reduce((s, v) => s + (v - mean) ** 2, 0) < 1) return null;
    const costs = [];
    for (let shift = -5; shift <= 5; shift++) {
      let sum = 0;
      for (let i = 6; i < n - 6; i++) sum += (a[i] - b[i + shift]) ** 2;
      costs.push(sum);
    }
    const best = costs.indexOf(Math.min(...costs));
    const mid = costs[best], left = costs[best - 1], right = costs[best + 1];
    const curve = left + right - 2 * mid;
    const sub = Number.isFinite(curve) && curve > 0 ? Math.max(-0.5, Math.min(0.5, (left - right) / (2 * curve))) : 0;
    shifts.push(best - 5 + sub);
  }
  return Math.hypot(...shifts);
}
