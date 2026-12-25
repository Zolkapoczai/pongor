// Szabálymotor: MOATSZ szabálykönyv 2024, 2.11 (játszma), 2.12 (mérkőzés), 2.13 (adogatás, térfél).
// Az állást mindig a pontok listájából számoljuk, így egy korábbi pont javítása mindent helyre tesz.
export const NEED = 3; // ennyi nyert szettig tart egy mérkőzés

// A meccslap rácsában nyomtatott játéksorrend, elöl a páros.
export const MATCHES = [["P"], ["1", "A", "X"], ["2", "B", "Y"], ["3", "C", "Z"], ["4", "A", "Y"], ["5", "C", "X"],
  ["6", "B", "Z"], ["7", "C", "Y"], ["8", "A", "Z"], ["9", "B", "X"]].map(([key, h, a]) => ({ key, h, a }));

const other = (s) => (s === "h" ? "a" : "h");

export function score(live) {
  const sets = [], wins = { h: 0, a: 0 };
  let cur = [0, 0], event = null, winner = null, used = 0;
  for (const p of live.points) {
    if (winner) break;
    used++;
    const i = p.w === "h" ? 0 : 1;
    cur[i]++;
    const decider = sets.length === 2 * NEED - 2;
    event = decider && cur[i] === 5 && cur[1 - i] < 5 ? "ends" : null;
    if (cur[i] >= 11 && cur[i] - cur[1 - i] >= 2) {
      sets.push(cur);
      cur = [0, 0];
      event = "set";
      if (++wins[p.w] === NEED) { winner = p.w; event = "match"; }
    }
  }
  const no = sets.length, total = cur[0] + cur[1];
  const setFirst = no % 2 ? other(live.first) : live.first;
  const turn = cur[0] >= 10 && cur[1] >= 10 ? total : Math.floor(total / 2);
  return {
    sets: total ? [...sets, cur] : sets, // a folyamatban lévő szett az utolsó
    wins, cur, winner, event,
    server: winner ? null : turn % 2 ? other(setFirst) : setFirst,
    swapped: (no % 2 === 1) !== (no === 2 * NEED - 2 && Math.max(...cur) >= 5), // a kezdeti térfélhez képest
    extra: live.points.length - used,
  };
}

export function names(round, key) {
  if (key === "P") return { h: round.dbl?.h ?? [], a: round.dbl?.a ?? [] };
  const m = MATCHES.find((x) => x.key === key), sub = round.sub;
  const pick = (team, list, i) => [sub && sub.team === team && String(sub.match) === key ? sub.name : list[i]];
  return { h: pick("home", round.hp, "ABC".indexOf(m.h)), a: pick("away", round.ap, "XYZ".indexOf(m.a)) };
}
