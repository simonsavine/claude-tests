// The mission, floor by floor: who is there, what you are told, and what happens to you if it goes wrong.
// storey: the number on the wall. men: gunmen in the flat when you arrive. lift, stairs: one more who turns up later. hide: who is hiding there.
// about: the line on its card under Choose a floor. spare: pistol rounds to start with when you play only that floor (45 if it isn't given).
// bold: how often they shoot through a wall at where they think you are. skill: how quickly they notice you and how straight they shoot. harm: how much a hit costs you, lower where there are more of them.
const MISSION = [
  { about: 'Get your neighbour out.', storey: 3, men: 1, lift: true, hide: 'Neighbour', bold: .2, skill: 1, harm: 1, goal: 'Flat 12 is on the right. Stop the gunman. Find your neighbour.', radio: ['He went into twelve. Your neighbour never came out. Door\'s on your right.', 'radio_start'],
    first: [['He\'s down. Now find your neighbour.', 'radio_down'], ['He\'s given up. Now find your neighbour.', 'radio_gave']], clear: ['That\'s the last of them. Take the stairs.', 'radio_last'], ask: ['Okay. I\'m right behind you.', 'follow'], out: 'Get your neighbour to the stairs. Red door, end of the corridor.' },
  { about: 'Find the key to the top floor.', storey: 4, men: 2, stairs: true, bold: .4, skill: 1, harm: .85, goal: 'Find the key to the top floor. The caretaker kept it in flat 16.', radio: ['The next gate is locked. The super in sixteen has the key.', 'radio_gate'], hint: ['They have a generator running. The fuse box is in the corridor.', 'radio_fuse'],
    more: ['One down. There are more in there.', 'radio_more'], clear: ['That apartment is clear.', 'radio_clear'] },
  { about: 'Free the witness.', storey: 5, men: 3, hide: 'Witness', bold: .6, skill: 1, harm: .8, goal: 'Stop the gunmen. Find the witness in flat 20.', radio: ['Top floor. They have the witness in twenty, and they will shoot through the walls.', 'radio_top'],
    more: ['One down. There are more in there.', 'radio_more'], clear: ['That apartment is clear.', 'radio_clear'], ask: ['I saw everything. Get me out of here.', 'witness'], out: 'Get the witness to the stairs.', up: 'Take the witness up to the roof.', leave: ['They\'ve taken the floors below you. Go up. We\'re sending a helicopter to the roof.', 'radio_roof'] },
  // The roof. escort: who arrives with you. seen, fire, below, over: the radio, as it happens.
  { about: 'Hold on for the helicopter.', spare: 60, storey: 6, men: 3, escort: 'Witness', bold: .3, skill: .95, harm: .8, goal: 'Cross the roof. Start the generator, behind the lift housing.', radio: ['The helicopter can\'t find you in the dark. Start the generator, behind the elevator housing.', 'radio_genny'], hold: 'Hold the roof. Helicopter in {t}',
    seen: ['We see your light. One minute out. They\'ll have seen it too.', 'radio_seen'], fire: ['They\'re on the fire stairs. Far corner.', 'radio_fire'], below: ['More on the main stairs, by the red door.', 'radio_below'], over: ['We\'re over you. Bring the witness into the light.', 'radio_over'], out: 'Bring the witness into the light.' }
];
// Hold out: no way up and nobody to find. They come for you, and each wave is a little bigger and sharper than the last.
const HOLD = { bold: .45, skill: .95, harm: .75, goal: 'Hold the flat. They are on their way up.', radio: ['They know which apartment you\'re in. Help is a long way off. Hold on.', 'radio_hold'],
  crew: n => Math.min(5, 1 + Math.floor(n / 2)), most: 90, plates: n => n < 6 || n % 2 ? 0 : n < 12 ? 1 : 2, sharper: n => 1 + Math.min(1.5, (n - 1) * .05), dark: n => n % 3 === 0, shot: n => n % 2 === 0, rest: 11, // men in wave n, how much better they shoot and how much more they hurt, the waves when they cut your power, the waves when the first man has a shotgun, the most spare rounds you can carry, how many wear armour, and seconds between waves
  by: { lift: ['They\'re in the elevator.', 'radio_inlift'], stairs: ['They\'re on the stairs, coming down.', 'radio_instairs'], both: ['Elevator and stairs, both at once.', 'radio_both'] }, worse: ['More of them this time.', 'radio_worse'], cut: ['They\'ve cut your power.', 'radio_cut'], lull: ['That\'s all of them for now. Reload.', 'radio_lull'] };
// The practice range: a gutted flat with plywood figures to shoot at. Nobody shoots back, and nothing here touches your saved run or your best times.
const RANGE = { storey: 2, bold: 0, skill: 1, harm: 1, goal: 'Practice range. The figures stand up again.', radio: ['Nobody lives in this one any more. Take your time.'] };
// Hold out: what you can choose between waves. most: how many times you can take it. What each one does is in main.js, wherever perk('...') is asked for.
const PERKS = [
  { id: 'reload', most: 2, name: 'Quick hands', text: 'You reload a third faster.' },
  { id: 'steady', most: 2, name: 'Steady aim', text: 'Less kick, and tighter shots.' },
  { id: 'vest', most: 2, name: 'Body armour', text: 'Each hit hurts a fifth less.' },
  { id: 'rounds', most: 2, name: 'Heavy rounds', text: 'Your pistol hits a quarter harder.' },
  { id: 'wind', most: 2, name: 'Second wind', text: 'You start to recover sooner after a hit.' },
  { id: 'long', most: 1, name: 'Longer magazines', text: 'Rifles you take hold 30 rounds.' },
  { id: 'ammo', most: 99, name: 'Spare magazines', text: '30 more rounds for your pistol, now.' }
];
// Short tips, each shown once, the first time it matters. auto: the version when the gun fires by itself. When they appear is in coach.js.
const COACH = {
  move: { keys: 'Move with {KeyW} {KeyA} {KeyS} {KeyD}, and look with the mouse.' },
  seen: { touch: 'The arc means someone is noticing you. Step out of his sight, or switch off your torch.', keys: 'The arc means someone is noticing you. Step out of his sight, or switch off your torch with {KeyT}.' },
  shout: { touch: 'Not sure who it is? Tap Hands up! A gunman may surrender.', keys: 'Not sure who it is? Shout with {KeyV}. A gunman may surrender.' },
  fight: { touch: 'Hold Fire to aim and keep shooting.', auto: 'Keep him in the middle of the screen. Your gun fires by itself.', keys: 'Right mouse button to aim, left to shoot.' },
  hurt: { touch: 'Get behind a wall. You recover after a few seconds.', keys: 'Get behind a wall. You recover after a few seconds.' },
  loot: { touch: 'Walk over his rifle to pick up ammunition.', keys: 'Walk over his rifle to pick up ammunition.' }
};
const ENDS = {
  gaveUp: ['You shot a man who had given up', 'His hands were up and his rifle was on the floor. Once a man gives up, leave him be.'],
  lost: { Neighbour: ['Your neighbour was killed', 'They follow you into danger. Look at them and tell them to wait while you clear the way.'], Witness: ['The witness was killed', 'They follow you into danger. Look at them and tell them to wait while you clear the way.'] },
  shot: { Neighbour: 'You shot your neighbour', Witness: 'You shot the witness' }, phone: 'It was a phone in that hand. Take the extra half second to look.', empty: 'They were unarmed. Take the extra half second to look.',
  floor: ['Floor cleared', 'Go again for a better time, or pick another floor.'],
  won: 'The witness is safe', mercy: 'Three floors and a rooftop, and nobody had to die.', all: 'Nobody in the building is armed any more.', some: 'Some of them got away, but they will not find the witness.'
};
const TIPS = {
  touch: ['He saw your torch first. Tap Torch at the top to switch it off.', 'He stops to reload after a few bursts. That is your chance.', 'Shout before he sees you. Caught by surprise, he may give up.', 'Come up behind him, crouched and with your torch off, and you can take him down quietly.', 'Doors open quietly if you walk into them crouched.', 'Thin walls don\'t stop bullets. Keep moving once they know where you are.', 'Cut the power at the fuse box. One of them will come to fix it.', 'Take a rifle from a gunman who is down. Hold Fire and it keeps firing.', 'Throw a flashbang before you go in, and look away. He can\'t shoot while he can\'t see.', 'Run at a closed door and you burst through it. Anyone right behind it is knocked back.'],
  keys: ['He saw your torch first. You can switch it off with {KeyT}.', 'Lean round the frame with {KeyQ} and {KeyE} instead of stepping through it.', 'He stops to reload after a few bursts. That is your chance.', 'Shout before he sees you. Caught by surprise, he may give up.', 'Come up behind him, crouched and with your torch off, and you can take him down quietly.', 'Thin walls don\'t stop bullets. Keep moving once they know where you are.', 'Cut the power at the fuse box. One of them will come to fix it.', 'Take a rifle from a gunman who is down. Hold the button and it keeps firing.', 'Throw a flashbang before you go in, and look away. He can\'t shoot while he can\'t see.', 'Run at a closed door and you burst through it. Anyone right behind it is knocked back.']
};
// How hard it is. harm: what a hit costs you. skill, bold: multiply the floor's own figures.
const LEVELS = { easy: { name: 'Easy', harm: .5, skill: .8, bold: .4 }, normal: { name: 'Normal', harm: .8, skill: 1, bold: 1 }, hard: { name: 'Hard', harm: 1.1, skill: 1.2, bold: 1.4 } };
// The daily run: everybody is in the same place for everyone that day, and each day of the week, from Sunday, has a rule of its own.
const RULES = [
  { name: 'They heard you coming', text: 'Every gunman is already looking for you.', alert: true },
  { name: 'Short of ammo', text: 'You start with one spare magazine. Take theirs.', spare: 15 },
  { name: 'No power', text: 'The fuse boxes are burnt out, and every flat is dark.', blown: true },
  { name: 'Weak torch', text: 'Your batteries are nearly flat.', torch: .3 },
  { name: 'One more of them', text: 'There is an extra gunman in every flat.', men: 1 },
  { name: 'Every hit counts', text: 'Bullets do twice the damage, theirs and yours.', hurt: 2 },
  { name: 'Against the clock', text: 'You have seven minutes to get the witness out.', limit: 420 }
];
const LATE = ['You ran out of time', 'The rest of them reached the building before you got out.'];
