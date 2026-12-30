/* =====================================================================
   GAME RULES                                      models/game-rules.js

   WHAT THIS FILE IS FOR
   Everything about one adventure: who is here, where the party is, and
   what happens next.

   IN THIS FILE  (press Ctrl+F and search for a code, such as [R2])
     [R1]  Village: grows when viewers give gold
     [R2]  WaitingLine: viewers who are waiting for a place
     [R3]  Game: facts about what is happening right now
     [R4]  Game: questions about the party
     [R5]  Game: joining and leaving
     [R6]  Game: stages, waves and treasure
     [R7]  Game: where everyone stands, and healing
     [R8]  Game: messages
     [R9]  Game: starting again from a save

   RELATED FILES
     models/fighters.js                     what one hero or enemy can do
     controllers/game-clock-and-sound.js    moves everything forward in time
   ===================================================================== */

// How far down the strip the characters' feet are.
const GROUND_Y = 65;

/* ----- [R1] Village: grows when viewers give gold ----- */

class Village {
  constructor(savedVillage) {
    this.level = 0;
    this.gold = 0;
    this.totalGold = 0;
    if (savedVillage) {
      Object.assign(this, savedVillage); // copy the saved numbers
    }
  }

  getGoldNeeded() {
    return 150 + this.level * 120;
  }

  // Gold given to the poor makes the village grow, which makes every hero tougher.
  receiveGold(gold) {
    this.gold += gold;
    this.totalGold += gold;
    while (this.gold >= this.getGoldNeeded()) {
      this.gold -= this.getGoldNeeded();
      this.level++;
      for (const hero of game.party) {
        hero.updateStrength();
      }
      game.showBanner(
        `${settings.getVillageName()} reached level ${this.level}. Everyone is tougher!`,
        COLORS.lightGreen,
      );
      soundPlayer.play('level');
    }
  }
}

/* ----- [R2] WaitingLine: viewers who are waiting for a place ----- */

class WaitingLine {
  constructor() {
    this.viewers = []; // the first one in this list is next
    this.turnedAway = []; // viewers who paid but found no room
  }

  // The most viewers who can wait in line.
  getLimit() {
    if (settings.lineLimit === 'all') {
      return Infinity; // no limit
    }
    return Math.max(0, parseInt(settings.lineLimit) || 0);
  }

  isFull() {
    const isPartyFull = game.getActiveHeroes().length >= MAX_PARTY_SIZE;
    const someoneIsWaiting = this.viewers.length > 0;
    return this.viewers.length >= this.getLimit() && (someoneIsWaiting || isPartyFull);
  }

  // There is no room. If the viewer paid, remember their name so they can be refunded.
  // "isRefunded" is true when the game gives the points back by itself.
  turnAway(viewer, hasPaid, isRefunded) {
    if (hasPaid && !isRefunded && !viewer.isTestViewer) {
      this.turnedAway.unshift({ name: String(viewer.name).slice(0, 30), time: Date.now() });
      this.turnedAway = this.turnedAway.slice(0, 50); // keep the newest 50
      saveManager.saveGame();
    }
    // Skip the message if several are already waiting to be shown.
    if (game.waitingBanners.length < 3) {
      let message = `No room yet, ${viewer.name}. Try again soon`;
      if (isRefunded) {
        message = `No room for ${viewer.name}. Points are refunded`;
      } else if (hasPaid) {
        message = `No room for ${viewer.name}. Points can be refunded`;
      }
      game.showBanner(message, COLORS.orange);
    }
  }
}

/* ----- [R3] Game: facts about what is happening right now ----- */

class Game {
  constructor() {
    this.difficulty = 1; // slowly rises while the party survives
    this.time = 0; // seconds since the game started
    this.isPaused = false;

    // Where the party is on its journey.
    this.regionNumber = 0; // 0, 1 or 2
    this.stageNumber = 1; // starts at 1
    this.waveNumber = 0; // starts at 0
    this.phase = 'travel'; // 'travel', 'fight' or 'rest'
    this.phaseTimeLeft = 3;
    this.fightTime = 0;
    this.scrollDistance = 0; // how far the scenery has moved
    this.scrollSpeed = 0;

    // Who is here.
    this.party = []; // heroes on screen, including the streamer
    this.waitingLine = new WaitingLine();
    this.heroRecords = {}; // every viewer who ever joined: level, gold and gear
    this.returningParty = null; // the party to bring back after a restart
    this.enemies = [];
    this.treasure = null;
    this.pet = { xPosition: 120, speed: 0, carryTimeLeft: 0 };
    this.lastHeroX = 0; // where the hero at the back is

    this.village = new Village();
    this.nextHealTime = 0;
    this.nextSaveTime = 0;

    // Things that fly around for a moment and then disappear.
    this.projectiles = []; // arrows, lasers and magic
    this.floatingTexts = []; // damage numbers and short words
    this.sparks = [];
    this.flyingCoins = [];

    // Messages.
    this.currentBanner = null; // the big message at the top
    this.waitingBanners = []; // big messages still to be shown
    this.news = []; // small messages in the right panel
    this.startMessage = '';
  }

  /* ----- [R4] Game: questions about the party ----- */

  getActiveHeroes() {
    return this.party.filter((hero) => !hero.isDefeated);
  }

  // The heroes that belong to viewers, without the streamer.
  getActiveViewers() {
    return this.party.filter((hero) => !hero.isStreamer && !hero.isDefeated);
  }

  getHeroesFromLeftToRight() {
    return this.getActiveHeroes().sort((first, second) => first.xPosition - second.xPosition);
  }

  getAverageViewerLevel() {
    const viewers = this.getActiveViewers();
    if (viewers.length === 0) {
      return streamerHero.level;
    }
    let total = 0;
    for (const viewer of viewers) {
      total += viewer.level;
    }
    return total / viewers.length;
  }

  // Find a hero in the party by the viewer's id.
  findInParty(id) {
    return this.party.find((hero) => hero.id === id && !hero.isDefeated);
  }

  // The highest level wins. If it's a tie, whoever gave the most gold wins.
  findTopHero() {
    let topHero = null;
    for (const id in this.heroRecords) {
      const record = this.heroRecords[id];
      const isBetter =
        !topHero ||
        record.level > topHero.level ||
        (record.level === topHero.level && record.goldGiven > topHero.goldGiven);
      if (isBetter) {
        topHero = record;
      }
    }
    return topHero;
  }

  /* ----- [R5] Game: joining and leaving ----- */

  // A viewer wants to join.
  //   fightStyle: 'sword', 'bow', 'steal', or null if they didn't choose
  //   hasPaid:    true if they spent channel points
  //   canRefund:  true if the game can give the points back by itself
  // Gives back true if they got something, or false if they should be refunded.
  join(viewer, fightStyle, hasPaid, canRefund = false) {
    const hero = this.findInParty(viewer.id);
    const waitingViewer = this.waitingLine.viewers.find((waiting) => waiting.id === viewer.id);

    if (!hero && !waitingViewer && this.waitingLine.isFull()) {
      this.waitingLine.turnAway(viewer, hasPaid, canRefund);
      return false;
    }

    // Find what we know about this viewer, or start a new record.
    if (!this.heroRecords[viewer.id]) {
      this.heroRecords[viewer.id] = createHeroRecord(viewer.name);
    }
    const record = this.heroRecords[viewer.id];
    record.name = viewer.name;
    if (viewer.isTestViewer) {
      record.isTestViewer = true;
    }
    if (fightStyle) {
      record.fightStyle = fightStyle;
    }
    if (!record.fightStyle) {
      record.fightStyle = pickRandom(['sword', 'bow', 'steal']);
    }

    // Already in the party: paying again heals them.
    if (hero) {
      if (fightStyle && fightStyle !== hero.fightStyle) {
        hero.changeFightStyle(fightStyle);
      }
      if (hasPaid) {
        hero.health = hero.maxHealth;
        hero.showText('Healed', COLORS.green);
        this.addNews(viewer.name + ' is healed');
      }
      return true;
    }

    // Already in line: they keep their place, but can change their style.
    if (waitingViewer) {
      if (fightStyle) {
        waitingViewer.fightStyle = fightStyle;
        saveManager.saveGame();
      }
      return false;
    }

    const newcomer = {
      id: viewer.id,
      name: viewer.name,
      isSubscriber: viewer.isSubscriber,
      color: viewer.color,
      fightStyle: record.fightStyle,
      isTestViewer: viewer.isTestViewer,
    };
    const hasRoom = this.getActiveHeroes().length < MAX_PARTY_SIZE;
    if (hasRoom && this.waitingLine.viewers.length === 0) {
      this.addToParty(newcomer);
    } else {
      this.waitingLine.viewers.push(newcomer);
      this.addNews(`${viewer.name} is number ${this.waitingLine.viewers.length} in line`);
      saveManager.saveGame();
    }
    return true;
  }

  // Put a viewer's hero on screen. "isQuiet" skips the message and the sound.
  addToParty(viewer, isQuiet = false) {
    const hero = new Hero(viewer, this.heroRecords[viewer.id], this.party.length, this.time);
    artworkLibrary.dressHero(hero);
    this.party.push(hero);
    hero.updateStrength(true);
    if (isQuiet) {
      return;
    }
    this.showBanner(`${viewer.name} joins the party`, this.getNameColor(viewer));
    soundPlayer.play('join');
    saveManager.saveGame();
  }

  // Fill empty places with whoever has waited the longest.
  letNextViewersIn() {
    while (this.waitingLine.viewers.length > 0 && this.getActiveHeroes().length < MAX_PARTY_SIZE) {
      this.addToParty(this.waitingLine.viewers.shift());
    }
  }

  // A hero leaves. Their level, gold and gear stay in their record for next time.
  removeFromParty(hero, wasDefeated) {
    hero.isDefeated = true;
    hero.timeSinceLeaving = 0;
    hero.fellInBattle = wasDefeated;
    if (wasDefeated) {
      const itemCount = Object.keys(hero.record.gear).length;
      let itemText = '';
      if (itemCount > 0) {
        itemText = ` and ${itemCount} ${itemCount === 1 ? 'item' : 'items'}`;
      }
      hero.record.timesDefeated++;
      // Make the road a little easier for those who are left.
      this.difficulty = Math.max(0.8, this.difficulty * 0.62);
      this.showBanner(`${hero.name} is down, and keeps ${hero.record.gold} gold${itemText}`, COLORS.orange);
      soundPlayer.play('defeat');
    } else {
      this.addNews(hero.name + ' heads home');
    }
    saveManager.saveGame();
  }

  /* ----- [R6] Game: stages, waves and treasure ----- */

  startTraveling() {
    this.phase = 'travel';
    this.phaseTimeLeft = 2.6;
    this.enemies = [];
  }

  // Choose the enemies for the next wave and send them in from the right.
  startFight() {
    this.phase = 'fight';
    this.fightTime = 0;
    const heroCount = this.getActiveHeroes().length;
    const averageLevel = this.getAverageViewerLevel();
    const isLastWave = this.waveNumber === WAVES_PER_STAGE - 1;
    const isBossWave = isLastWave && this.stageNumber === STAGES_PER_AREA;

    // Enemies get tougher with the heroes' level, the stage and the area.
    const stageBonus = (this.stageNumber - 1) * 0.42 * (1 + averageLevel * 0.035);
    const enemyLevel = Math.max(1, averageLevel * 0.92 + stageBonus + this.regionNumber * 0.5);

    // More heroes means more enemies.
    let enemyCount = limitNumber(Math.round(1 + heroCount * 0.62 + randomBetween(-0.4, 0.6)), 1, 7);
    const kinds = [];
    if (isBossWave) {
      kinds.push('boss');
      enemyCount = Math.max(1, enemyCount - 2);
    }
    for (let count = 0; count < enemyCount; count++) {
      const canBeBrute = !isBossWave && this.stageNumber > 3 && count === 0;
      if (canBeBrute && Math.random() < BRUTE_CHANCE) {
        kinds.push('brute');
      } else if (Math.random() < ARCHER_CHANCE) {
        kinds.push('archer');
      } else {
        kinds.push('guard');
      }
    }

    // Archers stand at the back.
    const closeFighters = kinds.filter((kind) => kind !== 'archer');
    const archers = kinds.filter((kind) => kind === 'archer');
    this.enemies = [...closeFighters, ...archers].map(
      (kind, index) => new Enemy(kind, enemyLevel, STRIP_WIDTH + 10 + index * 20),
    );
    this.enemies.forEach((enemy, index) => {
      enemy.homePosition = 318 + index * 24;
    });

    if (isLastWave) {
      this.treasure = {
        xPosition: STRIP_WIDTH + 150,
        homePosition: isBossWave ? 505 : 490,
        isBossTreasure: isBossWave,
        isOpen: false,
      };
      if (isBossWave) {
        this.showBanner(`Here comes ${settings.getBossName()}!`, '#ff9ab0');
      }
    }
  }

  // All enemies in this wave are beaten.
  finishWave() {
    this.phase = 'rest';
    this.phaseTimeLeft = 1.3;
    for (const hero of this.getActiveHeroes()) {
      hero.heal(0.08);
    }
    if (this.waveNumber === WAVES_PER_STAGE - 1) {
      this.openTreasure();
    }
    saveManager.saveGame();
  }

  // Share the treasure between the viewers.
  openTreasure() {
    const treasure = this.treasure;
    const averageLevel = this.getAverageViewerLevel();
    const stageBonus = 1 + this.stageNumber * 0.08;
    const bossBonus = treasure.isBossTreasure ? 3 : 1;
    const partyBonus = 1 + 0.35 * (this.getActiveHeroes().length - 1);
    const totalGold = Math.round((18 + 7 * averageLevel) * stageBonus * bossBonus * partyBonus);
    treasure.isOpen = true;
    this.phaseTimeLeft = 3.4; // a longer rest, to enjoy the moment

    const viewers = this.getActiveViewers();
    if (viewers.length > 0) {
      const goldEach = Math.max(1, Math.round(totalGold / viewers.length));
      for (const hero of viewers) {
        // Thieves always find a little extra.
        const gold = Math.round(goldEach * (hero.fightStyle === 'steal' ? THIEF_GOLD_BONUS : 1));
        hero.record.gold += gold;
        hero.showText('+' + gold, COLORS.gold);
        for (let count = 0; count < 5; count++) {
          this.flyingCoins.push({
            startX: treasure.xPosition + 20,
            startY: GROUND_Y - 14,
            target: hero,
            // Below 0 means "wait a moment", so the coins fly one after another.
            progress: -count * 0.07 - randomBetween(0, 0.2),
          });
        }
        const itemChance = treasure.isBossTreasure ? 1 : ITEM_CHANCE_FROM_TREASURE;
        if (Math.random() < itemChance) {
          hero.findItem(treasure.isBossTreasure ? 1 : 0);
        }
      }
      const robbed = treasure.isBossTreasure
        ? `${settings.getBossName()} is robbed!`
        : `${settings.getTreasureName()} robbed!`;
      this.showBanner(`${robbed} ${goldEach} gold each`, COLORS.gold);
    } else {
      this.showBanner(`${settings.getTreasureName()} robbed for the poor`, COLORS.gold);
      this.village.receiveGold(Math.round(totalGold * 0.3));
    }
    this.pet.carryTimeLeft = 4;
    this.addNews(`${settings.petName} grabs a sack of gold`);
    soundPlayer.play('coin');
  }

  finishStage() {
    this.treasure = null;
    this.waveNumber = 0;
    for (const hero of this.getActiveHeroes()) {
      hero.heal(0.3);
    }
    if (this.stageNumber >= STAGES_PER_AREA) {
      this.stageNumber = 1;
      this.regionNumber = (this.regionNumber + 1) % 3; // after 2 comes 0 again
      this.showBanner('Onward to ' + settings.getAreaName(this.regionNumber), COLORS.lightGreen);
    } else {
      this.stageNumber++;
    }
    // If no viewers are left, go back a little so newcomers have a fair start.
    if (this.getActiveViewers().length === 0 && this.stageNumber > 3) {
      this.stageNumber = Math.max(1, this.stageNumber - 3);
    }
    saveManager.saveGame();
  }

  // The streamer or a moderator typed !skip.
  skipToNextStage() {
    this.enemies = [];
    this.waveNumber = WAVES_PER_STAGE - 1;
    this.finishStage();
    this.startTraveling();
  }

  /* ----- [R7] Game: where everyone stands, and healing ----- */

  // Decide where each hero stands: swords in front, then thieves, then bows.
  arrangeParty() {
    const getRow = (hero) => {
      if (hero.isStreamer) {
        // A streamer with a bow stands at the very back, or else at the very front.
        return hero.fightStyle === 'bow' ? 3 : -1;
      }
      return { sword: 0, steal: 1, bow: 2 }[hero.fightStyle];
    };
    const heroes = this.getActiveHeroes();
    heroes.sort(
      (first, second) => getRow(first) - getRow(second) || first.randomOffset - second.randomOffset,
    );
    const gap = Math.min(25, 155 / Math.max(1, heroes.length - 1));
    heroes.forEach((hero, index) => {
      hero.homePosition = 282 - index * gap;
    });
  }

  // Gently push fighters apart, so they don't stand on top of each other.
  keepApart(fighters, seconds, smallestGap) {
    const sorted = fighters
      .filter((fighter) => !fighter.isDefeated)
      .sort(
        (first, second) => first.xPosition - second.xPosition || first.randomOffset - second.randomOffset,
      );
    for (let round = 0; round < 2; round++) {
      for (let index = 1; index < sorted.length; index++) {
        const left = sorted[index - 1];
        const right = sorted[index];
        const overlap = smallestGap - (right.xPosition - left.xPosition);
        if (overlap > 0) {
          const push = Math.min(overlap / 2, 45 * seconds);
          left.xPosition -= push;
          right.xPosition += push;
        }
      }
    }
  }

  // The streamer or a moderator typed !heal.
  healParty() {
    if (this.time < this.nextHealTime) {
      this.addNews(`Heal is ready in ${Math.ceil(this.nextHealTime - this.time)}s`);
      return;
    }
    this.nextHealTime = this.time + HEAL_WAIT_SECONDS;
    for (const hero of this.getActiveHeroes()) {
      hero.heal(HEAL_SHARE);
      hero.showText('+' + Math.round(hero.maxHealth * HEAL_SHARE), COLORS.green);
      for (let count = 0; count < 8; count++) {
        this.sparks.push({
          xPosition: hero.xPosition + randomBetween(-7, 7),
          yPosition: GROUND_Y - randomBetween(2, 20),
          xSpeed: 0,
          ySpeed: randomBetween(-26, -10),
          color: COLORS.green,
          age: 0,
          lifetime: 0.9,
        });
      }
    }
    streamerHero.castTimeLeft = 0.7;
    this.showBanner(`${settings.playerName} heals the party`, COLORS.green);
    soundPlayer.play('heal');
  }

  /* ----- [R8] Game: messages ----- */

  // Show a big message at the top. Messages wait for their turn.
  showBanner(text, color = COLORS.white) {
    this.waitingBanners.push({ text: text, color: color });
    if (this.waitingBanners.length > 4) {
      this.waitingBanners.shift();
    }
  }

  // Show a small message in the right panel.
  addNews(text) {
    this.news.unshift({ text: text, time: this.time });
    this.news = this.news.slice(0, 4);
  }

  // Subscribers get purple messages.
  getNameColor(viewer) {
    return viewer.isSubscriber ? COLORS.purple : COLORS.lightGreen;
  }

  /* ----- [R9] Game: starting again from a save ----- */

  // Empty the game and load this channel's save again.
  startFromSave() {
    this.waitingLine.viewers = [];
    this.party = [streamerHero];
    this.enemies = [];
    this.treasure = null;
    this.difficulty = 1;
    this.waveNumber = 0;
    streamerHero.kneelTimeLeft = 0;
    saveManager.loadGame();
    streamerHero.updateStrength(true);
    this.bringBackParty();
    this.startTraveling();
  }

  // Bring back the same heroes, in the same state, after a restart.
  bringBackParty() {
    const returning = this.returningParty;
    this.returningParty = null;
    if (!returning) {
      return;
    }
    this.waitingLine.viewers = returning.waitingLine.filter((viewer) => this.heroRecords[viewer.id]);
    this.difficulty = returning.difficulty;

    for (const viewer of returning.party.slice(0, MAX_PARTY_SIZE - 1)) {
      if (this.heroRecords[viewer.id]) {
        this.addToParty(viewer, true);
      }
    }
    for (const hero of this.party) {
      hero.updateStrength(true);
    }
    for (const viewer of returning.party) {
      const hero = this.party.find((member) => member.id === viewer.id);
      if (hero) {
        const healthShare = limitNumber(viewer.healthShare || 1, 0.05, 1);
        hero.health = Math.max(1, hero.maxHealth * healthShare);
        hero.joinTime = this.time - (viewer.secondsInParty || 0);
      }
    }
    if (this.party.length > 1) {
      this.showBanner('The party is back on the road', COLORS.lightGreen);
    }
  }
}
