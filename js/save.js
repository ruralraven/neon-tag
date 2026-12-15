// Saved progress (coins, owned guns, equipped gun, start-of-match boosts). Lives in localStorage.
const KEY = 'neontag.v2';
export const COIN_PRIZES = [100, 60, 30], COIN_PLAY = 10;
export const coinsFor = place => (place >= 0 && place < 3 ? COIN_PRIZES[place] : COIN_PLAY);
const fresh = () => ({ coins: 0, owned: ['starter'], equipped: 'starter', boosts: { shield: 0, speed: 0, rapid: 0, scanner: 0 }, plays: 0 });
export let storageOk = true;
function load() {
  const d = fresh();
  try {
    const o = JSON.parse(localStorage.getItem(KEY) || '{}');
    if (Number.isFinite(o.coins)) d.coins = Math.max(0, Math.floor(o.coins));
    if (Array.isArray(o.owned)) d.owned = Array.from(new Set(['starter'].concat(o.owned.filter(x => typeof x === 'string'))));
    if (typeof o.equipped === 'string' && d.owned.includes(o.equipped)) d.equipped = o.equipped;
    if (o.boosts) for (const k in d.boosts) if (Number.isFinite(o.boosts[k])) d.boosts[k] = Math.max(0, Math.floor(o.boosts[k]));
    if (Number.isFinite(o.plays)) d.plays = o.plays;
    localStorage.setItem(KEY + '.test', '1'); localStorage.removeItem(KEY + '.test');
  } catch (e) { storageOk = false; }
  return d;
}
export const S = load();
export function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); storageOk = true; } catch (e) { storageOk = false; } return storageOk; }
