// XP, levels, rank badges, achievements, daily reward and lifetime stats.
import { S, save } from './save.js?v=35';
import { GUNS } from './guns.js?v=35';

export const RANKS = [
  { lvl: 1, name: 'Rookie', icon: '🔰' }, { lvl: 3, name: 'Cadet', icon: '⭐' }, { lvl: 5, name: 'Ranger', icon: '🌟' }, { lvl: 8, name: 'Captain', icon: '🎖️' },
  { lvl: 12, name: 'Ace', icon: '🏅' }, { lvl: 16, name: 'Star Agent', icon: '💫' }, { lvl: 20, name: 'Legend', icon: '👑' }, { lvl: 30, name: 'Mega Legend', icon: '🏆' },
];
export const xpNeed = lvl => 100 + 40 * (lvl - 1);
export function levelInfo(xp = S.xp) { let lvl = 1, rest = Math.floor(xp); while (rest >= xpNeed(lvl)) { rest -= xpNeed(lvl); lvl++; } return { lvl, into: rest, need: xpNeed(lvl) }; }
export function rankFor(lvl) { let r = RANKS[0]; for (const x of RANKS) if (lvl >= x.lvl) r = x; return r; }
export function matchXP(m) { return 20 + m.tags * 10 + ([60, 40, 25][m.place] || 0) + (m.win ? 30 : 0) + Math.floor((m.pts || 0) / 2); }
export const ACH_REWARD = 50;
export const ACH = [
  { id: 'first_tag', icon: '🎯', name: 'First Tag!', desc: 'Tag someone with your laser.', test: (s) => s.tags >= 1 },
  { id: 'podium', icon: '🥉', name: 'On the Podium', desc: 'Finish a match in the top 3.', test: (s) => s.podiums >= 1 },
  { id: 'champion', icon: '🥇', name: 'Champion', desc: 'Finish a match in 1st place.', test: (s) => s.wins >= 1 },
  { id: 'hat_trick', icon: '🎩', name: 'Hat Trick', desc: 'Tag 3 players in a row without getting tagged.', test: (s) => s.bestStreak >= 3 },
  { id: 'sharp', icon: '🔭', name: 'Sharpshooter', desc: 'Hit 60% of your shots in a match (at least 10 shots).', test: (s, m) => !!m && m.shots >= 10 && m.hits / m.shots >= 0.6 },
  { id: 'king', icon: '👑', name: 'King of the Hill', desc: 'Win a King of the Hill match.', test: (s) => s.kothWins >= 1 },
  { id: 'team', icon: '🤝', name: 'Team Player', desc: 'Win a Team Tag match.', test: (s) => s.teamWins >= 1 },
  { id: 'explorer', icon: '🗺️', name: 'Explorer', desc: 'Play a match on all 3 arenas.', test: (s) => Object.keys(s.arenas).length >= 3 },
  { id: 'collector', icon: '🔫', name: 'Collector', desc: 'Own all 6 laser guns.', test: () => GUNS.every(g => S.owned.includes(g.id)) },
  { id: 'power', icon: '⚡', name: 'Power Hungry', desc: 'Grab 25 power-ups.', test: (s) => s.powerups >= 25 },
  { id: 'century', icon: '💯', name: 'Tag Master', desc: 'Tag 100 players in total.', test: (s) => s.tags >= 100 },
  { id: 'marathon', icon: '🏃', name: 'Marathon', desc: 'Play 20 matches.', test: (s) => s.matches >= 20 },
];
// Check every achievement. live = extra numbers from the match being played right now.
export function checkAch(m, live) {
  const st = live ? Object.assign({}, S.stats, live) : S.stats, got = [];
  for (const a of ACH) if (!S.ach[a.id] && a.test(st, m)) { S.ach[a.id] = Date.now(); S.coins += ACH_REWARD; got.push(a); }
  if (got.length) save();
  return got;
}
// Daily reward: come back each day for more coins. Day 7 is the big one.
export const DAILY = [30, 40, 50, 60, 80, 100, 150];
const dayKey = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
export function dailyStatus(now = new Date()) {
  const today = dayKey(now), y = new Date(now); y.setDate(y.getDate() - 1);
  if (S.daily.last === today) return { ready: false, streak: S.daily.streak, amount: 0 };
  const streak = S.daily.last === dayKey(y) ? S.daily.streak + 1 : 1;
  return { ready: true, streak, amount: DAILY[(streak - 1) % 7], day: ((streak - 1) % 7) + 1 };
}
export function claimDaily(now = new Date()) {
  const d = dailyStatus(now); if (!d.ready) return 0;
  S.daily = { last: dayKey(now), streak: d.streak }; S.coins += d.amount; save(); return d.amount;
}
