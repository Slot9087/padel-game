# Padel prototype

A browser prototype to test whether the game is fun before choosing an engine for the store version.

## Play

- On this PC: double-click `index.html`.
- On a phone (same wifi): run `node tools/serve.js`, then open the "On your phone" address it prints.

Controls: left thumb (or arrow keys / WASD) to move; DRIVE, LOB, SMASH buttons (keys J, K, L) to hit; hold left or right while hitting to aim. Pause with the button top-left, or P / Escape.

## What is in it

- Career: a ladder of 15 opponent pairs in five tiers (level 1 to 10, four playing styles). Each has a scouting report and a bonus goal. First wins and bonus goals earn skill points for Speed, Control and Power.
- Quick match: doubles against two computer opponents. Rules, opponent level (1 to 10) and opponent style are set in Settings.
- Six shots on three buttons: Drive, Lob, Chiquita for a low ball; Bandeja, Vibora, Smash for a ball above the head.
- Post-match analysis: four scores (shots in, right shot, depth, at the net), a map of where your shots landed, what went well, what to work on, with a link to the matching drill.
- Drills: seven ten-ball lessons with a star rating; best scores are saved.
- Design your player: name, build, skin, hair, headwear, kit, racket, playing hand.
- Settings, career progress, player design and drill scores are saved in the browser on that device.

## Files

- `src/sim.js` ball physics, padel rules, scoring, AI players, coaching tips, drills. No drawing code.
- `src/analysis.js` post-match analysis. `src/career.js` the career ladder data.
- `src/render.js` drawing (court, players, score, overlays).
- `src/main.js` menus, saved settings, input, sound, game loop.
- `tools/simtest.js` headless checks for rallies, scoring rules, drills, opponent levels and styles, and the analysis: `node tools/simtest.js`.
