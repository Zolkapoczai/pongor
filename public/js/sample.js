// Kitalált meccs a nyitóoldal példájához. Ugyanaz az elemzés fut rajta, mint az igazi meccseken.
const SETS = [ // egy betű egy pont: h a bal, a a jobb térfélen kezdő játékosé
  "hhahhaahhhahhaahh", "aahaaahaahahaaaa", "haahhhahaahahhaahhahahh", "hhahhhahahhahahh"];
const points = [...SETS.join("")].map((w, i) => ({ w, sure: true, t: "2026-12-25T18:00:00.000Z", rally: "p" + i }));
const rallies = Object.fromEntries(points.map(({ w }, i) => {
  const set = i < SETS[0].length ? 0 : i < SETS[0].length + SETS[1].length ? 1 : i < SETS[0].length + SETS[1].length + SETS[2].length ? 2 : 3;
  const home = set % 2 ? "right" : "left", away = set % 2 ? "left" : "right";
  // Anna rövid labdamenetben nyer, Béla hosszúban és többnyire Anna fonák hibájából
  const n = w === "h" ? (i % 4 ? 2 + (i % 3) : 6) : i % 3 ? 5 + (i % 4) : 3, last = (w === "a" ? i % 4 : i % 3) ? home : away;
  const shots = Array.from({ length: n }, (_, k) => {
    const side = (n - 1 - k) % 2 ? (last === "left" ? "right" : "left") : last;
    return { side, t: k, kind: "drive", stroke: k === n - 1 && w === "a" && i % 5 ? "bh" : (i + k) % 3 ? "fh" : "bh", speed: 34 + ((i * 7 + k * 5) % 19) };
  });
  return ["p" + i, { dur: n * 0.6, shots, bounces: [] }];
}));
export const SAMPLE = { live: { first: "h", left: "h", points }, rallies, names: { h: "Anna", a: "Béla" } };
