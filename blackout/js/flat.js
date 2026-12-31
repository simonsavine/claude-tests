// The flat: rooms, walls, doors, furniture, bullets and path finding. Plain numbers, no drawing.
// Metres. x runs east, z runs south, y is up. A yaw of 0 looks north (toward -z).
const CEIL = 2.6, DOOR = 2.04, STOREY = 2.9, LEAN = .36; // LEAN: how far your head goes to the side when you lean
// Every floor shares the corridor, the lift, the stairs and the outside walls. A plan says what is inside the flat.
// Walls: which axis they sit on, where, their extent, thickness, kind, and the holes in them.
// Bullets stop in brick, but pass through plaster, wood, cloth and glass with less force.
const CORRIDOR = { x0: -2, x1: 0, z0: -1.5, z1: 9.5 }, shellWalls = (a, b) => [ // a and b: where the front door is
  { axis: 'x', at: -2, from: -1.5, to: 9.5, t: .24, kind: 'brick', holes: [] },
  { axis: 'x', at: 0, from: -1.5, to: 9.5, t: .2, kind: 'brick', holes: [{ a, b, door: 'front' }] },
  { axis: 'x', at: 10, from: 0, to: 8.6, t: .24, kind: 'brick', holes: [{ a: 1, b: 2.1, sill: .85 }, { a: 2.7, b: 3.8, sill: .85 }, { a: 6, b: 7.4, sill: .85 }] },
  { axis: 'z', at: -1.5, from: -2, to: 0, t: .24, kind: 'brick', holes: [{ a: -1.55, b: -.45, metal: true }] },
  { axis: 'z', at: 9.5, from: -2, to: 0, t: .24, kind: 'brick', holes: [{ a: -1.475, b: -.525, metal: true, door: 'stairs' }] },
  { axis: 'z', at: 0, from: 0, to: 10, t: .24, kind: 'brick', holes: [{ a: 1.8, b: 3, sill: 1.05 }, { a: 6.6, b: 8.4, sill: .85 }] },
  { axis: 'z', at: 8.6, from: 0, to: 10, t: .24, kind: 'brick', holes: [{ a: 3.3, b: 4.2, sill: .95 }] }
], inner = (axis, at, from, to, ...holes) => ({ axis, at, from, to, t: .12, kind: 'plaster', holes });
const METER = { k: 'meter', x: -.18, z: 7.6, w: .16, d: .7, h: .9, y: .9, kind: 'metal' }; // the fuse box, in the corridor on every floor
// Doors. hinge: which edge; side: which way it swings (+1 or -1 along the wall's axis).
// Furniture: centre x, z, then size along x, z and y. `y` lifts it off the floor, `face` is where its front points.
// posts: where gunmen walk between. hides: where someone may be hiding. covers: extra places to run to. lamps: ceiling lights that work when the power is on.
const PLANS = [
  { flat: '12', rooms: { corridor: CORRIDOR, hall: { x0: 0, x1: 4.6, z0: 3.3, z1: 4.9 }, living: { x0: 4.6, x1: 10, z0: 0, z1: 4.9 }, kitchen: { x0: 0, x1: 4.6, z0: 0, z1: 3.3 }, bedroom: { x0: 4.6, x1: 10, z0: 4.9, z1: 8.6 }, bathroom: { x0: 0, x1: 2.2, z0: 4.9, z1: 8.6 }, study: { x0: 2.2, x1: 4.6, z0: 4.9, z1: 8.6 } },
    walls: [...shellWalls(3.65, 4.55), inner('x', 4.6, 0, 8.6, { a: .9, b: 1.8 }, { a: 3.5, b: 4.7 }), inner('x', 2.2, 4.9, 8.6), inner('z', 3.3, 0, 4.6, { a: 1.2, b: 2.1, door: 'kitchen' }), inner('z', 4.9, 0, 10, { a: .7, b: 1.5, door: 'bathroom' }, { a: 3.1, b: 3.95, door: 'study' }, { a: 5.5, b: 6.4, door: 'bedroom' })],
    doors: { front: { hinge: 'a', side: 1 }, kitchen: { hinge: 'b', side: -1 }, bathroom: { hinge: 'a', side: 1 }, study: { hinge: 'b', side: 1 }, bedroom: { hinge: 'a', side: 1 } },
    furniture: [
    { k: 'rug', x: 7.35, z: 2.3, w: 2.8, d: 2, h: 0 },
    { k: 'tv', x: 7.5, z: .36, w: 1.8, d: .42, h: .48, kind: 'wood' }, { k: 'sofa', x: 7.35, z: 3.35, w: 2.1, d: .9, h: .8, kind: 'cloth' },
    { k: 'coffee', x: 7.35, z: 2.05, w: 1.05, d: .55, h: .42, kind: 'wood' }, { k: 'shelf', x: 4.86, z: 2.65, w: .36, d: 1.3, h: 2, kind: 'wood' },
    { k: 'armchair', x: 9.35, z: 2.4, w: .8, d: .8, h: .8, kind: 'cloth' }, { k: 'lamp', x: 9.6, z: .45, w: .3, d: .3, h: 1.6, kind: 'cloth' },
    { k: 'plant', x: 5.05, z: .42, w: .36, d: .36, h: .5, kind: 'wood' }, { k: 'table', x: 9.45, z: 4.42, w: .8, d: .66, h: .75, kind: 'wood', top: true },
    { k: 'counter', x: 1.85, z: .41, w: 3.5, d: .58, h: .9, kind: 'wood' }, { k: 'cupboard', x: .92, z: .3, w: 1.6, d: .36, h: .72, y: 1.42, kind: 'wood' },
    { k: 'fridge', x: .46, z: 2.88, w: .64, d: .66, h: 1.75, kind: 'metal' }, { k: 'table', x: 3.5, z: 2.45, w: .95, d: .75, h: .75, kind: 'wood', top: true },
    { k: 'chair', x: 2.85, z: 2.4, w: .42, d: .42, h: .46, kind: 'wood', face: 1 }, { k: 'chair', x: 4.2, z: 2.75, w: .42, d: .42, h: .46, kind: 'wood', face: 2.6 },
    { k: 'bed', x: 7.7, z: 7.45, w: 1.65, d: 2.05, h: .56, kind: 'cloth' }, { k: 'stand', x: 6.6, z: 8.27, w: .42, d: .38, h: .5, kind: 'wood' }, { k: 'stand', x: 8.8, z: 8.27, w: .42, d: .38, h: .5, kind: 'wood' },
    { k: 'wardrobe', x: 4.98, z: 7.55, w: .6, d: 1.7, h: 2.1, kind: 'wood' }, { k: 'dresser', x: 8.5, z: 5.2, w: 1.2, d: .44, h: .85, kind: 'wood' },
    { k: 'tub', x: 1.1, z: 8.08, w: 2, d: .76, h: .56, kind: 'metal' }, { k: 'toilet', x: 1.82, z: 6.75, w: .62, d: .4, h: .42, kind: 'metal' },
    { k: 'basin', x: 1.9, z: 5.75, w: .44, d: .56, h: .84, kind: 'metal' }, { k: 'washer', x: .42, z: 7.15, w: .6, d: .6, h: .85, kind: 'metal' },
    { k: 'cot', x: 2.68, z: 7.5, w: .78, d: 1.95, h: .5, kind: 'cloth' }, { k: 'desk', x: 4.2, z: 6.9, w: .6, d: 1.25, h: .75, kind: 'wood', top: true },
    { k: 'chair', x: 3.98, z: 7.0, w: .42, d: .42, h: .46, kind: 'wood', face: 1.7 }, { k: 'boxes', x: 2.58, z: 5.35, w: .52, d: .52, h: .95, kind: 'wood' },
    METER
  ],
    posts: [{ room: 'living', x: 7, z: 4.3 }, { room: 'living', x: 9.1, z: 1.3 }, { room: 'living', x: 5.9, z: 1.4 }, { room: 'kitchen', x: 3, z: 1.3 }, { room: 'kitchen', x: 1.7, z: 1.6 }, { room: 'bedroom', x: 6.3, z: 6.4 }, { room: 'bedroom', x: 9.4, z: 6.2 }, { room: 'study', x: 3.3, z: 6.1 }, { room: 'study', x: 3.4, z: 8 }, { room: 'bathroom', x: 1.05, z: 6.2 }, { room: 'hall', x: 3.6, z: 4.1 }],
    hides: [{ room: 'bathroom', x: 1.1, z: 7.2, yaw: 0 }, { room: 'study', x: 3.75, z: 8.1, yaw: .2 }, { room: 'bedroom', x: 9.35, z: 7.7, yaw: .8 }, { room: 'bedroom', x: 6, z: 8.1, yaw: -.1 }, { room: 'kitchen', x: .5, z: 1.4, yaw: -1.9 }, { room: 'living', x: 9.35, z: 3.25, yaw: 1.2 }],
    covers: [{ x: .42, z: 4.62 }, { x: 2.7, z: 4.5 }, { x: 1.1, z: 5.5 }], lamps: [] },
  // The caretaker's flat: you can walk right round it, through the hall, bedroom, kitchen and living room.
  { flat: '16', skin: { living: 'study', study: 'hall', hall: 'bedroom', bedroom: 'hall' }, tint: '#dfe2cf', floors: { living: 'lino', hall: 'lino' }, curtains: ['#8a7a52', '#4c5a48'], rooms: { corridor: CORRIDOR, hall: { x0: 0, x1: 3.1, z0: 3.2, z1: 8.6 }, bedroom: { x0: 0, x1: 3.1, z0: 0, z1: 3.2 }, kitchen: { x0: 3.1, x1: 6.3, z0: 0, z1: 4.1 }, study: { x0: 6.3, x1: 10, z0: 0, z1: 4.1 }, living: { x0: 3.1, x1: 10, z0: 4.1, z1: 8.6 } },
    walls: [...shellWalls(5.4, 6.3), inner('x', 3.1, 0, 8.6, { a: 1.1, b: 2, door: 'back' }, { a: 5.9, b: 7.2 }), inner('x', 6.3, 0, 4.1), inner('z', 3.2, 0, 3.1, { a: .9, b: 1.8, door: 'bedroom' }), inner('z', 4.1, 3.1, 10, { a: 4.2, b: 5.7 }, { a: 8.6, b: 9.5, door: 'office' })],
    doors: { front: { hinge: 'a', side: 1 }, back: { hinge: 'b', side: 1 }, bedroom: { hinge: 'a', side: -1 }, office: { hinge: 'b', side: -1 } },
    furniture: [
      { k: 'rug', x: 7.1, z: 5.75, w: 2.4, d: 1.7, h: 0 }, { k: 'tv', x: 7.1, z: 4.42, w: 1.6, d: .42, h: .48, kind: 'wood' }, { k: 'sofa', x: 7.1, z: 7.05, w: 2.1, d: .9, h: .8, kind: 'cloth' }, { k: 'coffee', x: 7.1, z: 5.75, w: 1.05, d: .55, h: .42, kind: 'wood' },
      { k: 'shelf', x: 3.38, z: 5.05, w: .36, d: 1.3, h: 2, kind: 'wood' }, { k: 'armchair', x: 9.3, z: 6.6, w: .8, d: .8, h: .8, kind: 'cloth' }, { k: 'lamp', x: 9.6, z: 8.2, w: .3, d: .3, h: 1.6, kind: 'cloth' }, { k: 'plant', x: 9.65, z: 5.1, w: .36, d: .36, h: .5, kind: 'wood' },
      { k: 'table', x: 4.6, z: 7.95, w: 1.1, d: .75, h: .75, kind: 'wood', top: true }, { k: 'chair', x: 3.8, z: 8.05, w: .42, d: .42, h: .46, kind: 'wood', face: -1.6 }, { k: 'chair', x: 5.4, z: 7.85, w: .42, d: .42, h: .46, kind: 'wood', face: 1.7 },
      { k: 'counter', x: 4.75, z: .41, w: 2.6, d: .58, h: .9, kind: 'wood' }, { k: 'cupboard', x: 4.5, z: .3, w: 1.6, d: .36, h: .72, y: 1.42, kind: 'wood' }, { k: 'fridge', x: 3.54, z: 3.64, w: .64, d: .66, h: 1.75, kind: 'metal' }, { k: 'table', x: 5.75, z: 2.55, w: .8, d: .75, h: .75, kind: 'wood', top: true }, { k: 'chair', x: 5.1, z: 2.6, w: .42, d: .42, h: .46, kind: 'wood', face: -1.6 },
      { k: 'desk', x: 9.55, z: 2.4, w: .6, d: 1.25, h: .75, kind: 'wood', top: true }, { k: 'chair', x: 9.05, z: 2.4, w: .42, d: .42, h: .46, kind: 'wood', face: 1.7 }, { k: 'shelf', x: 6.58, z: 1.1, w: .36, d: 1.3, h: 2, kind: 'wood' }, { k: 'shelf', x: 6.58, z: 2.6, w: .36, d: 1.3, h: 2, kind: 'wood' }, { k: 'boxes', x: 9.6, z: .5, w: .52, d: .52, h: .95, kind: 'wood' }, { k: 'keys', x: 7.55, z: 4, w: .44, d: .08, h: .56, y: 1.25, kind: 'metal' },
      { k: 'cot', x: .52, z: 1.14, w: .78, d: 1.95, h: .5, kind: 'cloth' }, { k: 'stand', x: 1.25, z: .34, w: .42, d: .38, h: .5, kind: 'wood' }, { k: 'dresser', x: 2.2, z: .35, w: 1.2, d: .44, h: .85, kind: 'wood' }, { k: 'boxes', x: 2.7, z: 2.8, w: .52, d: .52, h: .95, kind: 'wood' },
      { k: 'washer', x: .42, z: 8.15, w: .6, d: .6, h: .85, kind: 'metal' }, { k: 'boxes', x: 1.05, z: 8.2, w: .52, d: .52, h: .95, kind: 'wood' }, { k: 'dresser', x: 2.44, z: 3.55, w: 1.1, d: .44, h: .85, kind: 'wood' }, { k: 'plant', x: 2.75, z: 8.25, w: .36, d: .36, h: .5, kind: 'wood' }, METER ],
    posts: [{ room: 'living', x: 5.2, z: 5.2 }, { room: 'living', x: 8.6, z: 5.4 }, { room: 'living', x: 8.6, z: 7.9 }, { room: 'living', x: 4.4, z: 6.8 }, { room: 'kitchen', x: 4.6, z: 1.6 }, { room: 'kitchen', x: 5, z: 3.5 }, { room: 'study', x: 7.6, z: 1.4 }, { room: 'study', x: 8.4, z: 3.2 }, { room: 'bedroom', x: 2, z: 1.7 }, { room: 'hall', x: 2, z: 7.4 }, { room: 'hall', x: 1.4, z: 4.2 }],
    hides: [], covers: [], lamps: [{ x: 6.55, z: 6.35 }], key: { x: 7.55, z: 3.96 } },
  // The top floor: a loft wrapped round a bathroom, with brick columns that really do stop bullets.
  { flat: '20', skin: { living: 'bricks', hall: 'study', bedroom: 'living' }, tint: '#efe8dc', floors: { hall: 'parquet' }, curtains: ['#3c4650', '#5a3a34'], rooms: { corridor: CORRIDOR, kitchen: { x0: 0, x1: 3.1, z0: 0, z1: 3.2 }, hall: { x0: 0, x1: 3.1, z0: 3.2, z1: 5.6 }, bedroom: { x0: 0, x1: 3.1, z0: 5.6, z1: 8.6 }, bathroom: { x0: 4.6, x1: 6.8, z0: 3.2, z1: 5.6 }, living: { x0: 3.1, x1: 10, z0: 0, z1: 3.2 }, living2: { x0: 3.1, x1: 10, z0: 5.6, z1: 8.6 }, living3: { x0: 3.1, x1: 4.6, z0: 3.2, z1: 5.6 }, living4: { x0: 6.8, x1: 10, z0: 3.2, z1: 5.6 } },
    walls: [...shellWalls(4, 4.9), inner('x', 3.1, 0, 8.6, { a: 1, b: 2.2 }, { a: 3.9, b: 5 }, { a: 6.6, b: 7.5, door: 'bedroom' }), inner('z', 3.2, 0, 3.1), inner('z', 5.6, 0, 3.1), inner('x', 4.6, 3.2, 5.6), inner('x', 6.8, 3.2, 5.6), inner('z', 3.2, 4.6, 6.8), inner('z', 5.6, 4.6, 6.8, { a: 5.1, b: 5.95, door: 'bathroom' })],
    doors: { front: { hinge: 'b', side: 1 }, bedroom: { hinge: 'a', side: -1 }, bathroom: { hinge: 'b', side: -1 } },
    furniture: [
      { k: 'counter', x: 1.6, z: .41, w: 2.9, d: .58, h: .9, kind: 'wood' }, { k: 'cupboard', x: .92, z: .3, w: 1.6, d: .36, h: .72, y: 1.42, kind: 'wood' }, { k: 'fridge', x: .46, z: 2.78, w: .64, d: .66, h: 1.75, kind: 'metal' }, { k: 'table', x: 1.9, z: 2.55, w: .95, d: .75, h: .75, kind: 'wood', top: true },
      { k: 'rug', x: 7.9, z: 1.75, w: 2.6, d: 1.9, h: 0 }, { k: 'tv', x: 7.5, z: .36, w: 1.8, d: .42, h: .48, kind: 'wood' }, { k: 'sofa', x: 7.5, z: 2.65, w: 2.1, d: .9, h: .8, kind: 'cloth' }, { k: 'armchair', x: 9.35, z: 1.55, w: .8, d: .8, h: .8, kind: 'cloth' }, { k: 'plant', x: 9.65, z: .42, w: .36, d: .36, h: .5, kind: 'wood' }, { k: 'lamp', x: 5.6, z: .42, w: .3, d: .3, h: 1.6, kind: 'cloth' },
      { k: 'pillar', x: 4.3, z: 1.7, w: .5, d: .5, h: CEIL, kind: 'brick' }, { k: 'pillar', x: 8.3, z: 5.9, w: .5, d: .5, h: CEIL, kind: 'brick' }, { k: 'pillar', x: 4.3, z: 7, w: .5, d: .5, h: CEIL, kind: 'brick' },
      { k: 'table', x: 6.7, z: 7.7, w: 1.5, d: .85, h: .75, kind: 'wood', top: true }, { k: 'chair', x: 5.65, z: 7.7, w: .42, d: .42, h: .46, kind: 'wood', face: -1.6 }, { k: 'chair', x: 7.75, z: 7.8, w: .42, d: .42, h: .46, kind: 'wood', face: 1.7 }, { k: 'shelf', x: 7.06, z: 4.4, w: .36, d: 1.3, h: 2, kind: 'wood' }, { k: 'desk', x: 9.55, z: 4.5, w: .6, d: 1.25, h: .75, kind: 'wood', top: true }, { k: 'boxes', x: 9.6, z: 8.15, w: .52, d: .52, h: .95, kind: 'wood' },
      { k: 'tub', x: 5.75, z: 3.68, w: 1.9, d: .76, h: .56, kind: 'metal' }, { k: 'basin', x: 6.5, z: 4.7, w: .44, d: .56, h: .84, kind: 'metal' },
      { k: 'bed', x: 1.6, z: 7.45, w: 1.5, d: 2.05, h: .56, kind: 'cloth' }, { k: 'stand', x: .5, z: 8.27, w: .42, d: .38, h: .5, kind: 'wood' }, { k: 'dresser', x: 1.2, z: 5.95, w: 1.2, d: .44, h: .85, kind: 'wood' }, METER ],
    posts: [{ room: 'living', x: 5.5, z: 6.4 }, { room: 'living', x: 6, z: 1.8 }, { room: 'living', x: 8.7, z: 3.9 }, { room: 'living', x: 9.2, z: 6.9 }, { room: 'living', x: 7.2, z: 6.6 }, { room: 'living', x: 9.2, z: .9 }, { room: 'kitchen', x: 1.3, z: 1.6 }, { room: 'bedroom', x: 2.75, z: 6.2 }],
    hides: [{ room: 'bathroom', x: 5, z: 4.75, yaw: 3.1 }, { room: 'bedroom', x: 2.7, z: 8.05, yaw: .2 }], covers: [], lamps: [] },
  // The practice range, a floor below the mission: a flat stripped back to the brick. targets: the figures; slide: one that moves, between two z; plate: it wears armour.
  { flat: '8', skin: { living: 'bricks' }, board: 'ceiling', tint: '#d8d4c8', floors: { living: 'lino', study: 'lino' }, start: { x: .95, z: 4.3, yaw: -Math.PI / 2 }, rooms: { corridor: CORRIDOR, living: { x0: 0, x1: 10, z0: 0, z1: 5.9 }, living2: { x0: 0, x1: 6, z0: 5.9, z1: 8.6 }, study: { x0: 6, x1: 10, z0: 5.9, z1: 8.6 } },
    walls: [...shellWalls(3.85, 4.75).map((w, i) => i === 2 ? { ...w, holes: [] } : w), inner('x', 6.2, 0, 2.2), inner('x', 6, 5.9, 8.6, { a: 6.7, b: 7.6, door: 'back' }), inner('z', 5.9, 6, 10)],
    doors: { front: { hinge: 'a', side: 1, locked: true }, back: { hinge: 'a', side: 1 } },
    furniture: [{ k: 'bench', x: 2.3, z: 2.6, w: .7, d: 1.7, h: .86, kind: 'wood', top: true }, { k: 'boxes', x: .5, z: .6, w: .52, d: .52, h: .95, kind: 'wood' }, { k: 'boxes', x: 1.2, z: .5, w: .52, d: .52, h: .95, kind: 'wood' }, { k: 'boxes', x: 4.6, z: 5.3, w: .52, d: .52, h: .95, kind: 'wood' }, { k: 'boxes', x: .6, z: 7.9, w: .52, d: .52, h: .95, kind: 'wood' }, METER],
    targets: [{ x: 5.1, z: 2.9 }, { x: 7.4, z: 4.9 }, { x: 8.2, z: 2.9, plate: true }, { x: 9.3, z: 3.9, slide: [2.5, 5.1] }, { x: 7.7, z: 1.1 }, { x: 8.9, z: 6.7 }, { x: 7, z: 8 }, { x: 9.2, z: 8 }],
    posts: [{ room: 'living', x: 3.4, z: 4.3 }, { room: 'living', x: 6.9, z: 3.6 }, { room: 'study', x: 7.4, z: 7.1 }], hides: [], covers: [], lamps: [{ x: 3.7, z: 3.9 }] }
];
let ROOMS, WALLS, DOORS, FURNITURE, POSTS, HIDES, COVERS, PLAN; // whichever floor you are on
function usePlan(i) { PLAN = PLANS[i]; ROOMS = PLAN.rooms; WALLS = PLAN.walls; DOORS = { stairs: { hinge: 'a', side: 1 }, ...PLAN.doors }; FURNITURE = PLAN.furniture; POSTS = PLAN.posts; HIDES = PLAN.hides; COVERS = [...POSTS, ...PLAN.covers]; }
usePlan(0);
const START = { x: -1, z: 8.4, yaw: 0 };
// The lift at the north end of the corridor: its car, and where a man stands in it.
const LIFT = { x0: -1.6, x1: -.4, z0: -2.95, z1: -1.62, stand: { x: -1, z: -2.3, yaw: Math.PI } };
// The stairwell behind the red door. It repeats exactly on every storey, so your own floor always sits at height 0:
// west flight up from the landing, half landing, east flight up to the next landing.
const WELL = { x0: -2.3, x1: .3, z0: 9.62, z1: 14.44, foot: 11, top: 13.24, west: -1.1, east: -.9, steps: 8 }, HALF = STOREY / 2, RISE = HALF / WELL.steps, TREAD = (WELL.top - WELL.foot) / WELL.steps;
const inWell = p => p.z > WELL.z0 - .1 && p.x > WELL.x0 - .2 && p.x < WELL.x1 + .2;
// How high the floor is at x, z for someone whose feet are near height y. `stepped` gives the real steps; otherwise a smooth slope to walk on.
function ground(x, z, y = 0, stepped = false) {
  if (!(z > WELL.z0 - .1)) return 0; const { foot, top, east } = WELL; let f;
  if (z > top + (stepped ? 0 : .28)) f = HALF;
  else if (x > (WELL.west + east) / 2) f = stepped ? z < foot ? 0 : -RISE * Math.floor((z - foot) / TREAD) : -HALF * Math.max(0, Math.min(1, (z - foot - TREAD) / (top - foot)));
  else f = stepped ? z < foot ? 0 : RISE * (1 + Math.floor((z - foot) / TREAD)) : HALF * Math.max(0, Math.min(1, (z - foot + TREAD) / (top - foot)));
  return f + STOREY * Math.floor((y - f + .6) / STOREY);
}
function makeWell() { // three storeys of it, as boxes. `ghost` boxes stop people but not bullets or sight
  const S = [], { x0, x1, z0, z1, foot, top, west, east, steps } = WELL, put = (a, b, c, d, y0, y1, kind, o) => { const s = { x0: a, x1: b, z0: c, z1: d, y0, y1, kind, ...o }; S.push(s); return s; };
  put(x0 - .2, x0, z0 - .1, z1 + .2, -5, 9, 'brick'); put(x1, x1 + .2, z0 - .1, z1 + .2, -5, 9, 'brick'); put(x0, x1, z1, z1 + .2, -5, 9, 'brick');
  put(x0, -1.475, z0 - .12, z0, -5, 9, 'brick'); put(-.525, x1, z0 - .12, z0, -5, 9, 'brick');
  for (const k of [-1, 0, 1]) { const y = k * STOREY;
    put(-1.475, -.525, z0 - .12, z0, y + DOOR, y + STOREY, 'brick'); if (k) put(-1.475, -.525, z0 - .12, z0, y, y + DOOR, 'metal');
    put(x0, x1, z0, foot, y - .2, y, 'floor'); put(x0, x1, top, z1, y + HALF - .2, y + HALF, 'floor');
    for (let i = 0; i < steps; i++) { const a = foot + i * TREAD, w = y + RISE * (i + 1), e = y + STOREY - RISE * i; put(x0, west, a, a + TREAD, w - .34, w, 'step'); put(east, x1, a, a + TREAD, e - .34, e, 'step'); }
  }
  put(west, east, foot, top, -9, 9, 'step', { ghost: true });
  put(east, x1, foot - .06, foot, -STOREY, .1 - STOREY + 2.2, 'metal', { ghost: true }); // no way further down
  // Steel gates across the foot of each flight at your own landing: one up, one down. They only ever stop you.
  const gates = { up: put(x0, west, foot - .06, foot, 0, 2.2, 'metal', { ghost: true, off: true, you: true }), down: put(east, x1, foot - .06, foot, 0, 2.2, 'metal', { ghost: true, off: true, you: true }) };
  return { solids: S, gates };
}
const SHAFT = makeWell();

const roomAt = (x, z) => { for (const id in ROOMS) { const r = ROOMS[id]; if (x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1) return id.replace(/\d$/, ''); } return inWell({ x, z }) ? 'stairs' : null; };

function makeFlat() {
  const solids = [], pieces = [], doors = [], windows = [];
  const cuts = a => [...new Set(WALLS.filter(w => w.axis !== a).map(w => w.at))];
  // Where two inner walls end at the same corner, each runs on to the other's far face; without that a square the width of the wall is missing and you can see through it. An end that meets nothing gets a face of its own.
  const meets = (w, u, end) => WALLS.find(v => v.axis !== w.axis && Math.abs(v.at - u) < .01 && (end ? Math.abs(v.from - w.at) < .01 || Math.abs(v.to - w.at) < .01 : v.from < w.at + .01 && v.to > w.at - .01)), past = (w, u) => { const v = w.kind === 'plaster' && meets(w, u, true); return v && v.kind === 'plaster' ? v.t / 2 : 0; };
  for (const w of WALLS) {
    const put = (a, b, y0, y1) => {
      const s = w.axis === 'x' ? { x0: w.at - w.t / 2, x1: w.at + w.t / 2, z0: a, z1: b } : { x0: a, x1: b, z0: w.at - w.t / 2, z1: w.at + w.t / 2 };
      Object.assign(s, { y0, y1, kind: w.kind, axis: w.axis }); solids.push(s); pieces.push(s);
    };
    const run = (a, b, y0, y1) => { // split where another wall meets this one, so each side can match its room
      let at = a; for (const c of [...cuts(w.axis).filter(c => c > a + .01 && c < b - .01).sort((p, q) => p - q), b]) { put(at, c, y0, y1); at = c; }
    };
    const first = pieces.length; let at = w.from - past(w, w.from);
    for (const h of w.holes) {
      run(at, h.a, 0, CEIL); at = h.b;
      const head = h.sill ? 2.2 : DOOR; put(h.a, h.b, head, CEIL);
      if (h.sill) { put(h.a, h.b, 0, h.sill); windows.push({ axis: w.axis, at: w.at, a: h.a, b: h.b, y0: h.sill, y1: head }); }
      if (h.door) doors.push({ id: h.door, axis: w.axis, at: w.at, t: w.t, a: h.a, b: h.b, ...DOORS[h.door], metal: !!h.metal, open: 0, target: 0, speed: 2.4 });
    }
    run(at, w.to + past(w, w.to), 0, CEIL); if (w.kind === 'plaster') { if (!meets(w, w.from)) pieces[first].bare = -1; if (!meets(w, w.to)) pieces[pieces.length - 1].bare = 1; }
  }
  for (const w of windows) solids.push(w.solid = w.axis === 'x' ? { x0: w.at - .01, x1: w.at + .01, z0: w.a, z1: w.b, y0: w.y0, y1: w.y1, kind: 'glass' } : { x0: w.a, x1: w.b, z0: w.at - .01, z1: w.at + .01, y0: w.y0, y1: w.y1, kind: 'glass' });
  const open = PLAN.open; if (!open) for (const [x0, x1, z0, z1] of [[LIFT.x0 - .1, LIFT.x0, LIFT.z0, LIFT.z1], [LIFT.x1, LIFT.x1 + .1, LIFT.z0, LIFT.z1], [LIFT.x0, LIFT.x1, LIFT.z0 - .1, LIFT.z0]]) solids.push({ x0, x1, z0, z1, y0: 0, y1: 2.3, kind: 'metal' });
  const lift = { open: 0, target: 0, leaves: [-1, 1].map(side => ({ side, y0: 0, y1: DOOR, z0: -1.53, z1: -1.47, kind: 'metal', lift: true })) }; if (!open) solids.push(...lift.leaves); placeLift(lift);
  if (open) solids.push({ x0: open.x0, x1: open.x1, z0: open.z0, z1: WELL.z0, y0: -.2, y1: 0, kind: 'floor' }); else solids.push({ x0: -3, x1: 11, z0: -3.1, z1: WELL.z0, y0: -.2, y1: 0, kind: 'floor' }, { x0: -3, x1: 11, z0: -3.1, z1: WELL.z0, y0: CEIL, y1: 3, kind: 'brick' });
  for (const f of FURNITURE) if (f.h) { const y = f.y || 0; solids.push({ x0: f.x - f.w / 2, x1: f.x + f.w / 2, z0: f.z - f.d / 2, z1: f.z + f.d / 2, y0: f.top ? f.h - .06 : y, y1: y + f.h, kind: f.kind, low: !!f.top, soft: !!f.soft, thin: !!f.thin || ['lamp', 'plant', 'chair'].includes(f.k), f }); }
  for (const t of PLAN.targets || []) if (!t.slide) solids.push({ x0: t.x - .16, x1: t.x + .16, z0: t.z - .16, z1: t.z + .16, y0: 0, y1: 1.8, kind: 'wood', ghost: true });
  for (const d of doors) { d.solid = { kind: d.metal ? 'metal' : 'wood', door: d, y0: 0, y1: DOOR }; solids.push(d.solid); placeDoor(d); }
  return { solids, pieces, doors, windows, lift, plan: PLAN };
}
function placeLift(l) { const e = l.open * l.open * (3 - 2 * l.open); for (const s of l.leaves) { s.x0 = -1 + s.side * .55 * e - (s.side < 0 ? .55 : 0); s.x1 = s.x0 + .55; } } // two leaves that slide into the wall
function placeDoor(d) { // the leaf as a box: shut in its frame, or folded back at right angles
  const s = d.solid, len = d.b - d.a, h = d.hinge === 'a' ? d.a : d.b;
  let [u0, u1, v0, v1] = [d.a, d.b, d.at - .022, d.at + .022];
  if (d.open > .55) { [u0, u1] = [h - .022, h + .022]; [v0, v1] = d.side > 0 ? [d.at, d.at + len] : [d.at - len, d.at]; }
  if (d.axis === 'x') { s.x0 = v0; s.x1 = v1; s.z0 = u0; s.z1 = u1; } else { s.x0 = u0; s.x1 = u1; s.z0 = v0; s.z1 = v1; }
}

function ray(flat, o, d, max = 40) { // everything a straight line passes through, nearest first
  const hits = [], end = o.z + d.z * max, test = S => { for (const s of S) {
    if (s.ghost || s.off) continue;
    let t0 = 0, t1 = max, n = null, miss = false;
    for (const a of ['x', 'y', 'z']) {
      if (Math.abs(d[a]) < 1e-7) { if (o[a] < s[a + '0'] || o[a] > s[a + '1']) { miss = true; break; } continue; }
      let p = (s[a + '0'] - o[a]) / d[a], q = (s[a + '1'] - o[a]) / d[a], sign = -1; if (p > q) { [p, q] = [q, p]; sign = 1; }
      if (p > t0) { t0 = p; n = { x: 0, y: 0, z: 0, [a]: sign }; } if (q < t1) t1 = q; if (t0 > t1) { miss = true; break; }
    }
    if (!miss && n) hits.push({ t: t0, out: t1, n, s });
  } };
  if (Math.min(o.z, end) < WELL.z0) test(flat.solids); if (Math.max(o.z, end) > WELL.z0 - .13) test(SHAFT.solids);
  return hits.sort((a, b) => a.t - b.t);
}
function headroom(flat, p, y, lean) { // how much of this lean there is room for: your eyes stay a hand's width from every wall, or the view would cut into it
  const S = (p.z > WELL.z0 - .9 ? [...flat.solids, ...SHAFT.solids] : flat.solids).filter(s => !s.ghost && !s.off && s.kind !== 'floor' && s.y0 < y + .08 && s.y1 > y - .08 && p.x > s.x0 - .5 && p.x < s.x1 + .5 && p.z > s.z0 - .5 && p.z < s.z1 + .5); if (!S.length) return lean;
  const n = Math.ceil(Math.abs(lean) * LEAN / .02); for (let i = 1; i <= n; i++) { const l = lean * i / n * LEAN, x = p.x + Math.cos(p.yaw) * l, z = p.z - Math.sin(p.yaw) * l; if (S.some(s => Math.hypot(x - Math.max(s.x0, Math.min(s.x1, x)), z - Math.max(s.z0, Math.min(s.z1, z))) < .09)) return lean * (i - 1) / n; } return lean;
}
function clear(flat, a, b) { // can a see b?
  const d = { x: b.x - a.x, y: b.y - a.y, z: b.z - a.z }, l = Math.hypot(d.x, d.y, d.z) || 1; d.x /= l; d.y /= l; d.z /= l;
  return !ray(flat, a, d, l).some(h => h.s.kind !== 'glass');
}

function push(flat, p, r, height = 1.7, you = false) { // keep a circle out of walls and furniture
  const y = p.y || 0, near = p.z > WELL.z0 + .6 ? SHAFT.solids : p.z > WELL.z0 - .9 ? [...flat.solids, ...SHAFT.solids] : flat.solids;
  for (let i = 0; i < 3; i++) for (const s of near) {
    if (s.off || s.soft || s.you && !you || s.kind === 'floor' || s.kind === 'step' && !s.ghost || (s.y0 > y + height && !s.low) || s.y1 < y + .2 || (s.door && s.door.open > .5 && !(you && s.door.firm))) continue;
    const cx = Math.max(s.x0, Math.min(s.x1, p.x)), cz = Math.max(s.z0, Math.min(s.z1, p.z)), dx = p.x - cx, dz = p.z - cz, d = Math.hypot(dx, dz);
    if (d >= r) continue;
    if (d > 1e-6) { p.x = cx + dx / d * r; p.z = cz + dz / d * r; }
    else { const o = [[p.x - s.x0, -1, 0], [s.x1 - p.x, 1, 0], [p.z - s.z0, 0, -1], [s.z1 - p.z, 0, 1]].sort((a, b) => a[0] - b[0])[0]; p.x += o[1] * (o[0] + r); p.z += o[2] * (o[0] + r); }
  }
}

// Path finding on a fine grid, then pulled tight into straight walks. Doors count as open: people open them.
const GRID = { CELL: .12, GX: -2, GZ: -3, GW: 100, GH: 117 };
function makeNav(flat, r = .27) {
  const { CELL, GX, GZ, GW, GH } = flat.plan.grid || GRID;
  const block = new Uint8Array(GW * GH), S = [...flat.solids, ...SHAFT.solids].filter(s => s.kind !== 'floor' && s.kind !== 'step' && !('off' in s) && !s.door && !s.lift && !s.soft && s.y1 > .2 && (s.y0 < 1.7 || s.low));
  for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) {
    const x = GX + (i + .5) * CELL, z = GZ + (j + .5) * CELL;
    if (S.some(s => Math.hypot(x - Math.max(s.x0, Math.min(s.x1, x)), z - Math.max(s.z0, Math.min(s.z1, z))) < r)) block[j * GW + i] = 1;
  }
  const cell = p => { // nearest open cell
    const ci = Math.floor((p.x - GX) / CELL), cj = Math.floor((p.z - GZ) / CELL);
    for (let k = 0; k < 9; k++) for (let j = -k; j <= k; j++) for (let i = -k; i <= k; i++) if (Math.max(Math.abs(i), Math.abs(j)) === k) { const a = ci + i, b = cj + j; if (a >= 0 && b >= 0 && a < GW && b < GH && !block[b * GW + a]) return b * GW + a; }
    return -1;
  };
  const at = c => ({ x: GX + (c % GW + .5) * CELL, z: GZ + (Math.floor(c / GW) + .5) * CELL });
  const straight = (a, b) => { const n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / .05); for (let i = 0; i <= n; i++) { const x = a.x + (b.x - a.x) * i / n, z = a.z + (b.z - a.z) * i / n; if (block[Math.floor((z - GZ) / CELL) * GW + Math.floor((x - GX) / CELL)]) return false; } return true; };
  const grid = (from, to) => {
    const a = cell(from), b = cell(to); if (a < 0 || b < 0) return null;
    const g = new Float32Array(GW * GH).fill(1e9), via = new Int32Array(GW * GH).fill(-1), open = [[0, a]], B = at(b); g[a] = 0;
    while (open.length) {
      let m = 0; for (let i = 1; i < open.length; i++) if (open[i][0] < open[m][0]) m = i;
      const [, c] = open[m]; open[m] = open[open.length - 1]; open.pop(); if (c === b) break;
      for (const [i, j, w] of [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.414], [-1, 1, 1.414], [1, -1, 1.414], [-1, -1, 1.414]]) {
        const n = c + i + j * GW; if (block[n] || (i && j && (block[c + i] || block[c + j * GW]))) continue;
        const v = g[c] + w * CELL; if (v < g[n] - 1e-6) { g[n] = v; via[n] = c; const P = at(n); open.push([v + Math.hypot(P.x - B.x, P.z - B.z), n]); }
      }
    }
    if (a !== b && via[b] < 0) return null;
    const raw = []; for (let c = b; c >= 0; c = via[c]) raw.unshift(at(c));
    const out = [raw[0]]; let i = 0; while (i < raw.length - 1) { let k = raw.length - 1; while (k > i + 1 && !straight(raw[i], raw[k])) k--; out.push(raw[k]); i = k; }
    out.length > 1 && out.shift(); out.length_ = g[b]; return out;
  };
  return (from, to) => climb(grid, from, to);
}

// The way up and down the stairs, as a line of points through the well. Position 0 is your own landing.
const CLIMB = (() => { const up = [[-1.7, 10.7, 0], [-1.7, 13.2, HALF], [-1.55, 13.85, HALF], [-.45, 13.85, HALF], [-.3, 13.2, HALF], [-.3, 10.7, STOREY]], P = ([x, z, y]) => ({ x, z, y }); return [...up.map(([x, z, y]) => P([x, z, y - STOREY])), P([-1, 10.3, 0]), ...up.map(P)]; })();
function climb(grid, from, to) { // on the flat, use the grid; on the stairs, follow the line; between them, meet at the landing
  const off = q => q.z > 10.72 || Math.abs(q.y || 0) > .3; if (!off(from) && !off(to)) return grid(from, to);
  const at = q => { if (!off(q)) return 6; let best = 6, d = 1e9; for (let i = 0; i < CLIMB.length - 1; i++) { const a = CLIMB[i], b = CLIMB[i + 1], vx = b.x - a.x, vz = b.z - a.z, vy = b.y - a.y, k = Math.max(0, Math.min(1, ((q.x - a.x) * vx + (q.z - a.z) * vz + ((q.y || 0) - a.y) * vy) / (vx * vx + vz * vz + vy * vy))), e = Math.hypot(a.x + vx * k - q.x, a.z + vz * k - q.z, (a.y + vy * k - (q.y || 0)) * 2); if (e < d) { d = e; best = i + k; } } return best; };
  const i = at(from), j = at(to), out = off(from) ? [] : grid(from, CLIMB[6]) || []; if (i < j) for (let k = Math.floor(i) + 1; k < j; k++) out.push(CLIMB[k]); else for (let k = Math.ceil(i) - 1; k > j; k--) out.push(CLIMB[k]);
  if (off(to)) out.push({ x: to.x, z: to.z, y: to.y || 0 }); else out.push(...grid(CLIMB[6], to) || []); return out;
}
