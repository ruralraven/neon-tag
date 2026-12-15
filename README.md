# Neon Tag Arena (v2)

A kid-friendly **first-person** 3D laser tag game in a glowing neon arena. Built with Three.js. Runs in the browser on phones and computers.

**Play:** https://ruralraven.github.io/neon-tag/

On an iPhone: open the link in Safari, tap Share, then "Add to Home Screen".

## Modes
- **Team Battle:** Red vs Blue, 4 against 4 (you plus 3 bots against 4 bots). 3 minutes.
- **Free-for-All:** you against 5 bots. First to 15 tags wins.
- Difficulty: Easy, Normal or Hard.

## v2 features
- First-person view with your toy laser gun in the lower right (recoil and glow when you fire).
- 5 laser guns (switch with 1-5, the mouse wheel, or the GUN button on a phone):

| Gun | Price | What it does |
| --- | --- | --- |
| Starter Blaster | free | 5 quick shots, then a short recharge |
| Rapid Zapper | 150 | very fast, 12-shot clip, short range |
| Long-Range Beam | 250 | slow, reaches the whole arena, zooms in |
| Spread Shot | 300 | 3 beams in a fan, great up close |
| Charge Cannon | 500 | hold to charge, a full charge pierces through everyone |

- Results podium after each match (only 1st, 2nd and 3rd are shown).
- Coins: 1st = 100, 2nd = 60, 3rd = 30, everyone else = 10. Saved in localStorage.
- Shop (title screen and after each match): buy guns once and keep them forever, and buy Shield, Speed Boots, Rapid Fire and Scanner to start the next match with.
- Richer arena: pillars, crates, glowing trims, floor reflections (computers), a neon city sky, shockwave rings and sparks when someone is tagged, robot players with team-coloured visors.
- Phones get an automatic lite mode (lower pixel ratio, fewer lights and particles, no reflections).

## Controls
**Computer:** WASD move, mouse aim (click the game first), click fire (hold to charge the Charge Cannon), 1-5 or mouse wheel switch guns, Shift sprint, Space jump, Esc pause, N sound.

**Phone:** left thumb slides to move (push all the way to run), drag the right side to aim, big FIRE and JUMP buttons, GUN button to switch guns, ⏸ to pause.

## Code
- `index.html`, `css/style.css`, `logo.svg` / `logo.png`, `icons/`
- `js/main.js`: rules, input, first-person camera, HUD, podium, loop
- `js/guns.js`: gun stats and first-person gun models
- `js/shop.js`, `js/save.js`: shop and saved progress
- `js/arena.js`, `js/bots.js`, `js/actors.js`, `js/audio.js`
- `vendor/three.module.min.js`: Three.js r170

Add `?lite=1` or `?lite=0` to force the light graphics mode on or off.
