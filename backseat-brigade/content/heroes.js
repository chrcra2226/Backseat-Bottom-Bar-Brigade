/* =====================================================================
   HEROES                                          content/heroes.js

   WHAT THIS FILE IS FOR
   Every main character and team member: their looks, weapons and items.

   IN THIS FILE  (press Ctrl+F and search for a code, such as [H2])
     [H1]  Colors for skin, hair and clothes
     [H2]  Main characters
     [H3]  Teams that viewers join, and the names of their items
     [H4]  Heads
     [H5]  Bodies

   TO ADD A NEW MAIN CHARACTER
   Copy one entry in [H2], paste it below, and change its name and colors.
   It appears in the "You" menu on the setup page by itself.

   RELATED FILES
     content/enemies.js         the characters you fight
     content/game-settings.js   how strong each fighting style is
     views/pixel-art-tools.js   the code that draws characters
   ===================================================================== */

/* ----- [H1] Colors for skin, hair and clothes ----- */

// Colors that viewers' heroes can be given.
const SKIN_COLORS = ['#f0bd94', '#dca06f', '#b87848', '#8a5432', '#f6cfae'];
const HAIR_COLORS = ['#5a3420', '#2c2030', '#c58a3a', '#a8482a', '#d9d2c4', '#7a4a2a'];
const TUNIC_COLORS = ['#8a6a42', '#5f7a3a', '#9a5a3a', '#5a6a8a', '#a08a5a', '#7a4a5a'];

// The color that subscribers to the channel wear.
const SUBSCRIBER_COLOR = '#8a3fe6';

/* ----- [H2] Main characters ----- */

// The ready-made main characters. "fightStyle" decides how they fight:
// "bow" means from a distance, and "sword" means up close.
const MAIN_CHARACTERS = {
  ranger: {
    label: 'Ranger',
    fightStyle: 'bow',
    projectileType: 'arrow',
    appearance: {
      head: 'hood',
      cloth: '#5c8a2c',
      tunic: '#7a5a34',
      hair: '#5a3420',
      skin: '#f0bd94',
      weapon: 'bow',
      trim: true,
      strap: true,
      beard: true,
    },
  },
  huntress: {
    label: 'Huntress',
    fightStyle: 'bow',
    projectileType: 'arrow',
    appearance: {
      head: 'long',
      cloth: '#5c8a2c',
      tunic: '#6a4a7a',
      hair: '#a8482a',
      skin: '#f6cfae',
      weapon: 'bow',
      trim: true,
      strap: true,
    },
  },
  knight: {
    label: 'Knight',
    fightStyle: 'sword',
    appearance: {
      head: 'plume',
      cloth: '#2f5fc0',
      tunic: '#7c88a4',
      hair: '#5a3420',
      skin: '#f0bd94',
      weapon: 'sword',
      mail: true,
      shield: true,
      trim: true,
    },
  },
  queen: {
    label: 'Queen',
    fightStyle: 'sword',
    appearance: {
      head: 'queen',
      cloth: '#b02a4e',
      tunic: '#e0d2b0',
      hair: '#c58a3a',
      skin: '#dca06f',
      weapon: 'sword',
      trim: true,
    },
  },
  wizard: {
    label: 'Wizard',
    fightStyle: 'bow',
    projectileType: 'orb',
    appearance: {
      head: 'wizard',
      cloth: '#4a3fb0',
      tunic: '#4a3fb0',
      hair: '#d9d2c4',
      skin: '#f0bd94',
      weapon: 'staff',
      visor: '#7fe0ff',
      trim: true,
    },
  },
  captain: {
    label: 'Star captain',
    fightStyle: 'bow',
    projectileType: 'bolt',
    appearance: {
      head: 'cyber',
      cloth: '#c0392b',
      tunic: '#e8e2d6',
      hair: '#2c2030',
      skin: '#dca06f',
      weapon: 'blaster',
      suit: true,
      visor: '#3fd0ff',
      boot: '#3a3f58',
      belt: '#2a2f45',
      trim: true,
    },
  },
  android: {
    label: 'Android',
    fightStyle: 'sword',
    appearance: {
      head: 'robot',
      cloth: '#2fa8a0',
      tunic: '#4a5672',
      hair: '#2c2030',
      skin: '#a9b4cc',
      weapon: 'saber',
      suit: true,
      visor: '#5dffb0',
      boot: '#3a3f58',
      belt: '#2a2f45',
      cloak: false,
      robot: true,
    },
  },
};

/* ----- [H3] Teams that viewers join, and the names of their items ----- */

// Turn any text, such as a viewer's name, into a big number.
// The same text always gives the same number, so a viewer always looks the same.
function textToNumber(text) {
  let total = 7;
  for (const letter of text) {
    // ">>> 0" keeps the number positive and stops it from growing forever.
    total = (total * 31 + letter.charCodeAt(0)) >>> 0;
  }
  return total;
}

// Use part of that big number to choose something from a list.
// A different "part" gives a different choice, so hair and shirt don't always match.
function chooseFromList(bigNumber, list, part) {
  return list[(bigNumber >>> part) % list.length];
}

// The ready-made teams that viewers join.
// "createAppearance" gives every viewer their own look, based on their name
// and the color they use in chat.
const TEAMS = {
  ranger: {
    label: 'Merry band',
    projectileType: 'arrow',
    names: {
      sword: ['Blade', 'Longsword', 'Saber'],
      bow: ['Longbow', 'Hunting Bow', 'Recurve'],
      steal: ['Dagger', 'Stiletto', 'Hooked Knife'],
      armor: ['Jerkin', 'Mail Shirt', 'Bracers', 'Cloak'],
      charm: ['Lucky Coin', 'Fox Charm', 'Oak Ring', 'Raven Feather'],
    },
    createAppearance(bigNumber, fightStyle, isSubscriber, chatColor) {
      const clothColors = ['#5f8f34', '#3f7f6a', '#a8683a', '#4a78b0', '#b0563f'];
      const weapons = { sword: 'sword', bow: 'bow', steal: 'dagger' };
      return {
        head: chooseFromList(bigNumber, ['hood', 'short', 'long', 'band', 'hood'], 3),
        cloth: isSubscriber ? SUBSCRIBER_COLOR : chatColor || chooseFromList(bigNumber, clothColors, 7),
        tunic: chooseFromList(bigNumber, TUNIC_COLORS, 11),
        hair: chooseFromList(bigNumber, HAIR_COLORS, 15),
        skin: chooseFromList(bigNumber, SKIN_COLORS, 19),
        weapon: weapons[fightStyle],
        trim: isSubscriber,
        strap: fightStyle === 'bow',
        scarf: fightStyle === 'steal',
      };
    },
  },

  medieval: {
    label: 'Castle guard',
    projectileType: 'arrow',
    names: {
      sword: ['Broadsword', 'Arming Sword', 'Falchion'],
      bow: ['Crossbow', 'Arbalest', 'Heavy Crossbow'],
      steal: ['Rondel', 'Dirk', 'Poniard'],
      armor: ['Breastplate', 'Gauntlets', 'Hauberk', 'Great Shield'],
      charm: ['Royal Seal', 'Saint Medal', 'Ruby Ring', 'Lion Crest'],
    },
    createAppearance(bigNumber, fightStyle, isSubscriber, chatColor) {
      const clothColors = ['#2f5fc0', '#b8863a', '#2f8a6a', '#b0453f', '#5a6fb8'];
      const armorColors = ['#7c88a4', '#8a93a8', '#6f7890'];
      const weapons = { sword: 'sword', bow: 'crossbow', steal: 'dagger' };
      const heads = {
        sword: ['plume', 'helm', 'plume', 'short'],
        bow: ['helm', 'short', 'long'],
        steal: ['hood', 'band', 'long'],
      };
      const isThief = fightStyle === 'steal';
      return {
        head: chooseFromList(bigNumber, heads[fightStyle], 3),
        cloth: isSubscriber ? SUBSCRIBER_COLOR : chatColor || chooseFromList(bigNumber, clothColors, 7),
        tunic: chooseFromList(bigNumber, isThief ? TUNIC_COLORS : armorColors, 11),
        hair: chooseFromList(bigNumber, HAIR_COLORS, 15),
        skin: chooseFromList(bigNumber, SKIN_COLORS, 19),
        weapon: weapons[fightStyle],
        mail: !isThief,
        shield: fightStyle === 'sword',
        trim: isSubscriber,
        scarf: isThief,
      };
    },
  },

  scifi: {
    label: 'Star crew',
    projectileType: 'bolt',
    names: {
      sword: ['Arc Blade', 'Plasma Edge', 'Ion Saber'],
      bow: ['Blaster', 'Pulse Rifle', 'Ion Pistol'],
      steal: ['Shock Knife', 'Laser Cutter', 'Volt Blade'],
      armor: ['Flight Suit', 'Shield Belt', 'Nano Vest', 'Grav Boots'],
      charm: ['Data Chip', 'Star Core', 'Lucky Bolt', 'Moon Shard'],
    },
    createAppearance(bigNumber, fightStyle, isSubscriber, chatColor) {
      const clothColors = ['#e07a2c', '#2fa8a0', '#d0a030', '#4a78d0', '#c0486a'];
      const suitColors = ['#dfe3ec', '#5a6484', '#c8ccd8', '#4a5672'];
      const hairColors = ['#2c2030', '#d0486a', '#3fa0d0', '#d9d2c4', '#5a3420'];
      const alienSkinColors = ['#7fcf6a', '#6ab8d8', '#c08ad8'];
      const glowColors = ['#5fd8ff', '#5dffb0', '#ffc24a', '#ff7ab0'];
      const weapons = { sword: 'saber', bow: 'blaster', steal: 'dagger' };
      const head = chooseFromList(bigNumber, ['astro', 'cyber', 'robot', 'alien', 'astro', 'cyber'], 3);
      return {
        head: head,
        cloth: isSubscriber ? SUBSCRIBER_COLOR : chatColor || chooseFromList(bigNumber, clothColors, 7),
        tunic: isSubscriber ? '#d8d0ea' : chooseFromList(bigNumber, suitColors, 11),
        hair: chooseFromList(bigNumber, hairColors, 15),
        skin: chooseFromList(bigNumber, head === 'alien' ? alienSkinColors : SKIN_COLORS, 19),
        weapon: weapons[fightStyle],
        suit: true,
        robot: head === 'robot',
        visor: isSubscriber ? '#d08aff' : chooseFromList(bigNumber, glowColors, 23),
        boot: '#3a3f58',
        belt: '#2a2f45',
        shock: true,
        pack: fightStyle !== 'steal' && head === 'astro',
        cloak: head === 'cyber',
        trim: isSubscriber,
      };
    },
  },
};

/* ----- [H4] Heads ----- */

/* Heads and bodies are drawn from letter patterns, a bit like a
   paint-by-numbers picture. Squint and you can see the faces!

   What the letters mean:
     1 2 3   cloth: dark, normal, light
     4 5 6   hair:  dark, normal, light
     7 8 9   skin:  dark, normal, light
     d a A   shirt: dark, normal, light
     m n o   metal: dark, normal, light
     q p P   glowing parts: dark, normal, light
     e  eyes     w  white    r  cheek    l  belt
     g  gold     G  jewel    .  see-through */

const HERO_HEADS = {
  // A pointed hood, as worn by the Ranger.
  hood: [
    '....22333.....',
    '..2222333322..',
    '.122222333322.',
    '.1222222333322',
    '12222211111132',
    '12222144444413',
    '1222144888881.',
    '1222148e88e81.',
    '1122148e88e88.',
    '11221788888r7.',
    '.112217888881.',
    '..11221777711.',
    '...1112222....',
  ],
  // Short hair.
  short: [
    '....55566.....',
    '..5555566665..',
    '.455555566665.',
    '.4555555556665',
    '45555555555565',
    '45554455445545',
    '4554888588588.',
    '455488e88e88..',
    '.45888e88e88..',
    '.47888888r87..',
    '..778888888...',
    '...777777.....',
    '....7788......',
  ],
  // Long hair.
  long: [
    '....55566.....',
    '..5555566665..',
    '.455555566665.',
    '.4555555556665',
    '45555555555565',
    '45555445555545',
    '455544888588..',
    '455448e88e88..',
    '455448e88e88..',
    '45547888r887..',
    '4555477888....',
    '455554777.....',
    '.4555477......',
  ],
  // Hair with a headband.
  band: [
    '....55566.....',
    '..5555566655..',
    '.455555556665.',
    '.4555555556655',
    '22222222222223',
    '11222222222222',
    '1.44888888888.',
    '2.448e88e88...',
    '12.88e88e88...',
    '.27888888r8...',
    '..75558855....',
    '...455555.....',
    '....4555......',
  ],
  // An open metal helmet.
  helm: [
    '.....noo......',
    '...nnnnoooo...',
    '..mnnnnnoooo..',
    '.mnnnnnnnoooo.',
    '.mnnnnnnnnnoo.',
    'mmmnnnnnnnnnnoo',
    'mmmmmmmmmmmmmmm',
    '..mm8e88e88...',
    '..mm8e88e88...',
    '..mmn8888r8...',
    '..mmnn888n....',
    '...mmmnnn.....',
    '....mmmm......',
  ],
  // A helmet with a feather.
  plume: [
    '.222..........',
    '22232.nnoo....',
    '2222nnnnnoo...',
    '122mnnnnnnoo..',
    '12mnnnnnnnnoo.',
    '.mmnnnnnnnnno.',
    '.mmggggggggg..',
    '.mm88e88e88...',
    '.mm88e88e88...',
    '.mmn8888r8n...',
    '..mmnn88nn....',
    '...mmnnnn.....',
    '....mmmm......',
  ],
  // A tall hat and a long beard.
  wizard: [
    '..23..........',
    '..223.........',
    '...2223.......',
    '...22223......',
    '..2222233.....',
    '.ggggggggg....',
    '2222222223333.',
    '.244888888....',
    '..488e88e88...',
    '..488e88e88...',
    '...w88888w....',
    '...wwwwwww....',
    '....wwwww.....',
  ],
  // A crown and long hair.
  queen: [
    '..g.g.g.g.....',
    '..gGgGgGg.....',
    '..ggggggg.....',
    '.455555566....',
    '45555555556...',
    '455554455545..',
    '455544888588..',
    '455448e88e88..',
    '455448e88e88..',
    '45547888r887..',
    '4555477888....',
    '455554777.....',
    '.4555477......',
  ],
  // A space helmet.
  astro: [
    '....noooo.....',
    '..mnnnnnooo...',
    '.mnnnnnnnnoo..',
    'mnnnqqqqqqqno.',
    'mnnqppppppPPn.',
    'mnnqppppppPPn.',
    'mnnqppppppppn.',
    'mnnqpppppppqn.',
    'mmnnqqpppqqn..',
    '.mmnnnnnnnnn..',
    '..mmnnnnnn....',
    '...mmmmmm.....',
    '....mmmm......',
  ],
  // Short hair with glowing glasses.
  cyber: [
    '....55566.....',
    '..5555566665..',
    '.455555566665.',
    '.4555555556665',
    '45555555555565',
    '45554455445545',
    '4554888588588.',
    '4554qpppppPP..',
    '.458qpppppPP..',
    '.47888888r87..',
    '..778888888...',
    '...777777.....',
    '....7788......',
  ],
  // A robot with an antenna.
  robot: [
    '......pP......',
    '......n.......',
    '..mnnnnnnno...',
    '.mnnnnnnnnoo..',
    '.mnnnnnnnnno..',
    '.mn111111111..',
    '.mn1pP11pP11..',
    '.mn1pp11pp11..',
    '.mn111111111..',
    '.mnnnnnnnnnn..',
    '.mmn1n1n1nn...',
    '..mmmmmmmm....',
    '....1111......',
  ],
  // A big-eyed alien.
  alien: [
    '...88889999...',
    '..8888888999..',
    '.788888888899.',
    '.788888888889.',
    '7788888888888.',
    '7788eee88eee8.',
    '7788eewe8eewe.',
    '.788eeee8eeee.',
    '.77888ee88ee..',
    '..778888888...',
    '...7788888....',
    '....77888.....',
    '....7788......',
  ],
};

/* ----- [H5] Bodies ----- */

// Three kinds of body: a space suit, normal clothes and metal armor.
// Three kinds of body: a space suit, normal clothes and metal armor.
const SUIT_PATTERN = [
  '..aaAAAA..',
  '.aaaapAAA.',
  '.daaappAA.',
  '.daaaaaaA.',
  '.ddaaaaaa.',
  '.lllllPll.',
  '.daaaaaAA.',
  '.ddaaaaAA.',
];
const BODY_PATTERN = [
  '..aaAAAA..',
  '.aaaaAAAA.',
  '.daaaaaAA.',
  '.daaaaaaA.',
  '.ddaaaaaa.',
  '.lllllgll.',
  '.daaaaaAA.',
  'ddaaaaaaAA',
];
const ARMOR_PATTERN = [
  '..aaAAAA..',
  '.aaaaaAAA.',
  '.daaagaAA.',
  '.dagggaaA.',
  '.ddaagaaa.',
  '.lllllgll.',
  '.daaaaaAA.',
  'ddaaaaaaAA',
  'ddaaaaaaAA',
];
