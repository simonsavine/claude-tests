# claude-tests

## Blackout

A grounded first-person shooter for the browser. The power is out, you are an ex-soldier who lives in the building, and you fight your way up to a witness on the top floor. Open `blackout/index.html` to play; there is no build step.

The mission has three floors and the roof, joined by a real staircase:

1. **Flat 12.** Stop the gunman, find your neighbour and bring them to the stairs. A second man comes up in the lift.
2. **Flat 16.** Find the caretaker's key to the top gate. The men there have a generator running: cutting the power at the fuse box in the corridor darkens the flat, and one of them comes out to fix it.
3. **Flat 20.** Three men are holding the witness. Get the witness to the stairs.
4. **The roof.** Start the generator behind the lift housing so the helicopter can find you, hold on for a minute with the witness, then bring them into its light.

Each floor is a checkpoint, saved on the device. Thin walls stop neither side's bullets, and lamplight shows through the holes. Shout "hands up" (V, or the button that appears when you aim at someone on a phone) and a gunman may give up; it works best when he hasn't seen you, is hurt or is reloading. Shooting a man who has given up ends the run. Walk over a gunman's rifle for a magazine, or take the rifle itself (F, or the button that appears): 20 rounds, a red-dot sight, and it keeps firing while you hold the trigger. In flats 16 and 20, and in every second wave of Hold out, one of them carries a pump shotgun you can take instead: six shells, deadly close up, weak at a distance (`SHOT` in `js/gun.js`). When it and its spare shells are used up you go back to the pistol. A gunman you leave behind can turn up again later.

Come up behind a gunman who hasn't noticed you, crouched and with the torch off, and you can take him down quietly (F, or the button that appears).

**Hold out** is a second way to play: you are in one of the three flats and they come for you in waves, by the lift and the stairs, a little more of them and a little sharper each time. Every third wave they cut your power, and from the sixth some of them wear body armour: go for the head or the legs, use a rifle, or get behind them. After each wave the game waits while you choose one of three upgrades (`PERKS` in `js/mission.js`). The most waves you have held is kept for each difficulty.

**The shotgun** loads one shell at a time (R, or the Reload button), and firing stops the loading so you can shoot. The man who carries it has six spare shells, and you can carry twelve. After every shot, and after loading an empty gun, the pump is yanked back and slammed home. The timing is in `SHOT.rack` and `SHOT.load`, and the movement in `rackAt` and `LOADING`, all in `js/gun.js`.

**A rifle you take** holds 20 rounds and reloads like the pistol: R, or the Reload button. Every gunman carries one spare rifle magazine, which you get with his rifle or by walking over him, and you can carry two (`CLIPS` in `js/main.js`). When the rifle and its spares are empty you go back to the pistol. The timing of the reload is in `RIFLE` in `js/gun.js`.

**Flashbangs** (G, or the Flash button) go where you look and go off about a second and a half after you let go. A gunman who can see the bang can't see, hear or shoot for up to 4.6 seconds, less if he is far away or facing the other way; while it lasts he is easier to talk down and can be taken down from any side. Look away or take cover, because it blinds you too. You start with two, find another on each new floor and after each wave, and can carry three.

**Run at a closed door** that opens away from you and you burst through it, and a gunman right behind it is stunned for a moment. It is loud. On a phone, **raising your sights close to a corner leans you round it**.

**Choose a floor** (on the Mission card, once you have reached flat 16) plays one floor on its own, up to the furthest you have been. Everyone starts it with the same kit, each floor keeps a best time for each difficulty, and the run you have saved is left alone (`soloRun` in `js/main.js`; the text on the cards and the rounds you start with are `about` and `spare` in `js/mission.js`).

The **practice range** on the main menu is a gutted flat with figures that count your hits and stand up again: one moves, one wears armour, one is behind plasterboard and three are in a side room. There is a rifle and a shotgun on the bench. The rifle comes back when you have used it up, and you never run out for the pistol or the shotgun. It does not touch your saved run or your best times.

There are three difficulties, a best time for each, and a daily run: the same positions for everyone that day, with a different rule for each weekday.

- `js/flat.js`: the three floor plans, the stairwell, doors, the lift, furniture, what bullets pass through, path finding
- `js/roof.js`: the roof: its layout, the men who come up and when, the generator, the rain and the helicopter. `js/voices-roof.js` has its radio lines
- `js/mission.js`: the mission floor by floor, the endings, the difficulties, the daily rules and the waves (`HOLD`). Start here to change how hard it is
- `js/minds.js`: how the gunmen and neighbour behave (reaction times and accuracy are here; `through` is shooting through walls, `fix` is going to the fuse box, `odds` decides who gives up, `hide`, `nook` and `fromCover` are taking cover, and `shy` is how long until he thinks of it)
- `js/main.js`: movement, shooting, reloading, menus, saving (speeds and damage are at the top; `stages` runs the gates, key and endings; `runLift` times the man in the lift; `wave` and `waves` run Hold out)
- `js/flashbang.js`: how a flashbang flies, who it blinds and for how long, and the throwing hand (the numbers are in `FLASH` at the top)
- `js/range.js`: the figures on the practice range. Where they stand is `targets` in `js/flat.js`
- `js/painter.js`: a helper that paints surfaces on another processor core while the game loads. `Paint` at the end of `js/textures.js` starts up to four and hands out the work; where a page can't start them, the game paints as before
- `js/clothes.js`: the coats, scarf and shoes in the hall
- `js/hands.js`, `js/hand-shape.js`: your own hands: the sculpted shape (from the WebXR input profiles, MIT licence, turned into a script by `tools/hand/make.py`), the skin, nails and sleeves. Their poses are in `js/gun.js`
- `js/rifle-shape.js`, `js/shotgun-shape.js`: the rifle's and the pump shotgun's shape and paint, made in Blender with the free Bool Tool add-on by the scripts in `tools/guns/` (`rifle.py` and `shotgun.py` are the guns, `pack.sh` puts them in the game; do not edit these by hand)
- `js/people.js`, `js/gun.js`, `js/scene.js`, `js/textures.js`, `js/view.js`: bodies, weapons, rooms, surfaces, lighting. `Kit.build` in `scene.js` cuts big shapes into blocks, so what is out of view isn't drawn
- `js/real.js`, `js/men.js`, `js/folk.js`: the realistic people. `real.js` fits a body onto the joints that `people.js` moves; `men.js` (gunmen) and `folk.js` (the three neighbours and witnesses) are the shapes, pictures and recorded walk, made by the scripts in `tools/people/` (do not edit them by hand). `real:` in a look in `main.js` says which body it uses, and `pale:` how far the torch dims for light skin and clothes
- `js/moves.js`, `js/motion.js`: how the gunmen fall, flinch, run and lean, posed on a Rigify body in Blender by `tools/moves/moves.py` (do not edit `moves.js` by hand). `motion.js` picks the movement for a hit; `steer` in `js/people.js` pulls a falling body along it while walls and furniture still stop him
- `js/audio.js`: synthesised sound, and `Late`, which fetches the recordings (voices, guns, rain) while the walls are being painted, so they are not listed in `index.html`
- `js/scans.js`: photographed surfaces (plaster, paint, tiles, parquet, wood, metal) from Poly Haven, CC0; `js/textures.js` paints the building from them
- `js/furniture.js`: furniture from Poly Haven models, CC0, made smaller by `tools/furniture/make.mjs`; `Stuff` in `js/scene.js` places it, and code-built pieces stand in if it can't be read
- `js/bathroom.js`: the toilet, basin, bath and radiators, modelled in Blender with Bool Tool by `tools/bathroom/bathroom.py`; `Bath` in `js/scene.js` places them
- `js/shards.js`: the pieces of everything that breaks, made in Blender with Cell Fracture by `tools/shards/shards.py`
- `js/breaks.js`: cracks glass, breaks chairs, plant pots, cups and bottles, lets the pieces fall, and mends it all at the start of a run. Doors, tables and shelves never break
- `js/recorded.js`, `js/air.js`: rain, wind, thunder, footsteps and doors from CC0 Freesound recordings (authors listed at the top of `js/recorded.js`), and the failing lamp, lightning and rain on the glass
- `js/ui.js`, `css/ui.css`: the menu pages, the settings, and what the screen shows during a run: the warning when a gunman is spotting you, and the way marker
- `js/hits.js`, `css/hits.css`: hit marks and their sounds, your health bar, and the bars over gunmen you have hit
- `js/coach.js`: short tips in the first minutes, each shown once. The words are `COACH` in `js/mission.js`
- `js/rich.js`: the richer graphics (soft shading, moonlight in the air, reflections, sparks), which Settings can switch off
- `js/words.js`: every phrase the game shows, in French. The code is written in English and looks phrases up here. The language switch is in the main menu
- `js/guns.js`, `js/gunshots.js`: the sound of the guns, from recordings of real ones (CC0; authors listed at the top of `js/gunshots.js`), stored as MP3. `tools/gun-sounds` builds them: `cook.py` layers the recordings, `pack.py` writes the file
- `js/voices.js`, `js/voices-fr.js`: the recorded lines (AI-generated voices), stored as MP3. The French ones and the newer English ones were made with Kokoro (Apache 2.0), whose French voice was trained on the SIWIS recordings (CC BY 4.0). To make more in the same voices, see `tools/voices`
- `vendor/three.min.js`: three.js r160 (MIT), for 3D drawing
- `vendor/rocketbox-LICENSE.txt`: the people's bodies, clothes and walk come from the Microsoft Rocketbox avatar library (MIT, Copyright 2020 Microsoft)

On a phone there are four thumb buttons: Fire, Aim, Crouch and Reload (with your ammo count). The left thumb moves from wherever it lands, the right thumb looks, holding Fire aims and keeps shooting, and doors open when you walk into them (an open door swings shut if you push it from behind). Automatic fire, a switch in Settings, shoots by itself at a man who is already fighting you, or was until a flashbang blinded him; it never decides for you who is a gunman. A fifth button appears when there is something to do, such as taking the key or a rifle. The touch code is in `js/main.js`, under "help for thumbs" and "Touch". A game controller works too.

Pausing offers Resume, Restart and Main menu, and Choose a floor when you are playing one floor on its own. `manifest.json`, `sw.js` and `icons/` let the game be installed to a phone's home screen and run offline. That needs the `blackout` folder to be served from its own web address.

`node blackout/test/flat.test.js` checks that every room and hiding place on all three floors and the roof can be reached, and that the stairs can be climbed. Run it after moving walls or furniture. `node blackout/test/words.test.js` checks that nothing is missing in French. Run it after adding or changing any text. `node tools/hand/clip.js` (needs Playwright) walks through every reload and prints how many millimetres any hand, sleeve, magazine or shell passes through the gun or the other hand. Run it after changing a gun, a hand pose or a reload; `node tools/hand/refit.js <pose>` works out a pose that touches without passing through. `node blackout/test/breaks.test.js` checks that glass cracks without gaps and that no shard hangs in the air. Run it after `tools/shards/shards.py`.
