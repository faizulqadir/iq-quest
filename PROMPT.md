# IQ Quest: build brief (final, replaces the original 22-part prompt)

**Goal.** One free game for ages 9+ that teaches logic, coding, AI, memory and general knowledge through play. It runs on every phone, tablet and computer from one link, installs to the home screen and works offline.

**Stack.** Plain HTML, CSS and JavaScript as an installable web app. No engine, framework, build step, server, accounts, ads or purchases. All art is SVG drawn in code and all sound is synthesised, so there is nothing to license except two open fonts.

**Content**
- 5 worlds x 10 missions + 1 hidden mission each = 55. Mission 10 of each world is a boss; mission 50 is GLITCH.
- 15 reusable mini-games. A mission is data: a list of stages, each naming a mini-game and its settings. No mission gets its own code.
- Puzzles are generated where possible, so replays differ. Facts are hand-written, each with an explanation.
- Short, skippable story: BYTE the robot, five Knowledge Crystals, and the truth about GLITCH.

**Systems.** XP and levels, 1 to 3 stars (accuracy, never speed), 20 achievements, BYTE colours and hats, one daily challenge with no streak penalty, five skill bars, hints, difficulty that eases after a hard run, local save with version and backup copy.

**Rules**
1. A mistake costs stars, never progress. Bosses can be retried at once.
2. Nothing personal is collected. The save stays on the device.
3. Touch, mouse and keyboard all work. Layout holds from 360 px to desktop. Reduced motion, larger text and mute are settings.
4. Every puzzle is proven solvable by a test. Every mission is played start to finish by a browser bot before release.
5. Each mini-game exposes `auto()`, the next correct tap. The same function drives the hint button and the test bot.

**Order of work.** Logic and content with tests, then mini-games and screens, then the bot plays all 55, then visual check on phone and desktop, then publish. Commit at each step.

**Cut from the original, and why**
| Cut | Reason |
|---|---|
| Godot with five native builds | Web reaches all five platforms at once, with no store fees or signing |
| 12 status documents, 19-step task ritual, per-task records | Git history and tests already hold this |
| 13 manager classes | One small file each for logic, content, mini-games and app |
| Analytics, friend challenges, online competition | Needs a server and children's data |
| Parental control screens | Nothing to control: no chat, purchases, links or data |
| Separate artwork and audio pipeline | Drawn and synthesised in code |

**Later, only if wanted.** Wrap the same code with Capacitor for the App Store and Google Play.
