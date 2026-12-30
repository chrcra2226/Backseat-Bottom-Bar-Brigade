/* =====================================================================
   ENEMIES                                         content/enemies.js

   WHAT THIS FILE IS FOR
   Every enemy: how strong they are and what they look like.

   IN THIS FILE  (press Ctrl+F and search for a code, such as [E2])
     [E1]  How strong each kind of enemy is
     [E2]  Enemy groups
     [E3]  Heads

   TO ADD A NEW ENEMY GROUP
   Copy one whole group in [E2], paste it below, and change its id, names
   and colors. It appears in the enemy menus on the setup page by itself.

   RELATED FILES
     content/heroes.js          explains the letters used to draw heads
     content/game-settings.js   changes how hard all enemies hit
   ===================================================================== */

/* ----- [E1] How strong each kind of enemy is ----- */

// The strength of each kind of enemy. For health and attack, 1 is normal.
const ENEMY_KINDS = {
  guard: { health: 1, attack: 1, attackDelay: 1.25, range: 18, experience: 8 },
  archer: { health: 0.7, attack: 1.05, attackDelay: 1.6, range: 165, experience: 8 },
  brute: { health: 2.3, attack: 1.45, attackDelay: 1.7, range: 20, experience: 16 },
  boss: { health: 5.2, attack: 1.7, attackDelay: 1.35, range: 20, experience: 60 },
};

/* ----- [E2] Enemy groups ----- */

// The ready-made enemy groups. Each has four kinds of enemy.
const ENEMY_GROUPS = {
  baron: {
    label: "Baron's men",
    projectileType: 'arrow',
    names: { guard: 'Guard', archer: 'Archer', brute: 'Knight', boss: 'The Baron' },
    guard: {
      head: 'helm',
      cloth: '#a3243f',
      tunic: '#b8304a',
      hair: '#5a3420',
      skin: '#e8b088',
      weapon: 'spear',
      cloak: false,
      mail: true,
      shield: true,
    },
    archer: {
      head: 'band',
      cloth: '#a3243f',
      tunic: '#7a3a46',
      hair: '#2c2030',
      skin: '#dca06f',
      weapon: 'bow',
      cloak: false,
    },
    brute: {
      head: 'great',
      cloth: '#a3243f',
      tunic: '#5a6078',
      hair: '#2c2030',
      skin: '#dca06f',
      weapon: 'mace',
      mail: true,
      elite: true,
    },
    boss: {
      head: 'noble',
      cloth: '#c0304e',
      tunic: '#e0a63a',
      hair: '#d9d2c4',
      skin: '#f0bd94',
      weapon: 'sword',
      trim: true,
      elite: true,
    },
  },
  bones: {
    label: 'Bone King’s horde',
    projectileType: 'arrow',
    names: { guard: 'Skeleton', archer: 'Goblin', brute: 'Horned brute', boss: 'The Bone King' },
    guard: {
      head: 'skull',
      cloth: '#4a5a4a',
      tunic: '#6a6a58',
      hair: '#2c2030',
      skin: '#d8d2b8',
      weapon: 'sword',
      cloak: false,
      visor: '#ff5a3a',
      boot: '#8a8468',
      shield: true,
    },
    archer: {
      head: 'goblin',
      cloth: '#7a5a34',
      tunic: '#7a5a34',
      hair: '#2c2030',
      skin: '#7fa848',
      weapon: 'bow',
      cloak: false,
      visor: '#ffd04a',
      strap: true,
    },
    brute: {
      head: 'horned',
      cloth: '#5a3a5a',
      tunic: '#4a4458',
      hair: '#2c2030',
      skin: '#8aa060',
      weapon: 'mace',
      mail: true,
      elite: true,
      visor: '#ff5a3a',
      metal: '#7c7890',
    },
    boss: {
      head: 'boneking',
      cloth: '#3f7a5a',
      tunic: '#4a4458',
      hair: '#d9d2c4',
      skin: '#e4dec4',
      weapon: 'staff',
      trim: true,
      elite: true,
      visor: '#7dff8a',
    },
  },
  machines: {
    label: 'Machine fleet',
    projectileType: 'bolt',
    names: { guard: 'Sentry bot', archer: 'Trooper', brute: 'War mech', boss: 'The Overlord' },
    guard: {
      head: 'robot',
      cloth: '#7a3040',
      tunic: '#6a7088',
      hair: '#2c2030',
      skin: '#a9b4cc',
      weapon: 'saber',
      cloak: false,
      suit: true,
      robot: true,
      visor: '#ff4a4a',
      boot: '#3a3f58',
      belt: '#2a2f45',
    },
    archer: {
      head: 'trooper',
      cloth: '#4a4f66',
      tunic: '#4a4f66',
      hair: '#2c2030',
      skin: '#a9b4cc',
      weapon: 'blaster',
      cloak: false,
      suit: true,
      robot: true,
      visor: '#ff4a4a',
      boot: '#2a2f45',
      belt: '#1d2133',
      metal: '#8a90a8',
    },
    brute: {
      head: 'horned',
      cloth: '#a04a2a',
      tunic: '#a04a2a',
      hair: '#2c2030',
      skin: '#a9b4cc',
      weapon: 'mace',
      cloak: false,
      suit: true,
      robot: true,
      elite: true,
      visor: '#ffb03a',
      metal: '#b87a4a',
      boot: '#3a3f58',
      belt: '#2a2f45',
      pack: true,
    },
    boss: {
      head: 'overlord',
      cloth: '#5a2a8a',
      tunic: '#3a3050',
      hair: '#2c2030',
      skin: '#a9b4cc',
      weapon: 'saber',
      suit: true,
      elite: true,
      visor: '#ff3a6a',
      boot: '#2a2f45',
      belt: '#1d2133',
      trim: true,
    },
  },
};

/* ----- [E3] Heads ----- */

// The letters mean the same as in content/heroes.js, section [H4].
const ENEMY_HEADS = {
  // A closed knight helmet.
  great: [
    '....nnnooo....',
    '..mnnnnnooo...',
    '.mmnnnnnnooo..',
    '.mnnnnnnnnoo..',
    '.mnnnnnngnoo..',
    '.mnnnnnggggn..',
    '.mm111111g11..',
    '.mnnnnnngnoo..',
    '.mnnnnnngnoo..',
    '.mnnn1n1gn1o..',
    '.mmnnn1n1n1...',
    '..mmnnnnnn....',
    '...mmmmmm.....',
  ],
  // A crown and a trimmed beard.
  noble: [
    '..gg.gg.gg....',
    '..gGgGgGgG....',
    '..gggggggg....',
    '.4555555556...',
    '4555555555565.',
    '45554455445545',
    '4554888588588.',
    '455488e88e88..',
    '.45888e88e88..',
    '.4788885555...',
    '..77855.58....',
    '...775555.....',
    '....7755......',
  ],
  // A space soldier helmet.
  trooper: [
    '....nnnnoo....',
    '..nnnnnnooo...',
    '.mnnnnnnnooo..',
    '.mnnnnnnnnoo..',
    'mmn111111111..',
    'mmn1pppppPP1..',
    'mmnn1pppppp1..',
    'mmnnn111111...',
    '.mmnnnnnnno...',
    '.mmnn1n1n1n...',
    '..mmnnnnnn....',
    '...mmmmmm.....',
    '....1111......',
  ],
  // A skeleton.
  skull: [
    '....88999.....',
    '..888899999...',
    '.78888889999..',
    '.78888888899..',
    '778888888888..',
    '7788eee8eee8..',
    '7788epe8epe8..',
    '.788eee8eee8..',
    '.7788888e888..',
    '..7788888888..',
    '...78e8e8e8...',
    '...7888888....',
    '....7777......',
  ],
  // A big-eared goblin.
  goblin: [
    '....88889.....',
    '..888888899...',
    '.78888888889..',
    '.788888888889.',
    '9988888888888.',
    '88988ee88ee88.',
    '.8888ep88ep88.',
    '..788ee88ee888',
    '..778888888888',
    '..7788888888..',
    '...78w8w8w....',
    '...7788888....',
    '....7777......',
  ],
  // A helmet with horns.
  horned: [
    'w.........w...',
    'ww.......ww...',
    '.ww.nnoo.ww...',
    '..wnnnnooow...',
    '..mnnnnnnoo...',
    '.mnnnnnnnnoo..',
    '.mn11111111o..',
    '.mn1pp11pp1n..',
    '.mn11111111n..',
    '.mmnnn1nnnn...',
    '..mmn1n1nn....',
    '...mmmmmm.....',
    '....1111......',
  ],
  // A skeleton with a crown.
  boneking: [
    '..g..g..g.....',
    '..gg.gG.gg....',
    '..ggggGggg....',
    '.78888888999..',
    '778888888888..',
    '7788eee8eee8..',
    '7788epe8epe8..',
    '.788eee8eee8..',
    '.7788888e888..',
    '..7788888888..',
    '...78e8e8e8...',
    '...7888888....',
    '....7777......',
  ],
  // A dark hood over a metal face.
  overlord: [
    '....22333.....',
    '..222222333...',
    '.12222222233..',
    '.12111111113..',
    '121111111111..',
    '1211pPp1pPp1..',
    '1211ppp1ppp1..',
    '12211111111...',
    '.1221nnnnn1...',
    '.1221n1n1n1...',
    '..1221nnnn....',
    '...122222.....',
    '....1222......',
  ],
};
