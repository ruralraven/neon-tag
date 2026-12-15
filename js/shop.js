// The shop: buy guns once (own them forever) and power-ups for the next match.
import { GUNS, hex } from './guns.js';
import { S, save, storageOk } from './save.js';
import { sfx } from './audio.js';

export const BOOSTS = [
  { id: 'shield', icon: '🛡️', name: 'Shield', price: 40, color: '#22e6ff', desc: 'Start the next match with a bubble that blocks lasers.' },
  { id: 'speed', icon: '👟', name: 'Speed Boots', price: 30, color: '#39ff88', desc: 'Start the next match running faster.' },
  { id: 'rapid', icon: '⚡', name: 'Rapid Fire', price: 40, color: '#ffd23f', desc: 'Start the next match with super fast, unlimited shots.' },
  { id: 'scanner', icon: '📡', name: 'Scanner', price: 30, color: '#ff2bd6', desc: 'Start the next match seeing enemies on the mini-map.' },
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
  else { grip(-50); body(-90, -20, 90, 40, '#eef1ff'); body(-10, -34, 70, 68, col); g.strokeStyle = col; g.lineWidth = 5; g.save(); g.shadowColor = col; g.shadowBlur = 14; g.beginPath(); g.ellipse(25, 0, 14, 44, 0, 0, 7); g.stroke(); g.restore(); glow(84, 0, 24); }
  return (icons[d.id] = c.toDataURL('image/png'));
}
const bar = n => '<span class="bar">' + [1, 2, 3, 4, 5].map(i => '<i' + (i <= n ? ' class="on"' : '') + '></i>').join('') + '</span>';
export function renderShop() {
  $('shop-coins').textContent = '🪙 ' + S.coins;
  let h = '';
  for (const d of GUNS) {
    const owned = S.owned.includes(d.id), eq = S.equipped === d.id;
    let btn;
    if (eq) btn = '<button type="button" class="buy eq" disabled>✓ Equipped</button>';
    else if (owned) btn = '<button type="button" class="buy" data-equip="' + d.id + '">Equip</button>';
    else if (S.coins >= d.price) btn = '<button type="button" class="buy can" data-gun="' + d.id + '">Buy · 🪙 ' + d.price + '</button>';
    else btn = '<button type="button" class="buy no" data-gun="' + d.id + '">🪙 ' + d.price + ' · need ' + (d.price - S.coins) + ' more</button>';
    h += '<div class="item' + (eq ? ' on' : '') + '" style="--c:' + hex(d.color) + '"><img class="ic" alt="" src="' + iconURL(d) + '"><div class="inf"><div class="nm">' + d.name + (owned ? ' <small>owned</small>' : '') + '</div><div class="ds">' + d.desc + '</div>' +
      '<div class="st"><span>Fire rate ' + bar(d.rate) + '</span><span>Range ' + bar(d.rng) + '</span><span>Ammo ' + bar(d.ammo) + '</span></div></div>' + btn + '</div>';
  }
  $('shop-guns').innerHTML = h;
  h = '';
  for (const b of BOOSTS) {
    const n = S.boosts[b.id], can = S.coins >= b.price;
    h += '<div class="item boost" style="--c:' + b.color + '"><div class="ic em">' + b.icon + '</div><div class="inf"><div class="nm">' + b.name + ' <small>you have ' + n + '</small></div><div class="ds">' + b.desc + '</div></div>' +
      '<button type="button" class="buy ' + (can ? 'can' : 'no') + '" data-boost="' + b.id + '">' + (can ? 'Buy · 🪙 ' + b.price : '🪙 ' + b.price + ' · need ' + (b.price - S.coins) + ' more') + '</button></div>';
  }
  $('shop-boosts').innerHTML = h;
  if (!storageOk) $('shop-note').textContent = '⚠️ Your browser is not letting this game save. Turn off Private Browsing to keep your coins.';
}
function note(t) { $('shop-note').textContent = t; }
export function initShop(hooks) {
  $('shop').addEventListener('click', e => {
    const gb = e.target.closest('[data-gun]'), eb = e.target.closest('[data-equip]'), bb = e.target.closest('[data-boost]');
    if (gb) {
      const d = GUNS.find(x => x.id === gb.dataset.gun);
      if (S.owned.includes(d.id)) return;
      if (S.coins < d.price) { sfx.empty(); note('You need ' + (d.price - S.coins) + ' more coins for the ' + d.name + '. Play a match to earn some!'); return; }
      S.coins -= d.price; S.owned.push(d.id); S.equipped = d.id; save(); sfx.power(); hooks.equip(d); hooks.changed(); renderShop(); note('You bought the ' + d.name + ' and equipped it! It is yours forever.');
    } else if (eb) {
      const d = GUNS.find(x => x.id === eb.dataset.equip); if (!S.owned.includes(d.id)) return;
      S.equipped = d.id; save(); sfx.click(); hooks.equip(d); hooks.changed(); renderShop(); note(d.name + ' equipped.');
    } else if (bb) {
      const b = BOOSTS.find(x => x.id === bb.dataset.boost);
      if (S.coins < b.price) { sfx.empty(); note('You need ' + (b.price - S.coins) + ' more coins for ' + b.name + '.'); return; }
      S.coins -= b.price; S.boosts[b.id]++; save(); sfx.power(); hooks.changed(); renderShop(); note(b.name + ' is ready for your next match!');
    }
  });
}
