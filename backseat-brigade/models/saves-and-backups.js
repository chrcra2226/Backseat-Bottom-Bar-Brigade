/* =====================================================================
   SAVES AND BACKUPS                               models/saves-and-backups.js

   WHAT THIS FILE IS FOR
   Keeping everyone's progress safe.

   IN THIS FILE  (press Ctrl+F and search for a code, such as [B2])
     [B1]  SaveManager: names used in the browser's memory
     [B2]  SaveManager: saving and loading the game
     [B3]  SaveManager: safety copies
     [B4]  BackupManager: making and reading backups
     [B5]  DataCleaner: making sure data is safe to use
     [B6]  OldVersionReader: data from versions 1.0 to 1.5

   IMPORTANT
   If you rename something that is saved here, old saves will no longer
   work. Adding something new is fine.

   RELATED FILES
     controllers/setup-page-buttons.js   the backup buttons
   ===================================================================== */

const MILLISECONDS_PER_HOUR = 60 * 60 * 1000;

/* ----- [B1] SaveManager: names used in the browser's memory ----- */

// Every channel has its own save, so one computer can hold several.
class SaveManager {
  getSaveName() {
    return 'backseat.save.' + settings.channel.toLowerCase();
  }

  getRewardName() {
    const resetPart = settings.rewardResetTime ? '.' + settings.rewardResetTime : '';
    return 'backseat.reward.' + settings.channel.toLowerCase() + resetPart;
  }

  getCopiesName() {
    return 'backseat.copies.' + settings.channel.toLowerCase();
  }

  readRememberedSettings() {
    return (
      browserStorage.read('backseat.settings') ||
      oldVersionReader.convertSettings(browserStorage.read('road.cfg'))
    );
  }

  readRememberedReward() {
    const oldName = this.getRewardName().replace('backseat.', 'road.');
    return browserStorage.read(this.getRewardName()) || browserStorage.read(oldName) || '';
  }

  /* ----- [B2] SaveManager: saving and loading the game ----- */

  saveGame() {
    // Test viewers from the setup page are not saved.
    const heroRecords = {};
    for (const id in game.heroRecords) {
      if (!game.heroRecords[id].isTestViewer) {
        heroRecords[id] = game.heroRecords[id];
      }
    }
    const describeViewer = (viewer) => ({
      id: viewer.id,
      name: viewer.name,
      isSubscriber: Boolean(viewer.isSubscriber),
      color: viewer.color || '',
      fightStyle: viewer.fightStyle,
    });
    const party = game
      .getActiveViewers()
      .filter((hero) => !hero.isTestViewer)
      .map((hero) => ({
        ...describeViewer(hero),
        healthShare: Number((hero.health / hero.maxHealth).toFixed(3)),
        secondsInParty: Math.round(game.time - hero.joinTime),
      }));
    const waitingLine = game.waitingLine.viewers.filter((viewer) => !viewer.isTestViewer).map(describeViewer);

    browserStorage.write(this.getSaveName(), {
      version: 3,
      savedAt: Date.now(),
      heroRecords: heroRecords,
      village: game.village,
      regionNumber: game.regionNumber,
      stageNumber: game.stageNumber,
      streamerHero: { level: streamerHero.level, experience: streamerHero.experience },
      difficulty: game.difficulty,
      party: party,
      waitingLine: waitingLine,
      turnedAway: game.waitingLine.turnedAway,
    });
  }

  // Read this channel's save. If there isn't one yet, look for one from an older version.
  readSave() {
    if (browserStorage.has(this.getSaveName())) {
      return browserStorage.read(this.getSaveName());
    }
    return oldVersionReader.convertSave(browserStorage.read('road.save.' + settings.channel.toLowerCase()));
  }

  loadGame() {
    const save = this.readSave() || {};
    const savedStreamer = save.streamerHero || { level: 1, experience: 0 };
    game.waitingLine.turnedAway = save.turnedAway || [];
    game.heroRecords = save.heroRecords || {};
    game.village = new Village(save.village);
    game.regionNumber = save.regionNumber || 0;
    game.stageNumber = save.stageNumber || 1;
    streamerHero.level = savedStreamer.level;
    streamerHero.experience = savedStreamer.experience;

    const wasClosedFor = Date.now() - (save.savedAt || 0);
    const isRecent = wasClosedFor < KEEP_PARTY_HOURS * MILLISECONDS_PER_HOUR;
    game.returningParty = null;
    if (isRecent) {
      game.returningParty = {
        party: save.party || [],
        waitingLine: save.waitingLine || [],
        difficulty: save.difficulty || 1,
      };
    }
  }

  /* ----- [B3] SaveManager: safety copies -----
     Inside OBS, the game keeps one copy a day for the last 5 days it ran,
     plus the 2 newest copies made just before something was restored. */

  readSafetyCopies() {
    const copies = browserStorage.read(this.getCopiesName());
    if (Array.isArray(copies)) {
      return copies.filter((copy) => copy && copy.save);
    }
    // Look for copies made by an older version.
    const oldCopies = browserStorage.read('road.copies.' + settings.channel.toLowerCase());
    if (!Array.isArray(oldCopies)) {
      return [];
    }
    return oldCopies
      .filter(isPlainObject)
      .map((copy) => ({ time: copy.t, reason: copy.why, save: oldVersionReader.convertSave(copy.s) }))
      .filter((copy) => copy.save);
  }

  // "reason" is empty for the daily copy.
  makeSafetyCopy(reason = '') {
    const save = this.readSave();
    if (!save || !save.heroRecords || Object.keys(save.heroRecords).length === 0) {
      return; // nothing worth copying yet
    }
    let copies = this.readSafetyCopies();

    if (!reason) {
      const today = new Date().toDateString();
      const isFromToday = (copy) => !copy.reason && new Date(copy.time).toDateString() === today;
      const todaysCopy = copies.find(isFromToday);
      if (todaysCopy && Date.now() - todaysCopy.time < MILLISECONDS_PER_HOUR) {
        return; // less than an hour old, so it is still fine
      }
      copies = copies.filter((copy) => copy !== todaysCopy); // replace it with a newer one
    }
    copies.unshift({ time: Date.now(), reason: reason, save: save });

    const dailyCopies = copies.filter((copy) => !copy.reason).slice(0, 5);
    const otherCopies = copies.filter((copy) => copy.reason).slice(0, 2);
    let copiesToKeep = copies.filter((copy) => dailyCopies.includes(copy) || otherCopies.includes(copy));
    // If there is no room, drop the oldest copy and try again.
    while (copiesToKeep.length > 0 && !browserStorage.write(this.getCopiesName(), copiesToKeep)) {
      copiesToKeep = copiesToKeep.slice(0, -1);
    }
  }

  // If the save is gone or damaged, use the newest safety copy instead.
  rescueDamagedSave() {
    const save = this.readSave();
    if (save && save.heroRecords) {
      return; // everything is fine
    }
    const newestCopy = this.readSafetyCopies()[0];
    const copiedSave = newestCopy ? dataCleaner.cleanSave(newestCopy.save) : null;
    if (copiedSave) {
      browserStorage.write(this.getSaveName(), copiedSave);
      game.startMessage = 'Recovered progress from ' + describeTime(newestCopy.time);
    }
  }

  // Go back to an earlier copy. The current progress is copied first, just in case.
  goBackToCopy(copy) {
    const save = dataCleaner.cleanSave(copy.save);
    if (!save) {
      return false;
    }
    this.saveGame();
    this.makeSafetyCopy('Before going back');
    browserStorage.write(this.getSaveName(), save);
    game.startFromSave();
    return true;
  }
}

/* ----- [B4] BackupManager: making and reading backups ----- */

// A backup is text with the date, the channel and everyone's progress.
class BackupManager {
  // Turn text into a short code. If even one letter changes, so does the code.
  // This is how the game notices a damaged backup.
  createCheckCode(text) {
    let code = 2166136261;
    for (let index = 0; index < text.length; index++) {
      code = code ^ text.charCodeAt(index); // mix in this letter
      code = Math.imul(code, 16777619); // and stir
    }
    return (code >>> 0).toString(36);
  }

  createBackupText(includeSettings) {
    saveManager.saveGame();
    const contents = {
      gameVersion: GAME_VERSION,
      channel: settings.channel,
      madeAt: Date.now(),
      save: saveManager.readSave(),
    };
    if (includeSettings) {
      contents.settings = { ...settings, isStreamFile: false };
      delete contents.settings.pendingRestore;
    }
    const contentsText = JSON.stringify(contents);
    return JSON.stringify({
      application: 'backseat-brigade',
      version: 2,
      checkCode: this.createCheckCode(contentsText),
      contents: contentsText,
    });
  }

  // Read a backup and check it. If something is wrong, stop with a clear message.
  readBackupText(text) {
    let backup;
    try {
      backup = JSON.parse(
        String(text)
          .trim()
          .replace(/^\uFEFF/, ''),
      );
    } catch (error) {
      throw new Error(
        "This isn't a complete Backseat Brigade backup. If you pasted it, check that you copied all of it.",
      );
    }

    // Backups made before version 1.6 used shorter names.
    const isOldBackup = isPlainObject(backup) && ['rangers-road', 'backseat-brigade'].includes(backup.app);
    if (isOldBackup) {
      backup = {
        application: 'backseat-brigade',
        version: backup.v,
        checkCode: backup.sum,
        contents: backup.body,
      };
    }
    const isOurs = isPlainObject(backup) && backup.application === 'backseat-brigade';
    if (!isOurs || typeof backup.contents !== 'string') {
      throw new Error("This file isn't a Backseat Brigade backup.");
    }
    if (backup.version > 2) {
      throw new Error(
        'This backup was made by a newer version of the game. Download the newest setup page first.',
      );
    }
    if (this.createCheckCode(backup.contents) !== backup.checkCode) {
      throw new Error('This backup is damaged or was changed, so it was not loaded.');
    }

    const contents = JSON.parse(backup.contents);
    const save = dataCleaner.cleanSave(
      isOldBackup ? oldVersionReader.convertSave(contents.save) : contents.save,
    );
    if (!save) {
      throw new Error('This backup has no saved progress in it.');
    }
    let backupSettings = null;
    if (isPlainObject(contents.settings)) {
      backupSettings = isOldBackup ? oldVersionReader.convertSettings(contents.settings) : contents.settings;
    }
    return {
      id: backup.checkCode,
      channel: dataCleaner.cleanText(contents.channel, '', 40),
      madeAt: dataCleaner.cleanNumber(isOldBackup ? contents.made : contents.madeAt, 0, 8000000000000000),
      save: save,
      settings: backupSettings,
    };
  }

  // The setup page writes a backup into the OBS file. OBS then loads it here, but
  // only once. Otherwise, every restart would undo the newest progress.
  applyPendingRestore() {
    const restore = settings.pendingRestore;
    if (!restore || !restore.save) {
      return;
    }
    const channel = settings.channel.toLowerCase();
    const memoryName = 'backseat.restored.' + channel;
    const wasAlreadyDone =
      browserStorage.read(memoryName) === restore.id ||
      browserStorage.read('road.restored.' + channel) === restore.id;
    const save = dataCleaner.cleanSave(restore.save);
    if (wasAlreadyDone || !save) {
      return;
    }
    saveManager.makeSafetyCopy('Before restoring a backup');
    if (browserStorage.write(saveManager.getSaveName(), save)) {
      browserStorage.write(memoryName, restore.id);
      game.startMessage = 'Backup restored: ' + describeHeroCount(save);
    }
  }
}

/* ----- [B5] DataCleaner: making sure data is safe to use ----- */

class DataCleaner {
  // Give back the number if it's real, and otherwise the normal value.
  cleanNumber(value, normalValue = 0, largest = 1000000000000) {
    const isRealNumber = value !== null && Number.isFinite(Number(value));
    return isRealNumber ? limitNumber(Number(value), 0, largest) : normalValue;
  }

  cleanWholeNumber(value, smallest, largest) {
    return Math.max(smallest, Math.floor(this.cleanNumber(value, smallest, largest)));
  }

  cleanText(value, normalValue, maxLength) {
    return String(value || normalValue).slice(0, maxLength);
  }

  cleanFightStyle(value, normalValue) {
    return ['sword', 'bow', 'steal'].includes(value) ? value : normalValue;
  }

  cleanHeroRecord(record) {
    const gear = {};
    const savedGear = isPlainObject(record.gear) ? record.gear : {};
    for (const kind of ['weapon', 'armor', 'charm']) {
      const item = savedGear[kind];
      if (isPlainObject(item) && typeof item.name === 'string') {
        gear[kind] = {
          name: item.name.slice(0, 40),
          rarity: this.cleanWholeNumber(item.rarity, 0, RARITIES.length - 1),
          power: this.cleanNumber(item.power, 1, 1000000),
          fightStyle: this.cleanFightStyle(item.fightStyle, null),
        };
      }
    }
    return {
      name: this.cleanText(record.name, 'Hero', 30),
      level: this.cleanWholeNumber(record.level, 1, 9999),
      experience: this.cleanNumber(record.experience),
      gold: Math.floor(this.cleanNumber(record.gold)),
      fightStyle: this.cleanFightStyle(record.fightStyle, null),
      gear: gear,
      goldGiven: this.cleanNumber(record.goldGiven),
      timesDefeated: this.cleanNumber(record.timesDefeated),
    };
  }

  cleanViewerList(viewers, heroRecords, maxLength) {
    if (!Array.isArray(viewers)) {
      return [];
    }
    return viewers
      .filter((viewer) => isPlainObject(viewer) && Object.hasOwn(heroRecords, viewer.id))
      .slice(0, maxLength)
      .map((viewer) => ({
        id: String(viewer.id),
        name: this.cleanText(viewer.name, 'Hero', 30),
        isSubscriber: Boolean(viewer.isSubscriber),
        color: isColor(viewer.color) ? viewer.color : '',
        fightStyle: this.cleanFightStyle(viewer.fightStyle, 'sword'),
        healthShare: this.cleanNumber(viewer.healthShare, 0.05, 1),
        secondsInParty: this.cleanNumber(viewer.secondsInParty),
      }));
  }

  // Build a new save using only facts we know, so a damaged or edited
  // file can't break the game. Gives back null if there is nothing useful.
  cleanSave(save) {
    if (!isPlainObject(save) || !isPlainObject(save.heroRecords)) {
      return null;
    }
    const heroRecords = {};
    for (const id of Object.keys(save.heroRecords)) {
      // "__proto__" is a special word in JavaScript that could cause trouble.
      if (id !== '__proto__' && isPlainObject(save.heroRecords[id])) {
        heroRecords[id] = this.cleanHeroRecord(save.heroRecords[id]);
      }
    }
    const village = isPlainObject(save.village) ? save.village : {};
    const streamer = isPlainObject(save.streamerHero) ? save.streamerHero : {};
    return {
      version: 3,
      savedAt: this.cleanNumber(save.savedAt, 0, Date.now()),
      heroRecords: heroRecords,
      village: {
        level: this.cleanWholeNumber(village.level, 0, 9999),
        gold: this.cleanNumber(village.gold),
        totalGold: this.cleanNumber(village.totalGold),
      },
      regionNumber: this.cleanWholeNumber(save.regionNumber, 0, 2),
      stageNumber: this.cleanWholeNumber(save.stageNumber, 1, STAGES_PER_AREA),
      streamerHero: {
        level: this.cleanWholeNumber(streamer.level, 1, 9999),
        experience: this.cleanNumber(streamer.experience),
      },
      difficulty: Math.max(0.3, this.cleanNumber(save.difficulty, 1, 20)),
      party: this.cleanViewerList(save.party, heroRecords, MAX_PARTY_SIZE - 1),
      waitingLine: this.cleanViewerList(save.waitingLine, heroRecords, 500),
      turnedAway: [],
    };
  }
}

/* ----- [B6] OldVersionReader: data from versions 1.0 to 1.5 ----- */

// Those versions saved everything under very short names, such as "lv" for
// level. This class copies old data into the full names used now, so nobody
// loses their progress.
class OldVersionReader {
  convertHeroRecord(oldData) {
    const gear = {};
    for (const kind of ['weapon', 'armor', 'charm']) {
      const item = oldData.gear && oldData.gear[kind];
      if (item) {
        gear[kind] = { name: item.n, rarity: item.r, power: item.p, fightStyle: item.c };
      }
    }
    return {
      name: oldData.name,
      level: oldData.lv,
      experience: oldData.xp,
      gold: oldData.gold,
      fightStyle: oldData.cls,
      gear: gear,
      goldGiven: oldData.given,
      timesDefeated: oldData.falls,
    };
  }

  convertViewer(oldData) {
    return {
      id: oldData.id,
      name: oldData.name,
      isSubscriber: oldData.sub,
      color: oldData.color,
      fightStyle: oldData.cls,
      healthShare: oldData.hp,
      secondsInParty: oldData.age,
    };
  }

  convertSave(oldData) {
    if (!isPlainObject(oldData) || !isPlainObject(oldData.recs)) {
      return null;
    }
    const heroRecords = {};
    for (const id of Object.keys(oldData.recs)) {
      if (isPlainObject(oldData.recs[id])) {
        heroRecords[id] = this.convertHeroRecord(oldData.recs[id]);
      }
    }
    const village = oldData.village || {};
    const streamer = oldData.rg || {};
    const makeList = (value) => (Array.isArray(value) ? value.filter(isPlainObject) : []);
    return {
      version: 3,
      savedAt: oldData.at || 0,
      heroRecords: heroRecords,
      village: { level: village.lv || 0, gold: village.gold || 0, totalGold: village.total || 0 },
      regionNumber: oldData.region || 0,
      stageNumber: oldData.stage || 1,
      streamerHero: { level: streamer.lv || 1, experience: streamer.xp || 0 },
      difficulty: oldData.heat || 1,
      party: makeList(oldData.party).map((oldData) => this.convertViewer(oldData)),
      waitingLine: makeList(oldData.queue).map((oldData) => this.convertViewer(oldData)),
      turnedAway: makeList(oldData.turned).map((viewer) => ({ name: viewer.name, time: viewer.t })),
    };
  }

  convertPicture(oldData) {
    return {
      imageData: oldData.src,
      frameCount: oldData.n,
      isAnimated: oldData.auto,
      size: oldData.size,
      turnAround: oldData.flip,
      removeBackground: oldData.cut,
      pixelate: oldData.pix,
      movement: oldData.move,
      weapon: oldData.wep,
      fightsFromDistance: oldData.far,
      projectileType: oldData.shot,
      keepStill: oldData.still,
      visiblePart: oldData.low,
    };
  }

  convertLook(oldData) {
    // The left side is the new name, and the right side is the old one.
    const oldNames = {
      main: 'main',
      pet: 'pet',
      sword: 'sword',
      bow: 'bow',
      steal: 'steal',
      guard: 'guard',
      archer: 'archer',
      brute: 'brute',
      boss: 'baron',
      treasure: 'cart',
      area1: 'bg0',
      area2: 'bg1',
      area3: 'bg2',
      borderColor: 'c1',
      headingColor: 'c2',
    };
    const look = { ownPictures: {}, customNames: {} };
    for (const newName in oldNames) {
      const oldName = oldNames[newName];
      if (oldData[oldName] !== undefined) {
        look[newName] = oldData[oldName];
      }
      if (oldData.cust && isPlainObject(oldData.cust[oldName])) {
        look.ownPictures[newName] = this.convertPicture(oldData.cust[oldName]);
      }
    }
    const words = oldData.words || {};
    look.customNames = {
      area1: words.a0,
      area2: words.a1,
      area3: words.a2,
      boss: words.boss,
      village: words.village,
    };
    return look;
  }

  convertSettings(oldData) {
    if (!isPlainObject(oldData)) {
      return {};
    }
    const converted = {
      channel: oldData.channel,
      joinMethod: oldData.join,
      pointCost: oldData.cost,
      lineLimit: oldData.line,
      rewardId: oldData.reward,
      rewardResetTime: oldData.rk,
      background: oldData.scene,
      playerName: oldData.name,
      petName: oldData.fox,
      soundVolume: oldData.vol,
    };
    if (isPlainObject(oldData.look)) {
      converted.look = this.convertLook(oldData.look);
    }
    if (isPlainObject(oldData.restore)) {
      converted.pendingRestore = {
        id: oldData.restore.id,
        channel: oldData.restore.channel,
        madeAt: oldData.restore.made,
        save: this.convertSave(oldData.restore.save),
        settings: oldData.restore.settings ? this.convertSettings(oldData.restore.settings) : null,
      };
    }
    // Leave out anything the old version had not saved, so the normal settings are used.
    for (const name in converted) {
      if (converted[name] === undefined) {
        delete converted[name];
      }
    }
    return converted;
  }
}
