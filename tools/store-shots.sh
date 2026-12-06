#!/bin/sh
# Captures the Google Play phone screenshots into store/screenshots/ (1080 x 1920 PNG each).
# Run from Git Bash in the project folder:   sh tools/store-shots.sh
# Needs the local server running first:      node tools/serve.js   (serves http://localhost:8377)
# Safe to re-run whenever the art changes; it overwrites the previous set.
export PUPPETEER_CACHE_DIR="D:/Android/puppeteer"
export MSYS_NO_PATHCONV=1   # stops Git Bash rewriting the "/" page address into a Windows path
cd "$(dirname "$0")/.." || exit 1
OUT=store/screenshots
mkdir -p "$OUT"
SIZE="--w 540 --h 960"   # rendered at 2x by tools/shot.js = 1080 x 1920
fail=0
shot() { # shot <name> <url> <wait ms> <after ms> <js to run in the page>
  node tools/shot.js "$2" "$OUT/$1.png" $SIZE --wait "$3" --after "$4" --eval "$5" || fail=1
}

# The headless browser draws slowly, so game time is moved on by hand rather than by waiting.
# P = the game's test hooks, g = the current match.
HOOK="var P=window.__padel; var g=P.game;"
# Lets the computer play the user's player, so a rally or a whole match can be shown without touch input.
AUTOPLAY="g.players[0].human=false; g.start();"
# rally(s) plays on to the next rally, then s seconds into it, so the ball is caught in flight.
RALLY="function rally(s){for(var i=0;i<3000 && g.state!=='rally';i++) step(1/60); step(s);}"
# step(s) plays s seconds of game time instantly.
STEP="function step(s){for(var i=0;i<s*60 && g.state!=='over';i++) g.update(1/60,{mx:0,my:0,aim:0,shot:null});}"
# Plays the current match to the end, then opens the analysis screen.
FINISH="step(3600); P.showAnalysis();"
# Opens the Technique screen and starts the demonstration for stroke number $1 in the list (4 = bandeja).
coach() { echo "document.querySelector('[data-go=technique]').click(); document.querySelectorAll('#techList button')[$1].click(); window.__padel.coach.t=$2;"; }

# 1. Main menu
shot 01-menu "/" 3500 500 "void 0"
# 2. A match in play (a rally a few seconds in)
shot 02-match "/?seed=11" 3000 1500 "window.__padel.startMatch(); $HOOK $AUTOPLAY $STEP $RALLY step(${MATCH_SECONDS:-150}); rally(1.2); void 0"
# 3. Technique coaching: the stroke demonstration, at the contact step
shot 03-coaching "/" 3000 1200 "$(coach 4 2.0) void 0"
# 4. Technique coaching: your turn, trace the swing
shot 04-trace-the-swing "/" 3000 1200 "$(coach 4 4.3) void 0"
# 5. A drill
shot 05-drill "/?seed=3" 3000 1500 "window.__padel.startDrill('lob'); $HOOK g.start(); $STEP $RALLY rally(${DRILL_SECONDS:-0.7}); void 0"
# 6. Post-match analysis
shot 06-analysis "/?seed=5" 3000 1200 "window.__padel.startMatch(); $HOOK $AUTOPLAY $STEP $FINISH void 0"
# 7. Career ladder
shot 07-career "/" 3000 800 "document.querySelector('[data-go=career]').click(); void 0"
# 8. Technique list
shot 08-technique-list "/" 3000 800 "document.querySelector('[data-go=technique]').click(); void 0"

ls -la "$OUT"
[ "$fail" = 0 ] && echo "screenshots done: look at each one before uploading" || { echo "AT LEAST ONE SCREENSHOT FAILED"; exit 1; }
