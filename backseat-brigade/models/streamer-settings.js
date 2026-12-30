/* =====================================================================
   STREAMER SETTINGS                               models/streamer-settings.js

   WHAT THIS FILE IS FOR
   Everything the streamer chooses on the setup page.

   IN THIS FILE  (press Ctrl+F and search for a code, such as [M2])
     [M1]  The 13 cards of the "Your look" section
     [M2]  Reading and remembering settings
     [M3]  Names shown in the game
     [M4]  Questions about the chosen look

   RELATED FILES
     content/game-settings.js             the settings used the first time
     views/setup-page.js                  shows these settings on the page
     controllers/setup-page-buttons.js    changes them when you click
   ===================================================================== */

/* ----- [M1] The 13 cards of the "Your look" section ----- */

// The 13 cards on the setup page.
//   group:            which row of the page the card is in
//   choices:          the ready-made models to pick from
//   normalHeight:     how tall a streamer's own picture is drawn, in small pixels
//   canShoot:         show the "Shoots" menu for own pictures
//   canChooseRange:   show the "Fights" menu for own pictures
const LOOK_CARDS = [
  {
    id: 'main',
    group: 'you',
    title: 'You',
    choices: MAIN_CHARACTERS,
    normalHeight: 30,
    canShoot: true,
    canChooseRange: true,
  },
  { id: 'pet', group: 'you', title: 'Your pet', choices: PETS, normalHeight: 16 },
  { id: 'sword', group: 'you', title: 'Team: sword', choices: TEAMS, normalHeight: 30 },
  { id: 'bow', group: 'you', title: 'Team: bow', choices: TEAMS, normalHeight: 30, canShoot: true },
  { id: 'steal', group: 'you', title: 'Team: steal', choices: TEAMS, normalHeight: 30 },
  { id: 'guard', group: 'enemy', title: 'Regular enemy', choices: ENEMY_GROUPS, normalHeight: 30 },
  {
    id: 'archer',
    group: 'enemy',
    title: 'Ranged enemy',
    choices: ENEMY_GROUPS,
    normalHeight: 30,
    canShoot: true,
  },
  { id: 'brute', group: 'enemy', title: 'Heavy enemy', choices: ENEMY_GROUPS, normalHeight: 33 },
  { id: 'boss', group: 'enemy', title: 'Boss', choices: ENEMY_GROUPS, normalHeight: 37 },
  { id: 'treasure', group: 'enemy', title: 'Treasure', choices: TREASURES, normalHeight: 32 },
  { id: 'area1', group: 'scenery', title: 'Area 1', choices: SCENES },
  { id: 'area2', group: 'scenery', title: 'Area 2', choices: SCENES },
  { id: 'area3', group: 'scenery', title: 'Area 3', choices: SCENES },
];

function findLookCard(id) {
  return LOOK_CARDS.find((card) => card.id === id);
}

const NAME_BOXES = [
  { id: 'area1', label: 'Area 1 name' },
  { id: 'area2', label: 'Area 2 name' },
  { id: 'area3', label: 'Area 3 name' },
  { id: 'boss', label: 'Boss name' },
  { id: 'village', label: 'What gold supports' },
];
const COLOR_BOXES = [
  { id: 'borderColor', label: 'Panel border color' },
  { id: 'headingColor', label: 'Heading color' },
];

/* ----- [M2] Reading and remembering settings ----- */

// The file made for OBS has the streamer's settings written inside it.
// On the setup page this is empty.
const settingsInsideFile = JSON.parse(getElement('file-settings').textContent || '{}');

class Settings {
  // Start with the normal settings, then replace them with anything already chosen.
  constructor() {
    Object.assign(this, STARTING_SETTINGS);
    if (!settingsInsideFile.isStreamFile) {
      Object.assign(this, saveManager.readRememberedSettings());
    }
    Object.assign(this, settingsInsideFile);
    this.repairLook();
  }

  // Remember the settings for next time. The OBS file never needs to do this.
  remember() {
    if (settingsInsideFile.isStreamFile) {
      return;
    }
    const worked = browserStorage.write('backseat.settings', { ...this, isStreamFile: false });
    const message = getElement('look-message');
    message.hidden = worked;
    message.textContent = worked
      ? ''
      : 'Your pictures are too large for this page to remember. They will still go into the OBS file, so save it before you close this page.';
  }

  // Twitch names have 2 to 25 letters, numbers or underscores.
  hasChannelName() {
    return /^\w{2,25}$/.test(this.channel);
  }

  // Fill in any missing or unknown choices, so the game always has something to draw.
  repairLook() {
    const normalLook = READY_MADE_PARTIES.ranger.look;
    const savedLook = this.look || {};
    this.look = {
      ...normalLook,
      ...savedLook,
      ownPictures: savedLook.ownPictures || {},
      customNames: savedLook.customNames || {},
    };
    for (const card of LOOK_CARDS) {
      const choice = this.look[card.id];
      const isKnown = choice === 'own' ? this.look.ownPictures[card.id] : card.choices[choice];
      if (!isKnown) {
        this.look[card.id] = normalLook[card.id];
      }
    }
  }

  /* ----- [M3] Names shown in the game ----- */

  // "areaNumber" is 0, 1 or 2, because counting starts at 0.
  getNormalAreaName(areaNumber) {
    const choice = this.look['area' + (areaNumber + 1)];
    return choice === 'own' ? 'Area ' + (areaNumber + 1) : SCENES[choice].areaName;
  }

  getAreaName(areaNumber) {
    return this.look.customNames['area' + (areaNumber + 1)] || this.getNormalAreaName(areaNumber);
  }

  getNormalBossName() {
    const choice = this.look.boss;
    return choice === 'own' ? 'The boss' : ENEMY_GROUPS[choice].names.boss;
  }

  getBossName() {
    return this.look.customNames.boss || this.getNormalBossName();
  }

  getVillageName() {
    return this.look.customNames.village || 'Village';
  }

  getTreasureName() {
    const choice = this.look.treasure;
    return choice === 'own' ? 'Treasure' : TREASURES[choice].noun;
  }

  // The names a new item can have, for example a list of bows.
  // "gearKind" is 'weapon', 'armor' or 'charm'.
  getItemNames(gearKind, fightStyle) {
    const team = TEAMS[this.look[fightStyle]] || TEAMS.ranger;
    return gearKind === 'weapon' ? team.names[fightStyle] : team.names[gearKind];
  }

  /* ----- [M4] Questions about the chosen look ----- */

  // Does the character on this card fight from a distance?
  fightsFromDistance(cardId) {
    if (cardId === 'main') {
      const choices = this.look.ownPictures.main || {};
      return choices.fightsFromDistance !== false;
    }
    return cardId === 'bow' || cardId === 'archer';
  }

  // What an enemy shoots: 'arrow', 'bolt' (a laser) or 'orb' (magic).
  getEnemyProjectile(kind) {
    const choice = this.look[kind];
    if (choice === 'own') {
      return this.look.ownPictures[kind].projectileType || 'arrow';
    }
    return ENEMY_GROUPS[choice].projectileType;
  }
}
