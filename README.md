# claude-tests

## Blackout

A grounded first-person shooter for the browser. The planned mission: the power is out, you are an ex-soldier who lives in the building, and you fight your way up to a witness on the top floor.

What exists now is a test level, `blackout/index.html`: one dark flat, one pistol, one gunman and one neighbour. Once he is down, your neighbour follows you out while a second gunman comes up in the lift, and you leave by the stairs. Look at your neighbour to tell them to wait or follow. Shout "hands up" (V, or the button that appears when you aim at someone on a phone) and a gunman may give up; it works best when he hasn't seen you, is hurt or is reloading. Shooting a man who has given up ends the run. Positions change every run. Open it to play; there is no build step.

- `js/flat.js`: rooms, doors, the lift, furniture, what bullets pass through, path finding
- `js/minds.js`: how the gunman and neighbour behave (reaction times and accuracy are here, and so is how your neighbour follows, waits and runs for cover; `odds` decides who gives up)
- `js/main.js`: movement, shooting, reloading, menus (speeds and damage are at the top; `runLift` times the second gunman)
- `js/clothes.js`: the coats, scarf and shoes in the hall
- `js/people.js`, `js/gun.js`, `js/scene.js`, `js/textures.js`, `js/view.js`: bodies, weapons, rooms, surfaces, lighting
- `js/audio.js`: synthesised sound
- `js/words.js`: every phrase the game shows, in French. The code is written in English and looks phrases up here. The language switch is in the main menu
- `js/voices.js`, `js/voices-fr.js`: the recorded lines (AI-generated voices), stored as MP3. The French ones and the newer English ones were made with Kokoro (Apache 2.0), whose French voice was trained on the SIWIS recordings (CC BY 4.0)
- `vendor/three.min.js`: three.js r160 (MIT), for 3D drawing

On a phone there are four thumb buttons: Fire, Aim, Crouch and Reload (with your ammo count). The left thumb moves from wherever it lands, the right thumb looks, holding Fire aims and keeps shooting, and doors open when you walk into them. The touch code is in `js/main.js`, under "help for thumbs" and "Touch".

Pausing offers Resume, Restart and Main menu. `manifest.json`, `sw.js` and `icons/` let the game be installed to a phone's home screen and run offline. That needs the `blackout` folder to be served from its own web address.

`node blackout/test/flat.test.js` checks that every room and hiding place can be reached. Run it after moving walls or furniture. `node blackout/test/words.test.js` checks that nothing is missing in French. Run it after adding or changing any text.
