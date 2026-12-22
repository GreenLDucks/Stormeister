// Pointregler. Ingen skærm og ingen database, så de er nemme at teste.
export const HIDE_MS = 5 * 60 * 1000;

// Placering giver 10, 9, 8 ... Delt plads giver samme point, og de næste pladser springes over.
// Den dårligste får altid 1. Står alle lige, får alle 10. Tomme værdier giver 0.
export function rankPoints(values, higherIsBetter = false) {
  const nums = values.filter(v => v != null);
  if (!nums.length) return values.map(() => 0);
  const better = (a, b) => higherIsBetter ? a > b : a < b;
  const worst = higherIsBetter ? Math.min(...nums) : Math.max(...nums);
  const allSame = nums.every(v => v === nums[0]);
  return values.map(v => {
    if (v == null) return 0;
    if (allSame) return 10;
    if (v === worst) return 1;
    return Math.max(1, 10 - nums.filter(o => better(o, v)).length);
  });
}

export const tenths = ms => ms == null ? null : Math.round(ms / 100);

export function lommePoints(d = {}) {
  return (d.gemt ? 5 : 0) + (d.gemt && d.tilbage ? 5 : 0) + 2 * (d.opdaget || 0);
}

// Returnerer { spillerId: { lomme, stemme, sport, sek, gulv, total } }
export function scoreAll(players) {
  const sport = rankPoints(players.map(p => p.data.sport || null));
  const gulv = rankPoints(players.map(p => tenths(p.data.gulv?.ms)), true);
  const out = {};
  players.forEach((p, i) => {
    const s = { lomme: lommePoints(p.data.lomme), stemme: p.data.stemme ?? 0, sport: sport[i], sek: p.data.sek ?? 0, gulv: gulv[i] };
    s.total = s.lomme + s.stemme + s.sport + s.sek + s.gulv;
    out[p.id] = s;
  });
  return out;
}

export function standings(players) {
  const sc = scoreAll(players);
  return [...players].sort((a, b) => sc[b.id].total - sc[a.id].total || a.sort_order - b.sort_order)
    .map(p => ({ player: p, score: sc[p.id], place: 1 + players.filter(o => sc[o.id].total > sc[p.id].total).length }));
}

export const fmtPts = n => String(Math.floor(n) || (n % 1 ? '' : 0)) + (n % 1 ? '½' : '');
export const fmtClock = ms => { const s = Math.floor(Math.max(0, ms) / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
export const fmtTenths = ms => { const t = tenths(Math.max(0, ms)); const m = Math.floor(t / 600), r = t % 600;
  return (m ? m + ':' + String(Math.floor(r / 10)).padStart(2, '0') : Math.floor(r / 10)) + ',' + (r % 10); };
