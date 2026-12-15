// Saved progress. v3 lives in localStorage 'neontag.v3'; older v2 saves are copied over the first time.
const KEY = 'neontag.v3', OLD = 'neontag.v2';
export const COIN_PRIZES = [100, 60, 30], COIN_PLAY = 10, TEAM_WIN_BONUS = 20;
export const coinsFor = place => (place >= 0 && place < 3 ? COIN_PRIZES[place] : COIN_PLAY);
export const BOOST_IDS = ['shield', 'speed', 'rapid', 'scanner', 'jump'];
const freshStats = () => ({ matches: 0, wins: 0, podiums: 0, tags: 0, outs: 0, shots: 0, hits: 0, powerups: 0, bestStreak: 0, time: 0, kothWins: 0, teamWins: 0, arenas: {}, modes: {} });
export const DEFAULT_SETTINGS = { sens: 1, touchSens: 1, quality: 'auto', vol: 0.8, music: 0.5, musicOn: true, matchLen: 3, shake: true };
const fresh = () => ({
  version: 3, coins: 0, owned: ['starter'], equipped: 'starter', boosts: { shield: 0, speed: 0, rapid: 0, scanner: 0, jump: 0 }, plays: 0,
  xp: 0, upg: {}, suits: ['neon'], suit: 'neon', lasers: ['gun'], laser: 'gun', ach: {}, stats: freshStats(),
  daily: { last: '', streak: 0 }, settings: Object.assign({}, DEFAULT_SETTINGS), tutorialSeen: false, choices: { mode: 'team', diff: 'normal', arena: 'city' }, migrated: false,
});
export let storageOk = true;
export let isNewPlayer = true;
const num = (x, d) => (Number.isFinite(x) ? x : d);
function merge(d, o) {
  d.coins = Math.max(0, Math.floor(num(o.coins, 0)));
  if (Array.isArray(o.owned)) d.owned = Array.from(new Set(['starter'].concat(o.owned.filter(x => typeof x === 'string'))));
  if (typeof o.equipped === 'string' && d.owned.includes(o.equipped)) d.equipped = o.equipped;
  if (o.boosts) for (const k of BOOST_IDS) if (Number.isFinite(o.boosts[k])) d.boosts[k] = Math.max(0, Math.floor(o.boosts[k]));
  d.plays = num(o.plays, 0);
}
function load() {
  const d = fresh();
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const o = JSON.parse(raw); isNewPlayer = false;
      merge(d, o);
      d.xp = Math.max(0, num(o.xp, 0));
      if (o.upg && typeof o.upg === 'object') for (const k in o.upg) d.upg[k] = { clip: Math.min(2, num(o.upg[k].clip, 0)), rech: Math.min(2, num(o.upg[k].rech, 0)) };
      if (Array.isArray(o.suits)) d.suits = Array.from(new Set(['neon'].concat(o.suits))); if (d.suits.includes(o.suit)) d.suit = o.suit;
      if (Array.isArray(o.lasers)) d.lasers = Array.from(new Set(['gun'].concat(o.lasers))); if (d.lasers.includes(o.laser)) d.laser = o.laser;
      if (o.ach && typeof o.ach === 'object') d.ach = o.ach;
      if (o.stats) { const s = freshStats(); for (const k in s) if (o.stats[k] !== undefined) s[k] = o.stats[k]; d.stats = s; }
      if (o.daily) d.daily = { last: String(o.daily.last || ''), streak: num(o.daily.streak, 0) };
      if (o.settings) for (const k in DEFAULT_SETTINGS) if (o.settings[k] !== undefined && typeof o.settings[k] === typeof DEFAULT_SETTINGS[k]) d.settings[k] = o.settings[k];
      d.tutorialSeen = !!o.tutorialSeen; d.migrated = !!o.migrated;
      if (o.choices) Object.assign(d.choices, o.choices);
    } else {
      const old = localStorage.getItem(OLD);
      if (old) {
        // Bring v2 coins, guns, equipped gun and boosts across.
        merge(d, JSON.parse(old)); isNewPlayer = false; d.migrated = true; d.tutorialSeen = true;
        d.stats.matches = d.plays;
        try { const c = JSON.parse(localStorage.getItem('neontag.choices') || '{}'); if (c.mode === 'team' || c.mode === 'ffa') d.choices.mode = c.mode; if (c.diff) d.choices.diff = c.diff; } catch (e) { /* ignore */ }
      }
    }
    localStorage.setItem(KEY + '.test', '1'); localStorage.removeItem(KEY + '.test');
  } catch (e) { storageOk = false; }
  return d;
}
export const S = load();
export function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); storageOk = true; } catch (e) { storageOk = false; } return storageOk; }
if (S.migrated) save();
