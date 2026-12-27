# IQ Quest

A free puzzle adventure for ages 9 and up. Five worlds, 55 missions, 15 mini-games: logic, coding, AI, memory and general knowledge. It runs in any modern browser on phones, tablets and computers, installs to the home screen and works offline.

No ads, purchases, accounts or data collection. Progress stays on the player's device.

## Run it

    npm start        # then open http://localhost:8123

There is no build step. To publish, upload `index.html`, `manifest.webmanifest`, `sw.js`, `css`, `js`, `fonts` and `icons` to any static web host. Raise `V` in `sw.js` with each release.

## Test it

    npm install
    npm test         # every puzzle can be solved, every question is well formed
    npm run bot      # a browser bot plays all 55 missions

## Where things are

| File | What it holds |
|---|---|
| `js/content.js` | Worlds, missions, questions, story, badges. Edit this to add content |
| `js/logic.js` | Puzzle generators and the robot program runner, no screen code |
| `js/games.js` | The 15 mini-games |
| `js/app.js` | Screens, saving, scoring, levels |
| `js/art.js`, `js/sound.js` | All drawings and sounds, made in code |
| `PROMPT.md` | The build brief and what was cut from the original |

## Credits

Fonts: Lilita One and Nunito, both under the SIL Open Font License. Everything else was made for this game.
