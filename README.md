# claude-tests

## Emberfox

A small browser platformer with no engine, no build step and no asset files. Open `index.html` to play.

Move with the arrow keys or A/D, jump with Space (hold for height), P pauses, R restarts the level, M mutes. Touch buttons appear on phones.

- `js/levels.js`: level maps and colours. Start here to change or add a level.
- `js/engine.js`: physics, enemies and rules. The numbers at the top set how movement feels.
- `js/draw.js`: all the art, drawn as shapes.
- `js/audio.js`: synthesised sound effects and music.
- `js/main.js`: menus, input, saving and the frame loop.

`node test/solve.js` checks that every level can still be finished without taking damage. Run it after changing a level or the movement numbers.
