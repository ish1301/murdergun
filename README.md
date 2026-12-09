# Murdergun

Top-down arena shooter. Waves keep coming. Better guns and powers drop in the arena, and you have to walk over them to pick them up.

Play it at [murdergun.quizprint.ca](http://murdergun.quizprint.ca/).

## Play

WASD moves. The mouse aims. Hold click to shoot. Keys 1–5 swap guns you already picked up.

You start with the pistol. Each later gun, and each power, appears somewhere in the arena once your kill count reaches its mark. Health does not refill between waves. Contact with an enemy hurts you, with a short grace period so a pile does not end the run instantly. Gunners also shoot back.

| Gun | Kills to drop | What it does |
| --- | --- | --- |
| Pistol | start | Steady single shots |
| SMG | 6 | Fast, light shots |
| Shotgun | 16 | Five-pellet blast, short range |
| Rifle | 30 | Slow, heavy shots |
| Minigun | 48 | Very fast, light shots |

| Power | Kills to drop | Key | What it does |
| --- | --- | --- | --- |
| Blink | 10 | Space | A short dash that ignores hits |
| Nova | 22 | Q | A blast that damages and shoves nearby enemies |
| Aegis | 36 | F | A brief shield |

Your ship color and shape are cosmetic. Pick them on the menu. The choice is saved in this browser.

| Enemy | Shows up | Notes |
| --- | --- | --- |
| Drifter | wave 1 | Slow scout, 10 points |
| Dasher | wave 2 | Bursts of speed, 20 points |
| Brute | wave 3 | Slow and tough, 40 points |
| Gunner | wave 4 | Keeps its distance and shoots, 50 points |

Wave *n* spawns `4 + n * 2` enemies. Gunners stay capped early so they do not flood the arena.

## Run locally

The game is `index.html`, `styles.css`, and `game.js`. No build step.

```bash
python3 -m http.server 8765
```

Then open [http://127.0.0.1:8765/](http://127.0.0.1:8765/).

## Deploy

Publishing uses Cloudflare Workers static assets. `npm run deploy` runs Wrangler with the route in `wrangler.jsonc`. Deploy tooling is listed in `.assetsignore`, so only the game files go up.
