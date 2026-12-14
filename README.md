# Neon Tag Arena

A kid-friendly 3D laser tag game in a glowing neon arena. Built with Three.js. It runs in the browser on phones and computers.

**Play:** https://ruralraven.github.io/neon-tag/

## Modes
- **Team Battle:** Red vs Blue, 4 against 4 (you plus 3 bots against 4 bots). The team with the most tags after 3 minutes wins.
- **Free-for-All:** you against 5 bots. The first player to 15 tags wins.
- Difficulty: Easy, Normal or Hard.

## Rules
- Hit another player with your laser to tag them. Their vest flashes and they sit out for 3 seconds, then come back at their base (safe for 2 seconds).
- Your blaster has 5 quick shots, then it recharges for a moment.
- Power-ups: ⚡ Rapid Fire, 🛡️ Shield bubble, 👟 Speed Boots, 📡 Scanner (enemies show on the mini-map for 10 seconds).
- Your best score for each mode is saved on your device.

## Controls
**Computer:** WASD to move, mouse to aim (click the game first), left click to fire, Shift to sprint, Space to jump, Esc to pause, N for sound on or off.

**Phone:** slide your thumb on the left side to move (push all the way to run), drag on the right side to aim, and use the big FIRE and JUMP buttons. ⏸ pauses. Phones get a lighter graphics mode and a little aim help.

## Code
- `index.html`, `css/style.css`
- `js/main.js`: game rules, input, HUD, camera, loop
- `js/arena.js`: arena layout, collisions, ray casts and the bot path grid
- `js/bots.js`: bot brains (patrol, chase, strafe, cover, power-ups)
- `js/actors.js`: the cartoon players and toy blasters
- `js/audio.js`: sound effects made with WebAudio
- `vendor/three.module.min.js`: Three.js r170

Add `?lite=1` or `?lite=0` to the link to force the light graphics mode on or off.
