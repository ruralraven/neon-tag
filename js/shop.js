// The shop: guns (owned forever) with upgrades, power-ups for the next match, and suit and laser colours.
import { GUNS, hex, UPG_COST, UPG_MAX, upgOf, SUITS, LASERS } from './guns.js?v=35';
import { S, save, storageOk } from './save.js?v=35';
import { levelInfo } from './progress.js?v=35';
import { sfx } from './audio.js?v=35';

export const BOOSTS = [
  { id: 'shield', icon: '🛡️', name: 'Shield', price: 40, color: '#22e6ff', desc: 'Start the next match with a bubble that blocks lasers.' },
  { id: 'speed', icon: '👟', name: 'Speed Boots', price: 30, color: '#39ff88', desc: 'Start the next match running faster.' },
  { id: 'rapid', icon: '⚡', name: 'Rapid Fire', price: 40, color: '#ffd23f', desc: 'Start the next match with super fast, unlimited shots.' },
  { id: 'scanner', icon: '📡', name: 'Scanner', price: 30, color: '#ff2bd6', desc: 'Start the next match seeing enemies on the mini-map.' },
  { id: 'jump', icon: '🦘', name: 'Super Jump', price: 30, color: '#ff8a2a', desc: 'Start the next match jumping extra high.' },
];
const $ = id => document.getElementById(id);
const icons = {};
function iconURL(d) {
  if (icons[d.id]) return icons[d.id];
  const c = document.createElement('canvas'); c.width = 240; c.height = 120; const g = c.getContext('2d'); const col = hex(d.color);
  g.translate(120, 62); g.lineJoin = 'round'; g.lineCap = 'round';
  const body = (x, y, w, h, f) => { g.fillStyle = f; g.beginPath(); g.roundRect(x, y, w, h, h / 2); g.fill(); };
  const glow = (x, y, r) => { g.save(); g.shadowColor = col; g.shadowBlur = 22; g.fillStyle = col; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.restore(); };
  const grip = (x) => { g.fillStyle = '#2a3050'; g.save(); g.translate(x, 10); g.rotate(-0.25); g.beginPath(); g.roundRect(-9, 0, 18, 44, 6); g.fill(); g.restore(); };
  if (d.id === 'starter') { grip(-30); body(-80, -16, 140, 32, '#eef1ff'); glow(70, 0, 13); body(-20, -22, 50, 8, col); body(-96, -10, 24, 20, col); }
  else if (d.id === 'zapper') { grip(-20); body(-80, -26, 100, 52, col); body(-70, -34, 70, 10, '#eef1ff'); for (const y of [-14, 0, 14]) { body(20, y - 5, 70, 10, '#eef1ff'); glow(92, y, 6); } }
  else if (d.id === 'beam') { grip(-40); body(-90, -14, 80, 30, '#eef1ff'); body(-20, -8, 120, 14, '#eef1ff'); body(-50, -32, 70, 16, '#2a3050'); glow(22, -24, 7); glow(108, 0, 8); body(30, -12, 6, 22, col); body(70, -12, 6, 22, col); }
  else if (d.id === 'spread') { grip(-30); body(-80, -24, 90, 48, col); glow(10, 0, 18); for (const a of [-0.35, 0, 0.35]) { g.save(); g.translate(12, 0); g.rotate(a); body(0, -7, 80, 14, '#eef1ff'); g.restore(); glow(12 + Math.cos(a) * 88, Math.sin(a) * 88, 8); } }
  else if (d.id === 'bounce') { grip(-30); body(-80, -18, 110, 36, '#eef1ff'); body(-50, -28, 60, 10, col); g.strokeStyle = col; g.lineWidth = 4; g.save(); g.shadowColor = col; g.shadowBlur = 12; for (const x of [-10, 6, 22]) { g.beginPath(); g.ellipse(x, 0, 6, 20, 0, 0, 7); g.stroke(); } g.restore(); g.save(); g.translate(30, 0); for (const a of [-0.3, 0.3]) { g.save(); g.rotate(a); body(0, -5, 60, 10, '#eef1ff'); g.restore(); glow(Math.cos(a) * 64, Math.sin(a) * 64, 7); } g.restore(); g.strokeStyle = col; g.setLineDash([6, 6]); g.lineWidth = 3; g.beginPath(); g.moveTo(98, -26); g.lineTo(112, -40); g.lineTo(118, -10); g.stroke(); g.setLineDash([]); }
  else { grip(-50); body(-90, -20, 90, 40, '#eef1ff'); body(-10, -34, 70, 68, col); g.strokeStyle = col; g.lineWidth = 5; g.save(); g.shadowColor = col; g.shadowBlur = 14; g.beginPath(); g.ellipse(25, 0, 14, 44, 0, 0, 7); g.stroke(); g.restore(); glow(84, 0, 24); }
  return (icons[d.id] = c.toDataURL('image/png'));
}
const bar = n => '<span class="bar">' + [1, 2, 3, 4, 5].map(i => '<i' + (i <= n ? ' class="on"' : '') + '></i>').join('') + '</span>';
const stars = n => '<span class="stars">' + '●'.repeat(n) + '○'.repeat(UPG_MAX - n) + '</span>';
export function robotSVG(color) {
  const fill = color < 0 ? 'url(#rbw)' : hex(color);
  return '<svg class="bot" viewBox="0 0 64 64" aria-hidden="true"><defs><linearGradient id="rbw" x1="0" x2="1"><stop offset="0" stop-color="#ff3b5c"/><stop offset=".25" stop-color="#ffd23f"/><stop offset=".5" stop-color="#39ff88"/><stop offset=".75" stop-color="#22e6ff"/><stop offset="1" stop-color="#b45cff"/></linearGradient></defs>' +
    '<rect x="16" y="34" width="32" height="24" rx="10" fill="#d5dbf5"/><rect x="14" y="42" width="36" height="6" rx="3" fill="' + fill + '"/>' +
    '<rect x="14" y="8" width="36" height="26" rx="13" fill="#d5dbf5"/><rect x="18" y="16" width="28" height="9" rx="4" fill="' + fill + '"/>' +
    '<circle cx="12" cy="21" r="4" fill="' + fill + '"/><circle cx="52" cy="21" r="4" fill="' + fill + '"/><line x1="40" y1="8" x2="42" y2="2" stroke="#2a3050" stroke-width="2"/><circle cx="42" cy="2" r="2.5" fill="' + fill + '"/></svg>';
}
function beamSVG(color) {
  const fill = color < 0 ? 'url(#rbw2)' : color === 0 ? '#22e6ff' : hex(color);
  return '<svg class="bot" viewBox="0 0 64 64" aria-hidden="true"><defs><linearGradient id="rbw2" x1="0" x2="1"><stop offset="0" stop-color="#ff3b5c"/><stop offset=".33" stop-color="#ffd23f"/><stop offset=".66" stop-color="#39ff88"/><stop offset="1" stop-color="#b45cff"/></linearGradient></defs>' +
    '<rect x="4" y="28" width="56" height="8" rx="4" fill="' + fill + '" opacity=".45"/><rect x="4" y="30.5" width="56" height="3" rx="1.5" fill="#fff"/><circle cx="58" cy="32" r="6" fill="' + fill + '"/>' + (color === 0 ? '<text x="32" y="56" font-size="10" text-anchor="middle" fill="#9aa6d8">per gun</text>' : '') + '</svg>';
}
let tab = 'guns';
export function setTab(t) {
  tab = t;
  for (const b of $('shop-tabs').querySelectorAll('button')) b.classList.toggle('on', b.dataset.tab === t);
  for (const id of ['guns', 'boosts', 'skins']) $('tab-' + id).classList.toggle('hidden', id !== t);
  $('shop').querySelector('.shopbody').scrollTop = 0;
}
const need = p => '🪙 ' + p + ' · need ' + (p - S.coins) + ' more';
export function renderShop() {
  $('shop-coins').textContent = '🪙 ' + S.coins;
  let h = '';
  for (const d of GUNS) {
    const owned = S.owned.includes(d.id), eq = S.equipped === d.id;
    let btn;
    if (eq) btn = '<button type="button" class="buy eq" disabled>✓ Equipped</button>';
    else if (owned) btn = '<button type="button" class="buy" data-equip="' + d.id + '">Equip</button>';
    else if (S.coins >= d.price) btn = '<button type="button" class="buy can" data-gun="' + d.id + '">Buy · 🪙 ' + d.price + '</button>';
    else btn = '<button type="button" class="buy no" data-gun="' + d.id + '">' + need(d.price) + '</button>';
    let up = '';
    if (owned) {
      const u = upgOf(d.id);
      const ub = (k, label) => { const lv = u[k]; if (lv >= UPG_MAX) return '<button type="button" class="upg max" disabled>' + label + ' ' + stars(lv) + ' MAX</button>'; const c = UPG_COST[lv]; return '<button type="button" class="upg ' + (S.coins >= c ? 'can' : 'no') + '" data-upg="' + d.id + ':' + k + '">' + label + ' ' + stars(lv) + ' · 🪙 ' + c + '</button>'; };
      up = '<div class="upgs">' + ub('clip', d.id === 'zapper' ? '+3 Shots' : '+1 Shot') + ub('rech', 'Fast Recharge') + '</div>';
    }
    h += '<div class="item' + (eq ? ' on' : '') + '" style="--c:' + hex(d.color) + '"><img class="ic" alt="" src="' + iconURL(d) + '"><div class="inf"><div class="nm">' + d.name + (owned ? ' <small>owned</small>' : '') + '</div><div class="ds">' + d.desc + '</div>' +
      '<div class="st"><span>Fire rate ' + bar(d.rate) + '</span><span>Range ' + bar(d.rng) + '</span><span>Ammo ' + bar(d.ammo) + '</span></div></div>' + btn + up + '</div>';
  }
  $('shop-guns').innerHTML = h;
  h = '';
  for (const b of BOOSTS) {
    const n = S.boosts[b.id] || 0, can = S.coins >= b.price;
    h += '<div class="item boost" style="--c:' + b.color + '"><div class="ic em">' + b.icon + '</div><div class="inf"><div class="nm">' + b.name + ' <small>you have ' + n + '</small></div><div class="ds">' + b.desc + '</div></div>' +
      '<button type="button" class="buy ' + (can ? 'can' : 'no') + '" data-boost="' + b.id + '">' + (can ? 'Buy · 🪙 ' + b.price : need(b.price)) + '</button></div>';
  }
  $('shop-boosts').innerHTML = h;
  const lvl = levelInfo().lvl;
  const skin = (list, owned, cur, kind, art) => list.map(x => {
    const own = owned.includes(x.id), on = cur === x.id, locked = lvl < x.level;
    let btn;
    if (on) btn = '<button type="button" class="buy eq" disabled>✓ On</button>';
    else if (own) btn = '<button type="button" class="buy" data-wear="' + kind + ':' + x.id + '">Use</button>';
    else if (locked) btn = '<button type="button" class="buy no" data-skin="' + kind + ':' + x.id + '">🔒 Level ' + x.level + '</button>';
    else btn = '<button type="button" class="buy ' + (S.coins >= x.price ? 'can' : 'no') + '" data-skin="' + kind + ':' + x.id + '">🪙 ' + x.price + '</button>';
    const c = x.color < 0 ? '#ffffff' : x.color === 0 ? '#22e6ff' : hex(x.color);
    return '<div class="skin' + (on ? ' on' : '') + '" style="--c:' + c + '">' + art(x.color) + '<div class="nm">' + x.name + '</div>' + btn + '</div>';
  }).join('');
  $('shop-suits').innerHTML = skin(SUITS, S.suits, S.suit, 'suit', robotSVG);
  $('shop-lasers').innerHTML = skin(LASERS, S.lasers, S.laser, 'laser', beamSVG);
  if (!storageOk) $('shop-note').textContent = '⚠️ Your browser is not letting this game save. Turn off Private Browsing to keep your coins.';
}
function note(t) { $('shop-note').textContent = t; }
export function initShop(hooks) {
  $('shop-tabs').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { sfx.click(); setTab(b.dataset.tab); } });
  $('shop').addEventListener('click', e => {
    const gb = e.target.closest('[data-gun]'), eb = e.target.closest('[data-equip]'), bb = e.target.closest('[data-boost]'), ub = e.target.closest('[data-upg]'), sb = e.target.closest('[data-skin]'), wb = e.target.closest('[data-wear]');
    const done = msg => { save(); hooks.changed(); renderShop(); note(msg); };
    if (gb) {
      const d = GUNS.find(x => x.id === gb.dataset.gun);
      if (S.owned.includes(d.id)) return;
      if (S.coins < d.price) { sfx.empty(); note('You need ' + (d.price - S.coins) + ' more coins for the ' + d.name + '. Play a match to earn some!'); return; }
      S.coins -= d.price; S.owned.push(d.id); S.equipped = d.id; sfx.power(); hooks.equip(d); done('You bought the ' + d.name + ' and equipped it! It is yours forever.');
    } else if (eb) {
      const d = GUNS.find(x => x.id === eb.dataset.equip); if (!S.owned.includes(d.id)) return;
      S.equipped = d.id; sfx.click(); hooks.equip(d); done(d.name + ' equipped.');
    } else if (bb) {
      const b = BOOSTS.find(x => x.id === bb.dataset.boost);
      if (S.coins < b.price) { sfx.empty(); note('You need ' + (b.price - S.coins) + ' more coins for ' + b.name + '.'); return; }
      S.coins -= b.price; S.boosts[b.id] = (S.boosts[b.id] || 0) + 1; sfx.power(); done(b.name + ' is ready for your next match!');
    } else if (ub) {
      const [id, k] = ub.dataset.upg.split(':'), d = GUNS.find(x => x.id === id), u = Object.assign({ clip: 0, rech: 0 }, S.upg[id]);
      if (u[k] >= UPG_MAX) return;
      const c = UPG_COST[u[k]];
      if (S.coins < c) { sfx.empty(); note('You need ' + (c - S.coins) + ' more coins for this upgrade.'); return; }
      S.coins -= c; u[k]++; S.upg[id] = u; sfx.power(); hooks.equip(GUNS.find(x => x.id === S.equipped));
      done(d.name + (k === 'clip' ? ' now holds more shots!' : ' now recharges faster!'));
    } else if (sb) {
      const [kind, id] = sb.dataset.skin.split(':'), list = kind === 'suit' ? SUITS : LASERS, x = list.find(o => o.id === id), owned = kind === 'suit' ? S.suits : S.lasers;
      if (owned.includes(id)) return;
      if (levelInfo().lvl < x.level) { sfx.empty(); note(x.name + ' unlocks at Level ' + x.level + '. Play matches to earn XP!'); return; }
      if (S.coins < x.price) { sfx.empty(); note('You need ' + (x.price - S.coins) + ' more coins for ' + x.name + '.'); return; }
      S.coins -= x.price; owned.push(id); if (kind === 'suit') S.suit = id; else S.laser = id; sfx.power(); done('You got ' + x.name + '! It is on now.');
    } else if (wb) {
      const [kind, id] = wb.dataset.wear.split(':'); if (kind === 'suit') S.suit = id; else S.laser = id; sfx.click(); done('Looking great!');
    }
  });
}
