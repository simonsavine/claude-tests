// Level data. Units are tiles (32px); y grows downward and the map is 18 tiles tall.
// Reach: a single jump clears about 3 tiles up and 4 across; a double jump about 5 up and 7 across.
// ground: [firstColumn, lastColumn, topRow]     plats: [x, y, width] (jump up through them)
// movers: [x, y, width, dx, dy, seconds]        crumble: [x, y] (2 wide, falls after you land)
// embers: [x, y, count] (a row)                 foes: [kind, x, y] kind: beetle | moth
const LEVELS = [
  {
    name: 'Mossy hollow', tip: 'Hop over the gaps, and bounce on beetles.', width: 100, start: [3, 12], goal: [94, 10],
    sky: ['#1d5a66', '#e9806a', '#ffd3a0'], hills: ['#c9705f', '#7d5660', '#36505a'], earth: '#20353b', cap: '#6fae5a', sun: ['#fff0c4', .7, .5],
    ground: [[0, 17, 13], [21, 34, 13], [28, 30, 11], [35, 44, 11], [48, 62, 12], [67, 80, 12], [81, 99, 10]],
    plats: [[8, 10, 3], [39, 8, 4], [75, 6, 5]],
    movers: [[63, 11, 2, 2, 0, 4]], crumble: [],
    spikes: [[55, 11, 2]], springs: [[73, 11]], checks: [[50, 11]],
    embers: [[8, 9, 3], [18, 10, 3], [24, 12, 3], [39, 7, 4], [45, 8, 3], [54, 8, 4], [64, 9, 2], [75, 5, 5], [84, 9, 4]],
    foes: [['beetle', 25, 12], ['beetle', 42, 10], ['beetle', 60, 11], ['beetle', 87, 9]]
  },
  {
    name: 'Moonlit ridge', tip: 'Take the feather, then jump again in mid-air.', width: 118, start: [3, 12], goal: [112, 7],
    sky: ['#0d2b3e', '#1f6373', '#7fc0b4'], hills: ['#3f8a8c', '#25616c', '#163f4d'], earth: '#0f2733', cap: '#4fb09a', sun: ['#f3f7e4', .72, .24],
    ground: [[0, 14, 13], [15, 22, 9], [29, 40, 12], [45, 52, 10], [59, 72, 12], [84, 95, 11], [101, 117, 7]],
    plats: [[33, 8, 3], [66, 8, 3], [97, 8, 2]],
    movers: [[53, 10, 2, 3, 0, 4], [73, 11, 2, 0, -4, 5], [79, 9, 2, 2, 0, 4]], crumble: [[25, 10], [42, 11]],
    spikes: [[35, 11, 3], [64, 11, 4], [89, 10, 2]], springs: [[94, 10]], checks: [[46, 9], [85, 10]], feather: [9, 12],
    embers: [[17, 8, 4], [25, 7, 2], [33, 7, 3], [42, 8, 2], [55, 8, 2], [66, 7, 3], [73, 5, 2], [79, 7, 3], [88, 7, 3], [97, 7, 2], [104, 6, 4]],
    foes: [['beetle', 19, 8], ['moth', 26, 6], ['beetle', 50, 9], ['moth', 62, 9], ['beetle', 70, 11], ['moth', 87, 7], ['beetle', 106, 6]]
  },
  {
    name: 'Lighthouse climb', tip: 'Cracked ledges fall. Keep moving.', width: 128, start: [3, 14], goal: [122, 4],
    sky: ['#8c3b4a', '#f0785a', '#ffd98a'], hills: ['#d9695a', '#9a4552', '#5e3044'], earth: '#3a1f30', cap: '#f0a04b', sun: ['#fff6d0', .55, .62],
    ground: [[0, 10, 15], [17, 24, 14], [25, 28, 10], [42, 52, 12], [66, 76, 12], [77, 80, 8], [98, 106, 10], [114, 127, 4]],
    plats: [[46, 8, 3], [70, 8, 3], [102, 6, 3]],
    movers: [[53, 11, 2, 4, 0, 4], [61, 9, 2, 0, 3, 4], [90, 7, 2, 4, 0, 5], [107, 9, 2, 0, -5, 5]], crumble: [[12, 14], [31, 10], [35, 11], [39, 11], [83, 8], [87, 8], [111, 5]],
    spikes: [[21, 13, 2], [47, 11, 3], [71, 11, 3]], springs: [], checks: [[43, 11], [78, 7], [99, 9]],
    embers: [[12, 11, 2], [21, 10, 2], [31, 7, 2], [35, 8, 2], [46, 7, 3], [56, 9, 2], [61, 7, 2], [70, 7, 3], [83, 5, 2], [87, 5, 2], [92, 5, 3], [102, 5, 3], [108, 5, 1], [117, 3, 3]],
    foes: [['beetle', 19, 13], ['moth', 34, 7], ['beetle', 51, 11], ['moth', 59, 8], ['beetle', 75, 11], ['moth', 86, 5], ['beetle', 104, 9], ['beetle', 118, 3]]
  }
];
