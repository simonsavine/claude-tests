// The mission, floor by floor: who is there, what you are told, and what happens to you if it goes wrong.
// storey: the number on the wall. men: gunmen in the flat when you arrive. lift, stairs: one more who turns up later. hide: who is hiding there.
// bold: how often they shoot through a wall at where they think you are. skill: how quickly they notice you and how straight they shoot. harm: how much a hit costs you, lower where there are more of them.
const MISSION = [
  { storey: 3, men: 1, lift: true, hide: 'Neighbour', bold: .2, skill: 1, harm: 1, goal: 'Flat 12 is on the right. Stop the gunman. Find your neighbour.', radio: ['He went into twelve. Your neighbour never came out. Door\'s on your right.', 'radio_start'],
    first: [['He\'s down. Now find your neighbour.', 'radio_down'], ['He\'s given up. Now find your neighbour.', 'radio_gave']], clear: ['That\'s the last of them. Take the stairs.', 'radio_last'], ask: ['Okay. I\'m right behind you.', 'follow'], out: 'Get your neighbour to the stairs. Red door, end of the corridor.' },
  { storey: 4, men: 2, stairs: true, bold: .4, skill: 1, harm: .85, goal: 'Find the key to the top floor. The caretaker kept it in flat 16.', radio: ['The next gate is locked. The caretaker in sixteen has the key.', 'radio_gate'], hint: ['They have a generator running. The fuse box is in the corridor.', 'radio_fuse'],
    more: ['One down. There are more in there.', 'radio_more'], clear: ['That flat is clear.', 'radio_clear'] },
  { storey: 5, men: 3, hide: 'Witness', bold: .6, skill: 1, harm: .8, goal: 'Stop the gunmen. Find the witness in flat 20.', radio: ['Top floor. They have the witness in twenty, and they will shoot through the walls.', 'radio_top'],
    more: ['One down. There are more in there.', 'radio_more'], clear: ['That flat is clear.', 'radio_clear'], ask: ['I saw everything. Get me out of here.', 'witness'], out: 'Get the witness to the stairs.' }
];
const ENDS = {
  gaveUp: ['You shot a man who had given up', 'His hands were up and his rifle was on the floor. Once a man gives up, leave him be.'],
  lost: { Neighbour: ['Your neighbour was killed', 'They follow you into danger. Look at them and tell them to wait while you clear the way.'], Witness: ['The witness was killed', 'They follow you into danger. Look at them and tell them to wait while you clear the way.'] },
  shot: { Neighbour: 'You shot your neighbour', Witness: 'You shot the witness' }, phone: 'It was a phone in that hand. Take the extra half second to look.', empty: 'They were unarmed. Take the extra half second to look.',
  won: 'The witness is safe', mercy: 'Three floors, and nobody had to die.', all: 'Nobody in the building is armed any more.', some: 'Some of them got away, but they will not find the witness.'
};
const TIPS = {
  touch: ['He saw your torch first. Tap Torch at the top to switch it off.', 'He stops to reload after a few bursts. That is your chance.', 'Shout before he sees you. Caught by surprise, he may give up.', 'Doors open quietly if you walk into them crouched.', 'Thin walls don\'t stop bullets. Keep moving once they know where you are.', 'Cut the power at the fuse box. One of them will come to fix it.'],
  keys: ['He saw your torch first. You can switch it off with {KeyT}.', 'Lean round the frame with {KeyQ} and {KeyE} instead of stepping through it.', 'He stops to reload after a few bursts. That is your chance.', 'Shout before he sees you. Caught by surprise, he may give up.', 'Thin walls don\'t stop bullets. Keep moving once they know where you are.', 'Cut the power at the fuse box. One of them will come to fix it.']
};
