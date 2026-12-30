/* =====================================================================
   GAME SETTINGS                                   content/game-settings.js

   WHAT THIS FILE IS FOR
   The numbers and words you are most likely to change. Change one, save
   this file, and refresh index.html to see what happens.

   IN THIS FILE  (press Ctrl+F and search for a code, such as [G2])
     [G1]  Version number
     [G2]  The party and saving
     [G3]  Fighting styles
     [G4]  Difficulty and enemies
     [G5]  Gold, prices and items
     [G6]  Words that viewers can type in chat
     [G7]  The three ready-made parties
     [G8]  Settings for someone who opens the game for the first time
     [G9]  Colors for messages
     [G10] Test viewers
     [G11] Twitch sign-in

   RELATED FILES
     content/heroes.js    the characters and the names of their items
     content/enemies.js   how strong each kind of enemy is
   ===================================================================== */

/* ----- [G1] Version number ----- */

// Raise this every time you share a new version. It is shown on the setup page.
const GAME_VERSION = '1.9.1';

/* ----- [G2] The party and saving ----- */

// The most characters in the party at once, counting the streamer.
const MAX_PARTY_SIZE = 8;

// How often the game saves by itself.
const SECONDS_BETWEEN_SAVES = 5;

// After a restart, the party comes back if the game was closed for less than this.
const KEEP_PARTY_HOURS = 6;

/* ----- [G3] Fighting styles ----- */

// How good each fighting style is.
//   health, attack:  1 is normal, and bigger is better
//   attackDelay:     seconds between attacks, so smaller is faster
//   range:           how far away they can hit from
const FIGHT_STYLES = {
  sword: { health: 1.35, attack: 0.95, attackDelay: 1.15, range: 19 },
  bow: { health: 0.85, attack: 1, attackDelay: 1.35, range: 175 },
  steal: { health: 0.95, attack: 0.9, attackDelay: 0.85, range: 18 },
};

// The chance of a lucky hit: 0.09 means 9 out of 100 hits.
const LUCKY_HIT_CHANCE = 0.09;
const LUCKY_HIT_CHANCE_FOR_THIEVES = 0.22;

// A lucky hit does this many times the normal damage.
const LUCKY_HIT_POWER = 1.8;

// !heal gives back this share of everyone's health. 0.5 means half.
const HEAL_SHARE = 0.5;
const HEAL_WAIT_SECONDS = 60;

/* ----- [G4] Difficulty and enemies ----- */

// How hard all enemies hit. Raise it to make the game harder.
const ENEMY_STRENGTH = 0.24;

// The chance that an enemy is an archer.
const ARCHER_CHANCE = 0.34;

// The chance that a heavy enemy joins a wave, from stage 4 onward.
const BRUTE_CHANCE = 0.35;

const WAVES_PER_STAGE = 3;
const STAGES_PER_AREA = 10;

/* ----- [G5] Gold, prices and items ----- */

// The price of !buy is the first number, plus the second number for each
// point of power that the old item has.
const UPGRADE_PRICE = 40;
const UPGRADE_PRICE_PER_POWER = 6;

// Thieves get this many times the normal treasure gold.
const THIEF_GOLD_BONUS = 1.3;

// The chance to find an item. Bosses always give one.
const ITEM_CHANCE_FROM_TREASURE = 0.16;
const ITEM_CHANCE_FROM_ENEMY = 0.07;

// How rare items can be, from most common to rarest.
//   chance: how often it is found. All the chances together should make 1.
//   power:  better items are stronger
const RARITIES = [
  { name: 'Plain', color: '#e8e2d2', power: 1, chance: 0.52 },
  { name: 'Fine', color: '#9be063', power: 1.35, chance: 0.28 },
  { name: 'Rare', color: '#6fb7ff', power: 1.8, chance: 0.14 },
  { name: 'Epic', color: '#c48bff', power: 2.4, chance: 0.048 },
  { name: 'Legendary', color: '#ffc64a', power: 3.2, chance: 0.012 },
];

/* ----- [G6] Words that viewers can type in chat ----- */

// The left side is what the command does. The right side lists the words that
// work after an exclamation mark. Add a word to a list to make it work too.
const CHAT_COMMANDS = {
  join: ['join'],
  sword: ['sword', 'saber', 'blade'],
  bow: ['bow', 'crossbow', 'blaster', 'magic'],
  steal: ['steal', 'thief', 'hack'],
  showStats: ['me', 'stats'],
  give: ['give'],
  buy: ['buy'],
  leave: ['leave'],
  heal: ['heal'],
  kick: ['kick'],
  skip: ['skip'],
  pause: ['pause'],
  resume: ['resume'],
};

// Only the streamer and moderators can use these.
const STREAMER_ONLY_COMMANDS = ['heal', 'kick', 'skip', 'pause', 'resume'];

// Words that choose a fighting style when someone redeems the reward.
// They also work inside a sentence, such as "I want the bow please".
const FIGHT_STYLE_WORDS = {
  sword: ['sword', 'fight', 'knight', 'warrior', 'saber', 'blade'],
  bow: ['bow', 'archer', 'arrow', 'crossbow', 'blaster', 'gun', 'shoot', 'magic'],
  steal: ['steal', 'thief', 'rogue', 'sneak', 'dagger', 'hack'],
};

/* ----- [G7] The three ready-made parties ----- */

// The words on the right, such as 'fox', are ids from the other content files.
// The three ready-made parties. Clicking one sets every choice at once.
const READY_MADE_PARTIES = {
  ranger: {
    label: 'Ranger party',
    playerName: 'Ranger',
    look: {
      main: 'ranger',
      pet: 'fox',
      sword: 'ranger',
      bow: 'ranger',
      steal: 'ranger',
      guard: 'baron',
      archer: 'baron',
      brute: 'baron',
      boss: 'baron',
      treasure: 'wagon',
      area1: 'forest',
      area2: 'pass',
      area3: 'keep',
      borderColor: '#6d5796',
      headingColor: '#d9f0a0',
    },
  },
  medieval: {
    label: 'Medieval party',
    playerName: 'Knight',
    look: {
      main: 'knight',
      pet: 'hound',
      sword: 'medieval',
      bow: 'medieval',
      steal: 'medieval',
      guard: 'bones',
      archer: 'bones',
      brute: 'bones',
      boss: 'bones',
      treasure: 'chest',
      area1: 'meadow',
      area2: 'crypt',
      area3: 'throne',
      borderColor: '#a07a3c',
      headingColor: '#ffe0a0',
    },
  },
  scifi: {
    label: 'Sci-fi party',
    playerName: 'Captain',
    look: {
      main: 'captain',
      pet: 'robodog',
      sword: 'scifi',
      bow: 'scifi',
      steal: 'scifi',
      guard: 'machines',
      archer: 'machines',
      brute: 'machines',
      boss: 'machines',
      treasure: 'pod',
      area1: 'moon',
      area2: 'city',
      area3: 'ship',
      borderColor: '#2f8fb0',
      headingColor: '#9ff0ff',
    },
  },
};

/* ----- [G8] Settings for someone who opens the game for the first time ----- */

// The settings used the first time someone opens the setup page.
const STARTING_SETTINGS = {
  channel: '', // empty, so every streamer types their own
  joinMethod: 'points', // 'points', 'both' or 'free'
  pointCost: '500',
  lineLimit: '10', // a number, or 'all' for no limit
  rewardId: '', // Twitch's id for the channel point reward
  background: 'on', // 'on' for scenery, or 'off' for see-through
  playerName: 'Ranger',
  petName: 'Fox',
  soundVolume: 0.4, // from 0 (silent) to 1 (loud)
  isStreamFile: false, // true only inside the file made for OBS
};

/* ----- [G9] Colors for messages ----- */

// Colors used for messages and numbers.
const COLORS = {
  white: '#f6f1e4',
  lightGreen: '#d9f0a0',
  green: '#9be063',
  gold: '#ffd061',
  orange: '#ffab85',
  purple: '#d2b0ff',
};

/* ----- [G10] Test viewers ----- */

// These appear when you click "Add a test viewer" on the setup page.
const TEST_VIEWER_NAMES = [
  'Wrenfoot',
  'Hobnail',
  'Nettlebee',
  'Old_Barley',
  'DuskWren',
  'Quillsworth',
  'TallowJack',
  'MossAndMead',
  'Fernhollow',
  'Ashby',
  'Pipkin',
  'Bramble_',
  'Thistledown',
  'Oakhollow',
  'Merrit',
];
const TEST_VIEWER_COLORS = ['', '#5fae5a', '#d9713a', '#4a90d0', '#d0506a'];

/* ----- [G11] Twitch sign-in ----- */

// The game's Client ID from dev.twitch.tv/console. It is safe to share.
// Leave it empty to turn sign-in off. Never put a client secret here.
const TWITCH_CLIENT_ID = 'v4k874lrua4sr0u6i3jsicszao8d95';

// The reward that the game makes. The second title is used if the first is taken.
const REWARD_TITLES = ['Join the party', 'Join the Backseat Brigade'];
const REWARD_PROMPT = 'Type sword, bow or steal';
