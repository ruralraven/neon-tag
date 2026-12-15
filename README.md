# Neon Tag Arena (v3.5)

A kid-friendly **first-person** 3D laser tag game with toy lasers, glowing neon arenas and friendly robot bots. Built with Three.js. Runs in the browser on phones and computers. No blood, no real guns.

**Play:** https://ruralraven.github.io/neon-tag/

On an iPhone: open the link in Safari, tap Share, then "Add to Home Screen".

## What's new in v3.5: the Crystal Cave look
- New dark, moody, glowing look for the whole game, inspired by a huge crystal cave. Everything is still a laser tag arena.
- **Crystal Cave** is the showcase: a big gorge with rough, jagged rock walls, rocky cover, and huge faceted crystals in cyan, magenta and purple. The crystals light up the rock around them. Haze in the distance (FogExp2) makes the cave look deep.
- **Neon City** and **Space Station** keep their own style but are darker, with fog, coloured light and glowing crystal accents on pillars, wall corners, sky decks and the station core.
- Laser-tag details: glowing team base pads with light beams, a glowing boundary line around each arena, and laser-tag vests with 4 glowing hit sensors (chest, back and both shoulders) on every robot.
- The title screen and menus show a slow, low camera flying through the crystal cave.
- All the textures are drawn in code (noise-based rock with bump maps), so there are no image files.
- Computers get bloom glow and up to 6 coloured lights near crystals. If the computer is slow, Auto quality turns the glow and those lights off. Phones use a fast fake glow (bright crystals plus soft glow sprites), with no extra lights and no bloom.
- Saves from v3 still work.

## What's new in v3
- **3 arenas** (pick on the "Choose your match" screen):
  - 🌆 **Neon City**: the classic city arena, now with jump pads up to the side platforms.
  - 🚀 **Space Station**: low gravity (float higher), a glowing core, sky decks and jump pads, floating crates.
  - 💎 **Crystal Cave**: glowing crystals, bouncy pads and 4 lifts that go up and down.
- **3 modes**:
  - 🔵 **Team Tag**: Red vs Blue, 4 against 4, team scores. The podium shows the winning team's top 3 and tells you your place out of 8.
  - 🎯 **Free-for-All**: you against 5 bots. First to 15 tags wins.
  - 👑 **King of the Hill**: stand in the glowing hill to get 1 point every second. The hill moves every 40 seconds. First to 60 points wins (3-minute setting).
- **Power-ups appear during matches**: arena pads plus floating pickups with a light beam. ⚡ Rapid Fire, 🛡️ Shield, 👟 Speed Boots, 📡 Scanner, 🦘 Super Jump, and 🪙 Coin Bubbles (+5 coins, only you can grab them).
- **Smarter bots** with fun names (Sir Zaps-a-Lot, Laser Llama, Turbo Taco...). Easy, Normal or Hard. They hide behind cover, strafe, grab power-ups, jump, go for the hill, and on Normal/Hard they use different guns.
- **New gun: Bounce Laser** (🪙 400). Its beam bounces off walls 2 times, so you can tag around corners.
- **Gun upgrades** in the shop for every gun: **+1 Shot** (Rapid Zapper: +3 Shots) and **Fast Recharge**, 2 levels each, 🪙 80 then 🪙 160.
- **Colours tab in the shop**:
  - Suits (your glove, and your robot in Free-for-All and King of the Hill): Neon Blue free, Hot Pink 100, Lime Zap 100, Sunset Orange 150 (Level 2), Ice Crystal 200 (Level 3), Golden Hero 400 (Level 5), Rainbow 600 (Level 8).
  - Laser colours: Gun Colour free, Pink Pop 80, Toxic Green 80, Star White 120 (Level 2), Gold Rush 250 (Level 4), Rainbow Beam 400 (Level 6).
- **XP and levels** with rank badges: 🔰 Rookie, ⭐ Cadet (3), 🌟 Ranger (5), 🎖️ Captain (8), 🏅 Ace (12), 💫 Star Agent (16), 👑 Legend (20), 🏆 Mega Legend (30).
- **Daily reward**: 30, 40, 50, 60, 80, 100, then 150 coins for coming back days in a row.
- **12 achievements** (+50 coins each) and a **Stats** screen (matches, wins, podiums, tags, accuracy, best streak, time played).
- **Settings**: mouse and touch sensitivity, graphics quality (Auto / Low / High), sound volume, music on/off and volume, match length (2, 3 or 5 minutes), screen shake on/off.
- **How to Play** tutorial (5 short pages). It opens by itself the first time.
- **Juicier graphics and sound**: glow (bloom) on computers, hit sparks, tag bursts, screen shake, kill feed, hit markers, red arrows that show where shots came from, an animated title screen, a different sound for each gun, footsteps, power-up sounds and background music (🔊 button or N to mute).
- Saves from v2 move over automatically, so you keep your coins, guns and boosts.

## Guns
| Gun | Price | What it does |
| --- | --- | --- |
| Starter Blaster | free | 5 quick shots, then a short recharge |
| Rapid Zapper | 150 | very fast, 12-shot clip, short range |
| Long-Range Beam | 250 | slow, reaches the whole arena, zooms in |
| Spread Shot | 300 | 3 beams in a fan, great up close |
| Bounce Laser | 400 | beam bounces off walls 2 times |
| Charge Cannon | 500 | hold to charge, a full charge goes through everyone |

Coins after each match: 1st = 100, 2nd = 60, 3rd = 30, everyone else = 10, plus 20 if your team wins Team Tag. Only 1st, 2nd and 3rd stand on the podium.

## Controls
**Computer:** WASD move, mouse aim (click the game first), click fire (hold for the Charge Cannon), 1-6, Q or the mouse wheel switch guns, Shift sprint, Space jump, Esc or P pause, N sound.

**Phone:** left thumb slides to move (push all the way to run), drag the right side to aim, big FIRE and JUMP buttons, GUN button to switch guns, ⏸ to pause.

## Code
- `index.html`, `css/style.css`, `logo.svg` / `logo.png`, `icons/`
- `js/main.js`: rules, modes, input, first-person camera, HUD, podium, menus, loop
- `js/arena.js`: the 3 arenas (layouts, jump pads, lifts, themes), collision and bot paths
- `js/guns.js`: guns, upgrades, suits and laser colours, first-person gun models
- `js/progress.js`: XP, ranks, achievements, daily reward
- `js/fx.js`: particles, sparks, beams and the bloom glow
- `js/shop.js`, `js/save.js` (saved in localStorage as `neontag.v3`), `js/bots.js`, `js/actors.js`, `js/audio.js`
- `vendor/three.module.min.js` (Three.js r170) and `vendor/addons/` (bloom post-processing)

Phones get an automatic lite mode (no bloom, fewer lights and particles, no reflections). Add `?lite=1` or `?lite=0` to force it, or `?quality=low|high`.
