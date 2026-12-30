/* =====================================================================
   GAME WORLD                                      views/game-world.js

   WHAT THIS FILE IS FOR
   Drawing the moving part of the game: scenery, heroes, enemies, the pet,
   treasure and everything that flies.

   IN THIS FILE  (press Ctrl+F and search for a code, such as [W2])
     [W1]  ArtworkLibrary: gets all drawings ready
     [W2]  GameWorldView: small drawing helpers
     [W3]  GameWorldView: the whole world, in order
     [W4]  GameWorldView: scenery
     [W5]  GameWorldView: heroes and enemies
     [W6]  GameWorldView: the streamer's own pictures
     [W7]  GameWorldView: treasure and pet
     [W8]  GameWorldView: things that fly

   Numbers here go from 0 to 640 across. The result is enlarged 3 times.

   RELATED FILES
     views/text-and-panels.js   adds names, numbers and panels on top
     views/pixel-art-tools.js   draws the characters themselves
   ===================================================================== */

const SHADOW_COLOR = 'rgba(10,5,18,.38)';

// Defeated fighters stay visible for a short time, and then disappear.
const DEFEATED_HERO_SECONDS = 2.6;
const DEFEATED_ENEMY_SECONDS = 1.8;

/* ----- [W1] ArtworkLibrary: gets all drawings ready ----- */

// Characters are drawn once and kept here, so the game can show them quickly.
class ArtworkLibrary {
  constructor() {
    this.enemyAnimations = {}; // the drawings for each kind of enemy
    this.petAnimations = null;
    this.treasurePictures = null;
    this.finishedScenery = {}; // places that have already been painted
    this.cardHeroAnimations = {}; // the example heroes on the setup page
  }

  // the example heroes on the setup page

  // Draw the pet, the enemies and the treasure once, ready for the game to use.
  // This runs at the start and every time the streamer changes a choice.
  applyLook() {
    const look = settings.look;
    this.cardHeroAnimations = {};
    this.finishedScenery = {};

    for (const kind of ['guard', 'archer', 'brute', 'boss']) {
      const group = ENEMY_GROUPS[look[kind]] || ENEMY_GROUPS.baron;
      this.enemyAnimations[kind] = ownPictureLibrary.getPicture(kind) || createAnimations(group[kind]);
    }

    const petKind = look.pet === 'own' ? 'fox' : look.pet;
    this.petAnimations = ownPictureLibrary.getPicture('pet') || {
      run: [0, 1, 2, 3, 4, 5].map((frame) => new PetArtist(petKind, frame, true, false).draw().toCanvas()),
      idle: [0, 1, 2, 3].map((frame) => new PetArtist(petKind, frame, false, false).draw().toCanvas()),
      carrySack: [0, 1, 2, 3, 4, 5].map((frame) =>
        new PetArtist(petKind, frame, true, true).draw().toCanvas(),
      ),
    };

    const treasureKind = look.treasure === 'own' ? 'wagon' : look.treasure;
    this.treasurePictures = ownPictureLibrary.getPicture('treasure') || {
      full: new TreasureArtist(treasureKind, false, false).draw(),
      empty: new TreasureArtist(treasureKind, false, true).draw(),
      bossFull: new TreasureArtist(treasureKind, true, false).draw(),
      bossEmpty: new TreasureArtist(treasureKind, true, true).draw(),
    };

    // The main character's model decides if they fight up close or from a distance.
    if (look.main === 'own') {
      const picture = look.ownPictures.main || {};
      streamerHero.fightStyle = picture.fightsFromDistance === false ? 'sword' : 'bow';
    } else {
      streamerHero.fightStyle = MAIN_CHARACTERS[look.main].fightStyle;
    }

    // Give everyone already on screen their new look.
    for (const hero of game.party) {
      this.dressHero(hero);
    }
    for (const enemy of game.enemies) {
      enemy.animations = this.enemyAnimations[enemy.kind];
      enemy.projectileType = settings.getEnemyProjectile(enemy.kind);
    }
    if (streamerHero.maxHealth) {
      streamerHero.updateStrength();
    }
  }

  // Give a hero their drawings and the thing they shoot.
  dressHero(hero) {
    const look = settings.look;
    const cardId = hero.isStreamer ? 'main' : hero.fightStyle;
    const ownPicture = ownPictureLibrary.getPicture(cardId);
    if (ownPicture) {
      hero.animations = ownPicture;
      hero.projectileType = look.ownPictures[cardId].projectileType || 'arrow';
      return;
    }
    if (hero.isStreamer) {
      const model = MAIN_CHARACTERS[look.main] || MAIN_CHARACTERS.ranger;
      hero.animations = createAnimations(model.appearance);
      hero.projectileType = model.projectileType || 'arrow';
      return;
    }
    const team = TEAMS[look[hero.fightStyle]] || TEAMS.ranger;
    const bigNumber = textToNumber(hero.id);
    const appearance = team.createAppearance(bigNumber, hero.fightStyle, hero.isSubscriber, hero.color);
    hero.animations = createAnimations(appearance);
    hero.projectileType = team.projectileType;
  }

  // Which drawings to show on a card.
  getCardAnimations(card) {
    if (card.id === 'main') {
      return streamerHero.animations;
    }
    if (card.id === 'pet') {
      return this.petAnimations;
    }
    if (card.id === 'treasure') {
      return this.treasurePictures;
    }
    if (card.group === 'enemy') {
      return this.enemyAnimations[card.id];
    }
    if (!this.cardHeroAnimations[card.id]) {
      const team = TEAMS[settings.look[card.id]] || TEAMS.ranger;
      this.cardHeroAnimations[card.id] =
        ownPictureLibrary.getPicture(card.id) ||
        createAnimations(this.createExampleAppearance(team, card.id));
    }
    return this.cardHeroAnimations[card.id];
  }

  // An example viewer for the setup page. The names were picked because they look nice.
  createExampleAppearance(team, fightStyle) {
    const exampleNames = { sword: 'wrenx', bow: 'hob', steal: 'quillx' };
    return team.createAppearance(textToNumber(exampleNames[fightStyle]), fightStyle, false, '');
  }
}

/* ----- [W2] GameWorldView: small drawing helpers ----- */

class GameWorldView {
  constructor() {
    // The world is drawn on its own canvas, which is not shown directly.
    this.canvas = createCanvas(STRIP_WIDTH * PIXEL_SIZE, STRIP_HEIGHT * PIXEL_SIZE);
    this.pen = this.canvas.getContext('2d');
    this.pen.scale(PIXEL_SIZE, PIXEL_SIZE);
    this.pen.imageSmoothingEnabled = false; // keep the pixels sharp
  }

  // Choose which picture of an animation to show right now.
  chooseFrame(picturesPerSecond, frameCount, offset = 0) {
    return Math.floor(game.time * picturesPerSecond + offset) % frameCount;
  }

  // Fill in a rectangle in the game world.
  drawBlock(left, top, width, height, color) {
    this.pen.fillStyle = color;
    this.pen.fillRect(Math.round(left), Math.round(top), width, height);
  }

  // Draw a finished pixel art picture so that its feet are at x, y.
  drawPicture(picture, x, y, isFacingLeft, feetX = FEET_X, feetY = FEET_Y) {
    x = Math.round(x);
    y = Math.round(y);
    if (isFacingLeft) {
      this.pen.save();
      this.pen.translate(x, 0);
      this.pen.scale(-1, 1);
      this.pen.drawImage(picture, -feetX, y - feetY);
      this.pen.restore();
    } else {
      this.pen.drawImage(picture, x - feetX, y - feetY);
    }
  }

  /* ----- [W3] GameWorldView: the whole world, in order ----- */

  // Draw the whole game world. Things drawn first are behind things drawn later.
  drawWorld() {
    this.pen.clearRect(0, 0, STRIP_WIDTH, STRIP_HEIGHT);
    if (settings.background !== 'off') {
      this.drawArea(this.pen, game.regionNumber, game.scrollDistance);
    }
    if (game.treasure) {
      this.drawGameTreasure();
    }

    // Fallen fighters are behind everyone who is still standing.
    game.enemies.filter((enemy) => enemy.isDefeated).forEach((fighter) => this.drawFighter(fighter));
    game.party.filter((hero) => hero.isDefeated).forEach((fighter) => this.drawFighter(fighter));
    this.drawGamePet();
    game.enemies.filter((enemy) => !enemy.isDefeated).forEach((fighter) => this.drawFighter(fighter));
    game.getHeroesFromLeftToRight().forEach((fighter) => this.drawFighter(fighter));

    game.projectiles.forEach((projectile) => this.drawProjectile(projectile));
    game.flyingCoins.forEach((coin) => this.drawCoin(coin));
    for (const spark of game.sparks) {
      this.drawBlock(spark.xPosition, spark.yPosition, 1, 1, spark.color);
    }
    if (streamerHero.castTimeLeft > 0 || streamerHero.kneelTimeLeft) {
      this.drawHealingLights();
    }
  }

  /* ----- [W4] GameWorldView: scenery ----- */

  // Draw one area. The setup page also uses this for its small previews.
  drawArea(pen, areaNumber, scrollDistance) {
    const cardId = 'area' + (areaNumber + 1);
    const ownPicture = ownPictureLibrary.getPicture(cardId);
    if (ownPicture) {
      this.drawOwnScenery(pen, ownPicture, scrollDistance);
      return;
    }

    const choice = settings.look[cardId];
    const sceneId = choice === 'own' ? 'forest' : choice;
    if (!artworkLibrary.finishedScenery[sceneId]) {
      artworkLibrary.finishedScenery[sceneId] = createScenery(sceneId);
    }
    const [sky, farAway, nearby, ground] = artworkLibrary.finishedScenery[sceneId];
    pen.drawImage(sky, 0, 0);
    this.drawScrollingLayer(pen, farAway, scrollDistance * 0.18);
    this.drawScrollingLayer(pen, nearby, scrollDistance * 0.5);
    this.drawScrollingLayer(pen, ground, scrollDistance);
  }

  // Draw a layer moved to the left. When its end comes into view, draw it again after that.
  drawScrollingLayer(pen, layer, distance) {
    const offset = Math.floor(distance) % layer.width;
    pen.drawImage(layer, -offset, 0);
    if (offset > layer.width - STRIP_WIDTH) {
      pen.drawImage(layer, layer.width - offset, 0);
    }
  }

  drawOwnScenery(pen, ownPicture, scrollDistance) {
    const width = ownPicture.canvas.width / PIXEL_SIZE;
    pen.imageSmoothingEnabled = true;
    if (ownPicture.isStill) {
      pen.drawImage(ownPicture.canvas, 0, 0, width, STRIP_HEIGHT);
    } else {
      let left = -((scrollDistance * 0.6) % width);
      while (left < STRIP_WIDTH) {
        pen.drawImage(ownPicture.canvas, left, 0, width, STRIP_HEIGHT);
        left += width;
      }
    }
    pen.imageSmoothingEnabled = false;
  }

  /* ----- [W5] GameWorldView: heroes and enemies ----- */

  drawFighter(fighter) {
    if (fighter.isDefeated) {
      this.drawDefeatedFighter(fighter);
      return;
    }
    if (fighter.animations.isOwnPicture) {
      this.drawFighterFromOwnPicture(fighter);
      return;
    }

    const animations = fighter.animations;
    const offset = fighter.randomOffset || 0;
    let picture;
    if (fighter.kneelTimeLeft) {
      picture = animations.kneel[0];
    } else if (fighter.hurtTimeLeft > 0.04) {
      picture = animations.hurt[0];
    } else if (fighter.attackTimeLeft > 0) {
      picture = animations.attack[Math.min(3, Math.floor(fighter.getAttackProgress() * 4))];
    } else if (fighter.isWalking()) {
      picture = animations.walk[this.chooseFrame(10, 6, offset)];
    } else {
      picture = animations.idle[this.chooseFrame(4, 4, offset)];
    }

    // The shadow under the feet.
    this.pen.fillStyle = SHADOW_COLOR;
    this.pen.fillRect(Math.round(fighter.xPosition) - 8, GROUND_Y, 16, 1);
    this.pen.fillRect(Math.round(fighter.xPosition) - 6, GROUND_Y + 1, 12, 1);
    this.drawPicture(picture, fighter.xPosition, GROUND_Y, fighter.isFacingLeft());
    this.drawHealthBar(fighter);
  }

  // Fighters who fell lie on the ground, blink and disappear.
  // Heroes who chose to leave walk away to the left and fade out.
  drawDefeatedFighter(fighter) {
    const animations = fighter.animations;
    const isOwnPicture = animations.isOwnPicture;
    const offset = fighter.randomOffset || 0;

    if (!fighter.isEnemy && !fighter.fellInBattle) {
      const x = fighter.xPosition - fighter.timeSinceLeaving * 50;
      this.pen.globalAlpha = limitNumber(1 - fighter.timeSinceLeaving * 1.2, 0, 1);
      if (isOwnPicture) {
        this.drawOwnPicture(animations, x, GROUND_Y, true, { frame: Math.floor(game.time * 10 + offset) });
      } else {
        this.drawPicture(animations.walk[this.chooseFrame(11, 6)], x, GROUND_Y, true);
      }
      this.pen.globalAlpha = 1;
      return;
    }

    const visibleSeconds = fighter.isEnemy ? DEFEATED_ENEMY_SECONDS : DEFEATED_HERO_SECONDS;
    const isBlinking = fighter.timeSinceLeaving > visibleSeconds - 0.6;
    const isBright = Math.floor(game.time * 16) % 2 === 1;
    this.pen.globalAlpha = isBlinking && !isBright ? 0.25 : 1;
    const wasJustHit = fighter.timeSinceLeaving < 0.16;
    if (isOwnPicture) {
      this.drawOwnPicture(animations, fighter.xPosition, GROUND_Y, fighter.isFacingLeft(), {
        fallAmount: limitNumber(fighter.timeSinceLeaving * 5, 0, 1),
        isHurt: wasJustHit,
      });
    } else {
      const picture = wasJustHit ? animations.hurt[0] : animations.down[0];
      this.drawPicture(picture, fighter.xPosition, GROUND_Y, fighter.isEnemy);
    }
    this.pen.globalAlpha = 1;
  }

  // How high above the ground the top of the health bar is.
  getHealthBarTop(fighter) {
    let height = 31;
    if (fighter.animations.isOwnPicture) {
      height = limitNumber(fighter.animations.height + 2, 20, 48);
    } else if (fighter.isBoss) {
      height = 33;
    }
    return GROUND_Y - height;
  }

  drawHealthBar(fighter) {
    const top = this.getHealthBarTop(fighter);
    const width = fighter.isBoss ? 26 : 16;
    const left = fighter.xPosition - width / 2;
    const share = fighter.health / fighter.maxHealth;
    let color = '#7fd34a';
    if (fighter.isEnemy) {
      color = '#ef5350';
    } else if (share < 0.3) {
      color = '#ffb03a'; // a warning that this hero is in danger
    }
    this.drawBlock(left - 1, top - 1, width + 2, 4, OUTLINE_COLOR);
    this.drawBlock(left, top, width, 2, '#4a2030');
    this.drawBlock(
      left,
      top,
      Math.max(1, Math.round((width * fighter.health) / fighter.maxHealth)),
      2,
      color,
    );
  }

  /* ----- [W6] GameWorldView: the streamer's own pictures ----- */

  drawFighterFromOwnPicture(fighter) {
    const animations = fighter.animations;
    const x = fighter.xPosition;
    const facesLeft = fighter.isFacingLeft();
    const isAttacking = fighter.attackTimeLeft > 0 && !fighter.kneelTimeLeft;
    // Goes from 0 up to 1 and back to 0 during an attack.
    const attackSwing = isAttacking ? Math.sin(fighter.getAttackProgress() * Math.PI) : 0;

    const shadowWidth = Math.max(8, animations.width * 0.55);
    const shadowLeft = Math.round(x - shadowWidth / 2);
    this.pen.fillStyle = SHADOW_COLOR;
    this.pen.fillRect(shadowLeft, GROUND_Y, Math.round(shadowWidth), 1);
    this.pen.fillRect(shadowLeft + 2, GROUND_Y + 1, Math.round(shadowWidth) - 4, 1);

    if (animations.poses) {
      this.drawAnimatedOwnPicture(fighter, x, facesLeft, attackSwing);
    } else {
      this.drawSimpleOwnPicture(fighter, x, facesLeft, isAttacking, attackSwing);
    }
    this.drawHealthBar(fighter);
  }

  // Pictures that were given poses by PictureAnimator.
  drawAnimatedOwnPicture(fighter, x, facesLeft, attackSwing) {
    const poses = fighter.animations.poses;
    const offset = fighter.randomOffset || 0;
    const isHurt = fighter.hurtTimeLeft > 0.04;
    let picture;
    if (fighter.kneelTimeLeft) {
      picture = poses.kneel;
    } else if (fighter.attackTimeLeft > 0) {
      picture = poses.attack[Math.min(5, Math.floor(fighter.getAttackProgress() * 6))];
    } else if (isHurt) {
      picture = poses.hurt;
    } else if (fighter.isWalking()) {
      picture = poses.walk[this.chooseFrame(12, poses.walk.length, offset)];
    } else {
      picture = poses.idle[this.chooseFrame(4, poses.idle.length, offset)];
    }

    // Close fighters step forward to hit. Shooters are pushed back a little.
    let cardId = fighter.fightStyle;
    if (fighter.isStreamer) {
      cardId = 'main';
    } else if (fighter.isEnemy) {
      cardId = fighter.kind;
    }
    const stepForward = attackSwing * (settings.fightsFromDistance(cardId) ? -1.5 : 4);
    const drawnX = x + (facesLeft ? -stepForward : stepForward);
    this.drawFinishedPose(this.pen, fighter.animations, picture, drawnX, GROUND_Y, facesLeft, 1, isHurt);
  }

  // Animated files and pictures set to "One piece" are only moved around.
  drawSimpleOwnPicture(fighter, x, facesLeft, isAttacking, attackSwing) {
    const animations = fighter.animations;
    const offset = fighter.randomOffset || 0;
    const walking = fighter.isWalking();
    const choices = { isHurt: fighter.hurtTimeLeft > 0.04 };
    if (animations.isAnimated || walking) {
      choices.frame = Math.floor(game.time * 10 + offset);
    }
    let drawnX = x;
    if (fighter.kneelTimeLeft) {
      choices.heightScale = 0.78;
    } else if (isAttacking) {
      drawnX += (facesLeft ? -1 : 1) * attackSwing * 5;
      choices.tilt = attackSwing * 0.16;
    } else if (walking) {
      const angle = game.time * 11 + offset;
      choices.moveUp = Math.abs(Math.sin(angle)) * 1.6;
      choices.tilt = Math.sin(angle) * 0.05;
    } else {
      choices.heightScale = 1 + 0.018 * Math.sin(game.time * 3 + offset); // breathing
    }
    this.drawOwnPicture(animations, drawnX, GROUND_Y, facesLeft, choices);
  }

  // Draw a finished pose in the game. x and y are where the feet should be.
  drawFinishedPose(pen, animations, poseCanvas, x, y, isFacingLeft, zoom, isHurt) {
    const { poses, frames } = animations;
    const scale = (animations.height * zoom) / frames[0].height;
    pen.save();
    pen.translate(x, y);
    if (isFacingLeft) {
      pen.scale(-1, 1);
    }
    pen.imageSmoothingEnabled = !animations.isPixelated;
    pen.imageSmoothingQuality = 'high';
    pen.drawImage(
      isHurt ? ownPictureLibrary.getRedCopy(poseCanvas) : poseCanvas,
      -(poses.sideSpace + frames[0].width / 2) * scale,
      -(poses.topSpace + frames[0].height) * scale,
      poseCanvas.width * scale,
      poseCanvas.height * scale,
    );
    pen.restore();
  }

  // Draw a picture as one piece. The choices are all optional:
  //   frame        which frame of an animated picture to show
  //   moveUp       how many pixels to lift it off the ground
  //   tilt         how much to turn it
  //   heightScale  1 is normal, and less makes it shorter
  //   fallAmount   0 is standing and 1 is lying down
  //   isHurt       true shows the red version
  drawOwnPicture(animations, x, y, facesLeft, choices) {
    const frameNumber = (choices.frame || 0) % animations.frames.length;
    const pictures = choices.isHurt ? animations.redFrames : animations.frames;
    const height = animations.height * (choices.heightScale || 1);
    this.pen.save();
    this.pen.translate(x, y - (choices.moveUp || 0));
    if (facesLeft) {
      this.pen.scale(-1, 1);
    }
    if (choices.fallAmount) {
      this.pen.translate(0, -animations.width * 0.22);
      this.pen.rotate(-1.45 * choices.fallAmount);
    } else if (choices.tilt) {
      this.pen.rotate(choices.tilt);
    }
    this.pen.imageSmoothingEnabled = !animations.isPixelated;
    this.pen.imageSmoothingQuality = 'high';
    this.pen.drawImage(pictures[frameNumber], -animations.width / 2, -height, animations.width, height);
    this.pen.restore();
  }

  /* ----- [W7] GameWorldView: treasure and pet ----- */

  drawGameTreasure() {
    const treasure = game.treasure;
    const x = treasure.xPosition + (game.phase === 'travel' ? -40 : 0);
    if (artworkLibrary.treasurePictures.isOwnPicture) {
      // With several frames, the last one is used for the opened treasure.
      let frame = 0;
      if (artworkLibrary.treasurePictures.isAnimated) {
        frame = Math.floor(game.time * 8);
      } else if (treasure.isOpen) {
        frame = artworkLibrary.treasurePictures.frames.length - 1;
      }
      this.drawOwnPicture(artworkLibrary.treasurePictures, x, GROUND_Y, false, { frame: frame });
      return;
    }
    let picture;
    if (treasure.isBossTreasure) {
      picture = treasure.isOpen
        ? artworkLibrary.treasurePictures.bossEmpty
        : artworkLibrary.treasurePictures.bossFull;
    } else {
      picture = treasure.isOpen
        ? artworkLibrary.treasurePictures.empty
        : artworkLibrary.treasurePictures.full;
    }
    this.drawPicture(picture, x, GROUND_Y - 1, false, TREASURE_CENTER_X, TREASURE_BOTTOM_Y + 1);
  }

  drawGamePet() {
    const pet = game.pet;
    const isRunning = Math.abs(pet.speed) > 5 || game.phase === 'travel';
    const facesLeft = pet.speed < -5 && game.phase !== 'travel';
    const hasSack = pet.carryTimeLeft > 0 && pet.carryTimeLeft < 2.2;
    this.pen.fillStyle = SHADOW_COLOR;
    this.pen.fillRect(Math.round(pet.xPosition) - 12, GROUND_Y, 24, 1);

    if (artworkLibrary.petAnimations.isOwnPicture) {
      this.drawOwnPet(pet, isRunning, facesLeft, hasSack);
      return;
    }
    let picture;
    if (hasSack) {
      picture = artworkLibrary.petAnimations.carrySack[this.chooseFrame(12, 6)];
    } else if (isRunning) {
      picture = artworkLibrary.petAnimations.run[this.chooseFrame(12, 6)];
    } else {
      picture = artworkLibrary.petAnimations.idle[this.chooseFrame(3, 4)];
    }
    this.drawPicture(picture, pet.xPosition, GROUND_Y, facesLeft);
  }

  drawOwnPet(pet, isRunning, facesLeft, hasSack) {
    const poses = artworkLibrary.petAnimations.poses;
    if (poses) {
      const picture = isRunning ? poses.walk[this.chooseFrame(14, 8)] : poses.idle[this.chooseFrame(4, 4)];
      this.drawFinishedPose(
        this.pen,
        artworkLibrary.petAnimations,
        picture,
        pet.xPosition,
        GROUND_Y,
        facesLeft,
        1,
        false,
      );
    } else {
      const angle = game.time * 12;
      this.drawOwnPicture(artworkLibrary.petAnimations, pet.xPosition, GROUND_Y, facesLeft, {
        frame: artworkLibrary.petAnimations.isAnimated || isRunning ? Math.floor(game.time * 10) : 0,
        moveUp: isRunning ? Math.abs(Math.sin(angle)) * 1.4 : 0,
        tilt: isRunning ? Math.sin(angle) * 0.05 : 0,
      });
    }
    if (hasSack) {
      const side = facesLeft ? -1 : 1;
      const sackX = pet.xPosition + side * artworkLibrary.petAnimations.width * 0.45 - 2;
      this.drawBlock(sackX - 1, GROUND_Y - 8, 6, 6, '#5b3205');
      this.drawBlock(sackX, GROUND_Y - 7, 4, 4, '#c89a58');
    }
  }

  /* ----- [W8] GameWorldView: things that fly ----- */

  drawProjectile(projectile) {
    const { shooter, target, startX, progress } = projectile;
    const x = startX + (target.xPosition - startX) * progress;
    // Sine makes arrows rise and fall in a gentle curve.
    const y = GROUND_Y - 14 - Math.sin(progress * Math.PI) * 5;
    const direction = target.xPosition > startX ? 1 : -1;

    if (shooter.projectileType === 'bolt') {
      const [outer, inner] = shooter.isEnemy ? ['#ff4a4a', '#ffd0c8'] : ['#3fd0ff', '#e8fbff'];
      this.drawBlock(x - 5, GROUND_Y - 14, 10, 2, outer);
      this.drawBlock(x - 3, GROUND_Y - 14, 7, 1, inner);
    } else if (shooter.projectileType === 'orb') {
      const [outer, inner] = shooter.isEnemy ? ['#5dff7a', '#e8ffe0'] : ['#7fa8ff', '#f0f6ff'];
      this.drawBlock(x - 2, y - 2, 5, 5, outer);
      this.drawBlock(x - 1, y - 1, 3, 3, inner);
      this.drawBlock(x - direction * 5, y, 2, 1, outer);
      this.drawBlock(x - direction * 8, y + 1, 1, 1, outer);
    } else {
      const featherColor = shooter.isEnemy ? '#c0304e' : '#9be063';
      this.drawBlock(x - 4, y, 8, 1, '#e2cb95');
      this.drawBlock(x + (direction > 0 ? 4 : -5), y, 2, 1, '#fff');
      this.drawBlock(x - (direction > 0 ? 5 : -4), y - 1, 1, 3, featherColor);
    }
  }

  drawCoin(coin) {
    if (coin.progress <= 0) {
      return; // still waiting for its turn
    }
    const x = coin.startX + (coin.target.xPosition - coin.startX) * coin.progress;
    const y = coin.startY - Math.sin(coin.progress * Math.PI) * 18;
    this.drawBlock(x - 1, y - 1, 3, 3, '#a86a1c');
    this.drawBlock(x - 1, y - 1, 2, 2, COLORS.gold);
  }

  // Six green lights circle the streamer while they heal.
  drawHealingLights() {
    for (let light = 0; light < 6; light++) {
      const angle = game.time * 5 + light * 1.05;
      const x = streamerHero.xPosition + Math.cos(angle) * 11;
      const y = GROUND_Y - 12 + Math.sin(angle) * 9;
      this.drawBlock(x, y, 2, 2, COLORS.green);
    }
  }
}
