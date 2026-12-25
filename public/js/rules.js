// Szabálymotor: MOATSZ szabálykönyv 2024, 2.11 (játszma), 2.12 (mérkőzés), 2.13 (adogatás, térfél).
// Az állást mindig a pontok listájából számoljuk, így egy korábbi pont javítása mindent helyre tesz.
// Csapatmeccsen mindig 3 nyert szett és 11 pont. Egyéni meccsnél választható, a live.need és a live.to tárolja.
export const NEEDS = [1, 2, 3, 4], POINTS = [11, 21];
// serve: ennyi pontonként cserél az adogatás, half: a döntő szettben ennél van térfélcsere. A 21-es szettnél az 5 adogatás a 2001 előtti szabály, a 10-es térfélcserét forrásból nem sikerült igazolni.
export const format = ({ need = 3, to = 11 } = {}) => ({ need, to, serve: to === 21 ? 5 : 2, half: (to - 1) / 2 });
export const formatText = (live) => { const { need, to } = format(live); return need === 3 && to === 11 ? "" : `${need === 1 ? "1 szett" : `${need} nyert szett`}, ${to} pontig`; };

// A meccslap rácsában nyomtatott játéksorrend, elöl a páros.
export const MATCHES = [["P"], ["1", "A", "X"], ["2", "B", "Y"], ["3", "C", "Z"], ["4", "A", "Y"], ["5", "C", "X"],
  ["6", "B", "Z"], ["7", "C", "Y"], ["8", "A", "Z"], ["9", "B", "X"]].map(([key, h, a]) => ({ key, h, a }));

const other = (s) => (s === "h" ? "a" : "h");

export function score(live) {
  const { need, to, serve, half } = format(live);
  const sets = [], wins = { h: 0, a: 0 };
  let cur = [0, 0], event = null, winner = null, used = 0;
  for (const p of live.points) {
    if (winner) break;
    used++;
    const i = p.w === "h" ? 0 : 1;
    cur[i]++;
    const decider = sets.length === 2 * need - 2;
    event = decider && cur[i] === half && cur[1 - i] < half ? "ends" : null;
    if (cur[i] >= to && cur[i] - cur[1 - i] >= 2) {
      sets.push(cur);
      cur = [0, 0];
      event = "set";
      if (++wins[p.w] === need) { winner = p.w; event = "match"; }
    }
  }
  const no = sets.length, total = cur[0] + cur[1];
  const setFirst = no % 2 ? other(live.first) : live.first;
  const turn = Math.min(...cur) >= to - 1 ? total : Math.floor(total / serve);
  return {
    sets: total ? [...sets, cur] : sets, // a folyamatban lévő szett az utolsó
    wins, cur, winner, event,
    server: winner ? null : turn % 2 ? other(setFirst) : setFirst,
    swapped: (no % 2 === 1) !== (no === 2 * need - 2 && Math.max(...cur) >= half), // a kezdeti térfélhez képest
    extra: live.points.length - used,
  };
}

export function names(round, key) {
  const known = (list, team) => { const l = list.filter(Boolean); return l.length ? l : [team]; }; // a párost gyakran csak a meccs előtt írják be
  if (key === "P") return { h: known(round.dbl?.h ?? [], round.home), a: known(round.dbl?.a ?? [], round.away) };
  const m = MATCHES.find((x) => x.key === key), sub = round.sub;
  const pick = (team, list, i) => [sub && sub.team === team && String(sub.match) === key ? sub.name : list[i]];
  return { h: known(pick("home", round.hp, "ABC".indexOf(m.h)), round.home), a: known(pick("away", round.ap, "XYZ".indexOf(m.a)), round.away) };
}

// Ki áll most a kamera képén bal oldalon. A live.left az első szett kezdetére vonatkozik.
export const leftOf = (live) => (score(live).swapped ? other(live.left ?? "h") : live.left ?? "h");

// A kamera térfelet lát, nem játékost. Amíg ember nem hagyta jóvá a pontot, a játékost mindig az addigi
// állásból számoljuk, így egy törölt pont miatt eltolódó térfélcsere is a helyére kerül.
export function settle(live) {
  live.points.forEach((p, i) => {
    if (!p.side || p.sure !== false) return;
    const left = leftOf({ ...live, points: live.points.slice(0, i) });
    p.w = p.side === "left" ? left : other(left);
  });
}
