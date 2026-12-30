// Ranglista a közzétett eredményekből. A pontok itt állíthatók: 1., 2., 3., 4. hely, és mindenki más.
export const POINTS = [10, 7, 5, 3], TAKING_PART = 1;
export const years = (results) => [...new Set(results.map((r) => r.date.slice(0, 4)))].sort().reverse();
export function ranking(results, year = "") {
  const by = new Map();
  for (const r of results) if (!year || r.date.startsWith(year))
    (r.standings || []).forEach((p, i) => {
      const key = p.name.trim().replace(/\s+/g, " ").toLowerCase(); if (!key) return;
      const x = by.get(key) || { name: p.name.trim(), points: 0, wins: 0, events: 0, best: 99 };
      x.points += POINTS[i] ?? TAKING_PART; x.wins += i === 0; x.events++; x.best = Math.min(x.best, i + 1);
      by.set(key, x);
    });
  const list = [...by.values()].sort((a, b) => b.points - a.points || b.wins - a.wins || a.name.localeCompare(b.name, "hu"));
  list.forEach((x, i) => { const p = list[i - 1]; x.rank = p && p.points === x.points && p.wins === x.wins ? p.rank : i + 1; });
  return list;
}
