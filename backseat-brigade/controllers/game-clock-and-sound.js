/* =====================================================================
   GAME CLOCK AND SOUND                            controllers/game-clock-and-sound.js

   WHAT THIS FILE IS FOR
   Starting the program, moving the game forward in time, and playing sounds.

   IN THIS FILE  (press Ctrl+F and search for a code, such as [C2])
     [C1]  SoundPlayer: plays sounds
     [C2]  The list of sounds
     [C3]  GameController: one frame at a time
     [C4]  GameController: traveling, fighting and resting
     [C5]  GameController: things that fly, the pet and messages
     [C6]  GameController: test viewers
     [C7]  GameController: starting
     [C8]  Making every object

   HOW THE GAME RUNS
   About 60 times a second the browser calls "runOneFrame" in [C3]. It moves
   everything forward a tiny bit, and then draws the new picture.
   All the other files only explain how to do things. The program really
   begins at [C8], at the end of this file.

   RELATED FILES
     models/game-rules.js       what the party can do
     views/game-world.js        draws the result
   ===================================================================== */

/* ----- [C1] SoundPlayer: plays sounds -----
   There are no sound files. The browser plays simple tones, like an old game
   console. A tone's pitch is a number: a higher number sounds higher. */

class SoundPlayer {
  constructor() {
    this.audioSystem = null;
    this.volumeControl = null;
    this.lastPlayedTimes = {}; // when each sound was last heard
  }

  // when each sound was last heard

  // Browsers only allow sound after the first click, so this is called then.
  turnOn() {
    if (!this.audioSystem) {
      try {
        this.audioSystem = new AudioContext();
        this.volumeControl = this.audioSystem.createGain();
        this.volumeControl.connect(this.audioSystem.destination);
        this.updateVolume();
      } catch (error) {
        return; // this browser has no sound
      }
    }
    if (this.audioSystem.state === 'suspended') {
      this.audioSystem.resume();
    }
  }

  updateVolume() {
    if (this.volumeControl) {
      this.volumeControl.gain.value = settings.soundVolume * 0.3;
    }
  }

  // Play one tone.
  //   pitch:       how high it sounds
  //   delay:       how many seconds to wait first
  //   length:      how many seconds it lasts
  //   waveShape:   'square' sounds buzzy and 'triangle' sounds soft
  //   loudness:    from 0 to 1
  //   endPitch:    slide to this pitch, if given
  playTone(pitch, delay, length, waveShape = 'square', loudness = 0.2, endPitch = null) {
    const tone = this.audioSystem.createOscillator();
    const fade = this.audioSystem.createGain();
    const startTime = this.audioSystem.currentTime + delay;
    const endTime = startTime + length;
    tone.type = waveShape;
    tone.frequency.setValueAtTime(pitch, startTime);
    if (endPitch) {
      tone.frequency.exponentialRampToValueAtTime(endPitch, endTime);
    }
    // Start at full loudness and fade away.
    fade.gain.setValueAtTime(loudness, startTime);
    fade.gain.exponentialRampToValueAtTime(0.001, endTime);
    tone.connect(fade);
    fade.connect(this.volumeControl);
    tone.start(startTime);
    tone.stop(endTime + 0.02);
  }

  // Play several tones one after another, as a tiny tune.
  playTune(pitches, timeBetween, length, waveShape, loudness) {
    pitches.forEach((pitch, index) => {
      this.playTone(pitch, index * timeBetween, length, waveShape, loudness);
    });
  }

  play(name) {
    const isOn = settings.soundVolume > 0 && this.audioSystem && this.audioSystem.state === 'running';
    if (!isOn) {
      return;
    }
    // Don't play the same sound twice within a split second.
    const lastTime = this.lastPlayedTimes[name];
    if (lastTime !== undefined && game.time - lastTime < 0.12) {
      return;
    }
    this.lastPlayedTimes[name] = game.time;
    SOUNDS[name]();
  }
}

/* ----- [C2] The list of sounds ----- */

const SOUNDS = {
  join: () => soundPlayer.playTune([392, 523, 659], 0.08, 0.18),
  swordHit: () => soundPlayer.playTone(1400, 0, 0.06, 'square', 0.05, 500),
  arrowHit: () => soundPlayer.playTone(240, 0, 0.07, 'square', 0.06, 90),
  coin: () => {
    soundPlayer.playTone(988, 0, 0.08);
    soundPlayer.playTone(1319, 0.07, 0.22);
  },
  item: () => soundPlayer.playTune([659, 784, 988], 0.06, 0.14, 'square', 0.12),
  level: () => soundPlayer.playTune([523, 659, 784, 1047], 0.07, 0.18, 'square', 0.14),
  defeat: () => soundPlayer.playTune([330, 262, 196], 0.12, 0.22, 'square', 0.14),
  heal: () => soundPlayer.playTune([523, 698, 880], 0.1, 0.3, 'triangle', 0.3),
};

/* ----- [C3] GameController: one frame at a time ----- */

class GameController {
  constructor() {
    this.lastFrameTime = 0;
    this.testViewerCount = 0;
    this.plannedTestViewers = []; // test viewers who will arrive in a moment
  }

  // The browser calls this about 60 times a second.
  runOneFrame(milliseconds) {
    // How long ago was the last frame? Never use more than 0.05 seconds, so
    // nothing jumps after the computer was busy for a moment.
    const seconds = Math.min(0.05, (milliseconds - this.lastFrameTime) / 1000 || 0.016);
    this.lastFrameTime = milliseconds;
    this.updateGame(seconds);
    gameWorldView.drawWorld();
    panelView.drawScreen(gameWorldView.canvas);
    if (!settings.isStreamFile) {
      lookCardsView.drawCardPreviews(milliseconds);
    }
    requestAnimationFrame((milliseconds) => this.runOneFrame(milliseconds)); // please call this function again
  }

  updateGame(seconds) {
    game.time += seconds;
    this.addPlannedTestViewers();

    if (game.time >= game.nextSaveTime) {
      game.nextSaveTime = game.time + SECONDS_BETWEEN_SAVES;
      saveManager.saveGame();
    }
    if (game.isPaused) {
      return;
    }

    game.arrangeParty();
    const heroes = game.getActiveHeroes();
    game.scrollSpeed = 0;
    streamerHero.recover(seconds);
    this.updateDifficulty(heroes, seconds);

    if (game.phase === 'travel') {
      this.updateTraveling(heroes, seconds);
    } else if (game.phase === 'fight') {
      this.updateFight(heroes, seconds);
    } else if (game.phase === 'rest') {
      this.updateResting(heroes, seconds);
    }

    // Nobody can walk in during a fight.
    if (game.phase !== 'fight') {
      game.letNextViewersIn();
      if (game.phase === 'travel') {
        game.treasure = null;
      }
    }

    game.scrollDistance += game.scrollSpeed * seconds;
    this.removeDefeatedFighters(seconds);
    this.updateFlyingThings(seconds);
    this.updatePet(seconds);
    this.updateBanner();
  }

  // The road slowly gets harder, and faster when people are waiting in line.
  // It gets easier again each time a hero falls (see removeFromParty).
  updateDifficulty(heroes, seconds) {
    const viewerCount = heroes.length - 1;
    if (viewerCount === 0) {
      game.difficulty = 1;
      return;
    }
    const waitingBonus = game.waitingLine.viewers.length > 0 ? 1.7 : 1;
    const increase = seconds * (0.0006 + 0.0005 * viewerCount) * waitingBonus;
    game.difficulty = Math.min(9, game.difficulty * (1 + increase));
  }

  /* ----- [C4] GameController: traveling, fighting and resting ----- */

  updateTraveling(heroes, seconds) {
    game.phaseTimeLeft -= seconds;
    game.scrollSpeed = 62;
    for (const hero of heroes) {
      hero.walkHome(seconds);
      hero.walkDirection = 1; // always look like walking to the right
      hero.timeUntilAttack = Math.max(0, hero.timeUntilAttack - seconds);
      hero.attackTimeLeft = Math.max(0, hero.attackTimeLeft - seconds);
      hero.hurtTimeLeft = 0;
      hero.startedAttack = null;
      if (!hero.kneelTimeLeft) {
        hero.heal(0.012 * seconds);
      }
    }
    if (game.phaseTimeLeft <= 0) {
      game.startFight();
    }
  }

  updateFight(heroes, seconds) {
    game.fightTime += seconds;
    if (game.treasure) {
      // The treasure rolls in from the right until it reaches its place.
      const distance = game.treasure.homePosition - game.treasure.xPosition;
      game.treasure.xPosition += Math.max(-90 * seconds, Math.min(0, distance));
    }

    // At first, the heroes wait for the enemies to walk in.
    const enemiesAreArriving = game.enemies.every(
      (enemy) => enemy.isDefeated || enemy.xPosition > enemy.homePosition + 8,
    );
    for (const hero of heroes) {
      if (hero.kneelTimeLeft) {
        hero.walkDirection = 0;
      } else if (enemiesAreArriving && game.fightTime < 2.2) {
        hero.walkHome(seconds);
        hero.timeUntilAttack = Math.max(0.1, hero.timeUntilAttack - seconds);
      } else {
        hero.decideWhatToDo(game.enemies, seconds);
      }
    }
    for (const enemy of game.enemies) {
      if (!enemy.isDefeated) {
        enemy.decideWhatToDo(game.party, seconds);
      }
    }
    game.keepApart(game.party, seconds, 16);
    game.keepApart(game.enemies, seconds, 16);

    if (game.enemies.every((enemy) => enemy.isDefeated)) {
      game.finishWave();
    }
    // A fight should never go on forever, so after 75 seconds the enemies are nearly beaten.
    if (game.fightTime > 75) {
      for (const enemy of game.enemies) {
        enemy.health = Math.min(enemy.health, enemy.maxHealth * 0.05);
      }
    }
  }

  updateResting(heroes, seconds) {
    game.phaseTimeLeft -= seconds;
    for (const hero of heroes) {
      hero.walkHome(seconds);
      hero.attackTimeLeft = Math.max(0, hero.attackTimeLeft - seconds);
      hero.hurtTimeLeft = 0;
      hero.startedAttack = null;
    }
    if (game.phaseTimeLeft <= 0) {
      if (game.waveNumber === WAVES_PER_STAGE - 1) {
        game.finishStage();
      } else {
        game.waveNumber++;
      }
      game.startTraveling();
    }
  }

  removeDefeatedFighters(seconds) {
    for (const fighter of [...game.party, ...game.enemies]) {
      if (fighter.isDefeated) {
        fighter.timeSinceLeaving += seconds;
        fighter.xPosition -= game.scrollSpeed * seconds; // left behind on the road
      }
    }
    game.party = game.party.filter(
      (hero) => !hero.isDefeated || hero.timeSinceLeaving < DEFEATED_HERO_SECONDS,
    );
    game.enemies = game.enemies.filter(
      (enemy) => !enemy.isDefeated || enemy.timeSinceLeaving < DEFEATED_ENEMY_SECONDS,
    );
  }

  /* ----- [C5] GameController: things that fly, the pet and messages ----- */

  // Move arrows, numbers, sparks and coins, and remove the ones that are finished.
  updateFlyingThings(seconds) {
    for (const projectile of game.projectiles) {
      const distance = Math.abs(projectile.target.xPosition - projectile.startX);
      const flightTime = Math.max(0.12, distance / 330);
      projectile.progress += seconds / flightTime;
      if (projectile.progress >= 1) {
        projectile.hasArrived = true;
        projectile.shooter.hitTarget(projectile.target);
      }
    }
    game.projectiles = game.projectiles.filter((projectile) => !projectile.hasArrived);

    for (const floatingText of game.floatingTexts) {
      floatingText.age += seconds;
      if (!floatingText.owner.isDefeated) {
        floatingText.xPosition = floatingText.owner.xPosition;
      }
    }
    game.floatingTexts = game.floatingTexts.filter((floatingText) => floatingText.age < 1.1);

    for (const spark of game.sparks) {
      spark.age += seconds;
      spark.xPosition += spark.xSpeed * seconds;
      spark.yPosition += spark.ySpeed * seconds;
      spark.ySpeed += 110 * seconds; // gravity pulls sparks down
    }
    game.sparks = game.sparks.filter((spark) => spark.age < spark.lifetime);

    for (const coin of game.flyingCoins) {
      coin.progress += seconds / 0.7;
    }
    game.flyingCoins = game.flyingCoins.filter((coin) => coin.progress < 1);
  }

  // The pet follows the hero at the back, or runs to the treasure to grab a sack.
  updatePet(seconds) {
    const pet = game.pet;
    pet.carryTimeLeft = Math.max(0, pet.carryTimeLeft - seconds);

    const followable = game.getActiveHeroes().filter((hero) => hero.isStreamer || hero.xPosition > 95);
    game.lastHeroX = Math.min(...followable.map((hero) => hero.xPosition));

    let goal;
    if (pet.carryTimeLeft > 2.2 && game.treasure) {
      goal = game.treasure.xPosition - 16;
    } else {
      const closestToPanel = streamerHero.xPosition < 60 ? streamerHero.xPosition - 20 : 104;
      goal = Math.max(closestToPanel, game.lastHeroX - 24);
    }
    const distance = goal - pet.xPosition;
    const topSpeed = pet.carryTimeLeft > 0 ? 190 : 80;
    pet.speed = Math.sign(distance) * Math.min(Math.abs(distance) / seconds, topSpeed);
    if (Math.abs(distance) < 1.5) {
      pet.speed = 0;
    }
    pet.xPosition += pet.speed * seconds;
  }

  // When the current message is finished, show the next one.
  updateBanner() {
    const isFinished = !game.currentBanner || game.time > game.currentBanner.endTime;
    if (game.waitingBanners.length > 0 && isFinished) {
      const banner = game.waitingBanners.shift();
      // Messages are shown for less time when more are waiting.
      const showSeconds = game.waitingBanners.length > 0 ? 1.7 : 2.8;
      game.currentBanner = {
        text: banner.text,
        color: banner.color,
        startTime: game.time,
        endTime: game.time + showSeconds,
      };
    }
  }

  /* ----- [C6] GameController: test viewers ----- */

  // test viewers who will arrive in a moment

  addTestViewers(howMany) {
    for (let index = 0; index < howMany; index++) {
      const name = TEST_VIEWER_NAMES[this.testViewerCount % TEST_VIEWER_NAMES.length];
      this.testViewerCount++;
      this.plannedTestViewers.push({
        arrivalTime: game.time + index * 0.7,
        viewer: {
          id: 'test_' + name.toLowerCase(),
          name: name,
          isSubscriber: this.testViewerCount % 3 === 1,
          color: TEST_VIEWER_COLORS[this.testViewerCount % 5],
          isTestViewer: true,
        },
      });
    }
  }

  addPlannedTestViewers() {
    const arriving = this.plannedTestViewers.filter((planned) => planned.arrivalTime <= game.time);
    this.plannedTestViewers = this.plannedTestViewers.filter((planned) => planned.arrivalTime > game.time);
    for (const planned of arriving) {
      game.join(planned.viewer, pickRandom(['sword', 'bow', 'steal']), true);
    }
  }

  /* ----- [C7] GameController: starting ----- */

  async start() {
    if (!settings.rewardId) {
      settings.rewardId = saveManager.readRememberedReward();
    }
    if (settings.isStreamFile) {
      document.body.classList.add('stream-mode'); // hides the setup page
      soundPlayer.turnOn();
      backupManager.applyPendingRestore();
      saveManager.rescueDamagedSave();
    }
    saveManager.loadGame();
    setupPageView.showSettings();
    setupPageView.showRewardStatus();
    setupPageController.connectPageControls();
    addEventListener('pagehide', () => saveManager.saveGame()); // save when the page is closed

    await ownPictureLibrary.prepareAllPictures();
    artworkLibrary.applyLook();
    artworkLibrary.dressHero(streamerHero);
    streamerHero.updateStrength(true);
    game.party = [streamerHero];
    game.bringBackParty();
    game.startTraveling();

    if (settings.isStreamFile) {
      streamToolsController.start();
      rewardController.start();
      saveManager.makeSafetyCopy();
      setInterval((reason) => saveManager.makeSafetyCopy(reason), 10 * 60 * 1000); // check again every 10 minutes
      if (game.startMessage) {
        game.showBanner(game.startMessage, COLORS.lightGreen);
      }
    } else {
      lookCardsView.createLookSection();
      setupPageController.connectBackupControls();
    }

    chatController.connect();
    try {
      await document.fonts.load('400 20px "Jersey 15"');
    } catch (error) {
      // The game still works with another font.
    }
    requestAnimationFrame((milliseconds) => this.runOneFrame(milliseconds));
  }
}

/* ----- [C8] Making every object -----
   The other files explain what each class can do. Here, one object of each
   class is made. Other files use these names, such as "game.showBanner(...)". */

// Models: facts and rules
const browserStorage = new BrowserStorage();
const oldVersionReader = new OldVersionReader();
const dataCleaner = new DataCleaner();
const saveManager = new SaveManager();
const backupManager = new BackupManager();
const settings = new Settings();
const game = new Game();
const streamerHero = new StreamerHero();

// Views: what you see
const ownPictureLibrary = new OwnPictureLibrary();
const artworkLibrary = new ArtworkLibrary();
const gameWorldView = new GameWorldView();
const panelView = new PanelView();
const setupPageView = new SetupPageView();
const lookCardsView = new LookCardsView();

// Controllers: connect the two
const soundPlayer = new SoundPlayer();
const chatController = new ChatController();
const twitchAccount = new TwitchAccount();
const rewardController = new RewardController();
const setupPageController = new SetupPageController();
const streamToolsController = new StreamToolsController();
const gameController = new GameController();

gameController.start();
