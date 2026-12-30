/* =====================================================================
   FIGHTERS                                        models/fighters.js

   WHAT THIS FILE IS FOR
   What heroes and enemies are, and what they can do.

   A "class" is a plan for making things of the same kind. Each thing made
   from it is called an object. "extends" means "is a special kind of":
     Fighter         anyone who can walk and fight
       Hero          a Fighter that belongs to a viewer
         StreamerHero  a Hero that can't be defeated
       Enemy         a Fighter on the other side
   Inside a class, "this" means "me", the one doing the action.

   IN THIS FILE  (press Ctrl+F and search for a code, such as [F2])
     [F1]  Numbers about fighting
     [F2]  Fighter: walking, attacking and getting hurt
     [F3]  Hero: levels, gear and gold
     [F4]  StreamerHero: kneels instead of leaving
     [F5]  Enemy

   RELATED FILES
     content/game-settings.js   the numbers you are most likely to change
     models/game-rules.js       who is in the party, and what happens next
   ===================================================================== */

/* ----- [F1] Numbers about fighting ----- */

// How long the attack movement takes, and the moment in it when the hit lands.
const ATTACK_SECONDS = 0.42;
const HIT_MOMENT = 0.2;

// Fighters with a longer reach than this shoot things instead of hitting directly.
const SHOOTING_RANGE = 50;

/* ----- [F2] Fighter: walking, attacking and getting hurt ----- */

class Fighter {
  constructor(xPosition) {
    this.xPosition = xPosition; // how far from the left edge
    this.homePosition = xPosition; // where to stand when there is nothing to do
    this.walkDirection = 0; // -1 is left, 0 is standing still and 1 is right
    this.health = 1;
    this.maxHealth = 0;
    this.armor = 0;
    this.attackPower = 0;
    this.attackDelay = 1; // seconds between attacks
    this.attackRange = 0;
    this.timeUntilAttack = 0;
    this.attackTimeLeft = 0; // above 0 while attacking
    this.hurtTimeLeft = 0; // above 0 just after being hit
    this.startedAttack = null;
    this.randomOffset = 0; // so fighters don't all move in step
    this.isDefeated = false;
    this.animations = null; // the drawings
    this.projectileType = 'arrow';
  }

  /* Walking */

  // Walk toward a place. "speed" is in small pixels per second.
  walkTo(goal, seconds, speed) {
    const distance = goal - this.xPosition;
    if (Math.abs(distance) < 0.8) {
      this.walkDirection = 0; // close enough
      return;
    }
    const direction = Math.sign(distance); // -1 is left and 1 is right
    this.xPosition += direction * Math.min(Math.abs(distance), speed * seconds);
    this.walkDirection = direction;
  }

  walkHome(seconds) {
    this.walkTo(this.homePosition, seconds, 70);
  }

  isWalking() {
    return Boolean(this.walkDirection) || (game.phase === 'travel' && !this.isEnemy);
  }

  isFacingLeft() {
    if (this.isEnemy) {
      return !(this.walkDirection > 0);
    }
    return this.walkDirection < 0 && game.phase !== 'travel';
  }

  /* Attacking */

  // Decide what one fighter does in this moment: walk, wait or attack.
  // "seconds" is the tiny amount of time since the last frame.
  decideWhatToDo(opponents, seconds) {
    this.timeUntilAttack -= seconds;
    this.attackTimeLeft = Math.max(0, this.attackTimeLeft - seconds);
    this.hurtTimeLeft = Math.max(0, this.hurtTimeLeft - seconds);
    this.walkDirection = 0;

    // Prefer opponents who are standing. If all of them kneel, go for those instead.
    const standing = opponents.filter((other) => !other.isDefeated && !other.kneelTimeLeft);
    const targets = standing.length > 0 ? standing : opponents.filter((other) => !other.isDefeated);

    this.finishStartedAttack(seconds);
    if (targets.length === 0) {
      this.walkHome(seconds);
      return;
    }

    // Find the closest one.
    let target = targets[0];
    let distance = Infinity;
    for (const other of targets) {
      const distanceToOther = Math.abs(other.xPosition - this.xPosition);
      if (distanceToOther < distance) {
        distance = distanceToOther;
        target = other;
      }
    }

    // Archers choose someone at random and stay with them for 4 seconds,
    // so the hero in front doesn't take every hit.
    const isArcher = this.attackRange > SHOOTING_RANGE;
    if (isArcher && distance < this.attackRange) {
      const favorite = this.favoriteTarget;
      const needsNewTarget =
        !favorite || favorite.isDefeated || favorite.kneelTimeLeft || this.nextChoiceTime < game.time;
      if (needsNewTarget) {
        this.favoriteTarget = pickRandom(targets);
        this.nextChoiceTime = game.time + 4;
      }
      const distanceToFavorite = Math.abs(this.favoriteTarget.xPosition - this.xPosition);
      if (distanceToFavorite < this.attackRange + 60) {
        target = this.favoriteTarget;
        distance = Math.min(distance, this.attackRange);
      }
    }

    if (distance > this.attackRange) {
      // Too far away, so walk closer.
      if (this.isEnemy && this.xPosition > this.homePosition && distance > 90) {
        this.walkTo(this.homePosition, seconds, 62);
      } else {
        const side = this.isEnemy ? 1 : -1;
        const goal = target.xPosition + side * (this.attackRange - 2);
        this.walkTo(goal, seconds, this.isEnemy ? 34 : 46);
      }
    } else if (this.timeUntilAttack <= 0) {
      // Close enough and rested, so start an attack.
      this.timeUntilAttack = this.attackDelay * randomBetween(0.92, 1.1);
      this.attackTimeLeft = ATTACK_SECONDS;
      this.startedAttack = { timeLeft: HIT_MOMENT, target: target };
    }
  }

  // An attack lands a moment after it starts, when the weapon has swung.
  finishStartedAttack(seconds) {
    const attack = this.startedAttack;
    if (!attack) {
      return;
    }
    attack.timeLeft -= seconds;
    if (attack.timeLeft > 0) {
      return;
    }
    this.startedAttack = null;
    if (this.attackRange > SHOOTING_RANGE) {
      game.projectiles.push({
        shooter: this,
        target: attack.target,
        startX: this.xPosition,
        progress: 0, // 0 is just fired, and 1 has arrived
        hasArrived: false,
      });
    } else {
      this.hitTarget(attack.target);
    }
  }

  // How far along an attack is: 0 at the start and 1 at the end.
  getAttackProgress() {
    return (ATTACK_SECONDS - this.attackTimeLeft) / ATTACK_SECONDS;
  }

  hitTarget(target) {
    if (target.isDefeated || target.kneelTimeLeft > 0) {
      return;
    }

    // Thieves are better at finding weak spots.
    const luckyHitChance = this.fightStyle === 'steal' ? LUCKY_HIT_CHANCE_FOR_THIEVES : LUCKY_HIT_CHANCE;
    const isLuckyHit = Math.random() < luckyHitChance;

    let enemyBonus = 1;
    if (this.isEnemy) {
      enemyBonus = game.difficulty * (target.isStreamer ? 1 : target.getTiredness());
    }
    const luckBonus = isLuckyHit ? LUCKY_HIT_POWER : 1;
    const armor = target.armor || 0;
    let damage = (this.attackPower * enemyBonus * randomBetween(0.85, 1.15) * luckBonus * 60) / (60 + armor);
    damage = Math.max(1, Math.round(damage));
    target.health -= damage;
    target.hurtTimeLeft = 0.16;

    // Show the damage. To keep the screen tidy, not every normal hit gets a number.
    if (isLuckyHit || Math.random() < 0.55) {
      let color = '#ff8a78';
      if (target.isEnemy) {
        color = isLuckyHit ? COLORS.gold : '#fff';
      }
      target.showText(isLuckyHit ? damage + '!' : damage, color);
    }
    for (let count = 0; count < 4; count++) {
      game.sparks.push({
        xPosition: target.xPosition,
        yPosition: GROUND_Y - 13 + randomBetween(-4, 4),
        xSpeed: randomBetween(-40, 40),
        ySpeed: randomBetween(-45, 5),
        color: isLuckyHit ? COLORS.gold : '#fff',
        age: 0,
        lifetime: 0.25,
      });
    }
    soundPlayer.play(this.attackRange > SHOOTING_RANGE ? 'arrowHit' : 'swordHit');

    // Thieves sometimes take a few coins while hitting.
    if (this.fightStyle === 'steal' && this.record && Math.random() < 0.16) {
      const gold = 1 + Math.round(this.level * 0.4);
      this.record.gold += gold;
      this.showText('Stole ' + gold, COLORS.gold);
    }

    if (target.health <= 0) {
      target.handleDefeat(this);
    }
  }

  /* Health and messages */

  // Give back some health, without going over the maximum. 0.5 means half.
  heal(share) {
    this.health = Math.min(this.maxHealth, this.health + this.maxHealth * share);
  }

  // Show a number or a short word that floats up from a fighter.
  showText(text, color) {
    game.floatingTexts.push({
      owner: this,
      xPosition: this.xPosition,
      age: 0,
      text: String(text),
      color: color,
      isDamageNumber: /^\d/.test(text), // starts with a digit
    });
    if (game.floatingTexts.length > 26) {
      game.floatingTexts.shift(); // too many at once, so drop the oldest
    }
  }
}

/* ----- [F3] Hero: levels, gear and gold ----- */

function getExperienceNeeded(level) {
  return 60 + level * 36;
}

// What the game remembers about a viewer who joins for the first time.
function createHeroRecord(name) {
  return {
    name: name,
    level: 1,
    experience: 0,
    gold: 0,
    fightStyle: null,
    gear: {},
    goldGiven: 0,
    timesDefeated: 0,
  };
}

// Choose how rare an item is: 0 is Plain and 4 is Legendary.
function chooseRarity() {
  const luck = Math.random();
  let totalChance = 0;
  for (let index = 0; index < RARITIES.length - 1; index++) {
    totalChance += RARITIES[index].chance;
    if (luck < totalChance) {
      return index;
    }
  }
  return RARITIES.length - 1;
}

class Hero extends Fighter {
  // "record" is what the game remembers about this viewer.
  // "partySize" is how many heroes are here already, so newcomers walk in behind them.
  constructor(viewer, record, partySize, joinTime) {
    super(-20 - partySize * 4); // "super" runs the constructor of Fighter
    this.id = viewer.id;
    this.name = viewer.name;
    this.color = viewer.color;
    this.isSubscriber = viewer.isSubscriber;
    this.isTestViewer = viewer.isTestViewer;
    this.record = record;
    this.level = record.level;
    this.experience = record.experience;
    this.fightStyle = record.fightStyle;
    this.joinTime = joinTime;
    this.timeUntilAttack = randomBetween(0, 0.6);
    this.randomOffset = randomBetween(0, 9);
  }

  // Work out a hero's health, attack and armor from their level and gear.
  updateStrength(shouldFullyHeal = false) {
    const style = FIGHT_STYLES[this.fightStyle];
    // New heroes fight at the party's average level, so they are never useless.
    const level = Math.max(this.level, game.getAverageViewerLevel());
    const oldMaxHealth = this.maxHealth || 0;

    const villageBonus = 1 + game.village.level * 0.03;
    const charmBonus = 1 + this.getGearPower('charm') * 0.012;
    const weaponBonus = 1 + this.getGearPower('weapon') * 0.016;
    const streamerHealthBonus = this.isStreamer ? 1.25 : 1;
    const streamerAttackBonus = this.isStreamer ? 1.1 : 1;

    this.maxHealth = Math.round(
      (62 + 15 * level) * style.health * villageBonus * charmBonus * streamerHealthBonus,
    );
    this.attackPower = (9 + 2.3 * level) * style.attack * weaponBonus * streamerAttackBonus;
    this.armor = this.getGearPower('armor') * 0.9;
    this.attackDelay = style.attackDelay;
    this.attackRange = style.range;

    if (shouldFullyHeal) {
      this.health = this.maxHealth;
    } else if (oldMaxHealth && this.maxHealth > oldMaxHealth) {
      this.health += this.maxHealth - oldMaxHealth;
    }
    this.health = Math.min(this.health, this.maxHealth);
  }

  // How strong one piece of a hero's gear is, or 0 if they have none.
  getGearPower(gearKind) {
    const item = this.record && this.record.gear[gearKind];
    return item ? item.power : 0;
  }

  gainExperience(amount) {
    this.experience = (this.record ? this.record.experience : this.experience) + amount;
    while (this.experience >= getExperienceNeeded(this.level)) {
      this.experience -= getExperienceNeeded(this.level);
      this.level++;
      this.updateStrength();
      this.heal(0.25);
      this.showText('Level ' + this.level, COLORS.lightGreen);
      soundPlayer.play('level');
      for (let count = 0; count < 10; count++) {
        game.sparks.push({
          xPosition: this.xPosition,
          yPosition: GROUND_Y - 14,
          xSpeed: randomBetween(-30, 30),
          ySpeed: randomBetween(-60, -15),
          color: pickRandom([COLORS.lightGreen, COLORS.gold]),
          age: 0,
          lifetime: 0.7,
        });
      }
    }
    if (this.record) {
      this.record.experience = this.experience;
      this.record.level = this.level;
    }
  }

  // The hero finds an item. They wear it if it's better, and sell it if it isn't.
  findItem(lowestRarity) {
    const gearKind = pickRandom(['weapon', 'armor', 'charm']);
    const rarityNumber = Math.max(chooseRarity(), lowestRarity);
    const rarity = RARITIES[rarityNumber];
    const power = Math.round((3 + this.level * 1.25) * rarity.power * randomBetween(0.9, 1.15));
    const itemName = rarity.name + ' ' + pickRandom(settings.getItemNames(gearKind, this.fightStyle));
    const oldItem = this.record.gear[gearKind];

    if (!oldItem || power > oldItem.power) {
      this.record.gear[gearKind] = {
        name: itemName,
        rarity: rarityNumber,
        power: power,
        fightStyle: this.fightStyle,
      };
      this.updateStrength();
      this.showText(itemName, rarity.color);
      if (rarityNumber > 1) {
        const startsWithVowel = /^[AEIOU]/.test(itemName);
        game.showBanner(`${this.name} found ${startsWithVowel ? 'an' : 'a'} ${itemName}`, rarity.color);
      }
      soundPlayer.play('item');
    } else {
      const price = Math.max(2, Math.round(power * 0.7));
      this.record.gold += price;
      this.showText('Sold +' + price, COLORS.gold);
    }
  }

  changeFightStyle(fightStyle) {
    this.fightStyle = fightStyle;
    this.record.fightStyle = fightStyle;

    // Swap the weapon for the right kind, but keep its power and rarity.
    const weapon = this.record.gear.weapon;
    if (weapon && weapon.fightStyle !== fightStyle) {
      const rarityName = weapon.name.split(' ')[0];
      weapon.fightStyle = fightStyle;
      weapon.name = rarityName + ' ' + pickRandom(settings.getItemNames('weapon', fightStyle));
    }
    artworkLibrary.dressHero(this);
    this.updateStrength();
    const styleNames = { sword: 'Sword', bow: 'Bow', steal: 'Thief' };
    this.showText(styleNames[fightStyle], COLORS.gold);
  }

  // How much damage a viewer's hero takes, depending on how long they have been here.
  // Newcomers get a gentle start. Heroes who have been in for a long time get tired,
  // which opens up places for people waiting in line.
  getTiredness() {
    const seconds = game.time - this.joinTime;
    if (seconds < 100) {
      return 0.22;
    }
    if (seconds < 230) {
      return 0.22 + ((seconds - 100) / 130) * 0.78;
    }
    return 1 + Math.min(4, (seconds - 230) / 110);
  }

  // No health left: the hero leaves, but keeps everything in their record.
  handleDefeat() {
    this.health = 0;
    game.removeFromParty(this, true);
  }
}

/* ----- [F4] StreamerHero: kneels instead of leaving ----- */

class StreamerHero extends Hero {
  constructor() {
    const viewer = { id: '~ranger', name: '', color: '', isSubscriber: false };
    super(viewer, createHeroRecord(''), 0, 0);
    this.isStreamer = true;
    this.record = null; // the streamer has no gold or gear
    this.fightStyle = 'bow';
    this.timeUntilAttack = 0;
    this.randomOffset = 0;
    this.kneelTimeLeft = 0;
    this.castTimeLeft = 0; // above 0 while healing the party
  }

  // The streamer can't be defeated. They kneel, heal and get back up.
  handleDefeat() {
    this.health = 1;
    this.kneelTimeLeft = 3;
    this.showText('Healing', COLORS.green);
  }

  // While kneeling, the streamer heals and then stands up again.
  recover(seconds) {
    if (this.kneelTimeLeft > 0) {
      this.kneelTimeLeft -= seconds;
      streamerHero.heal(0.24 * seconds);
      if (this.kneelTimeLeft <= 0) {
        this.kneelTimeLeft = 0;
        streamerHero.showText('Back up', COLORS.green);
      }
    }
    this.castTimeLeft = Math.max(0, this.castTimeLeft - seconds);
  }
}

/* ----- [F5] Enemy ----- */

class Enemy extends Fighter {
  constructor(kind, enemyLevel, xPosition) {
    super(xPosition);
    const strength = ENEMY_KINDS[kind];
    this.isEnemy = true;
    this.kind = kind; // 'guard', 'archer', 'brute' or 'boss'
    this.isBoss = kind === 'boss';
    this.animations = artworkLibrary.enemyAnimations[kind];
    this.projectileType = settings.getEnemyProjectile(kind);
    this.maxHealth = Math.round((34 + 12.5 * enemyLevel) * strength.health);
    this.health = this.maxHealth;
    this.attackPower = (6.2 + 1.75 * enemyLevel) * strength.attack * ENEMY_STRENGTH;
    this.attackDelay = strength.attackDelay;
    this.attackRange = strength.range;
    this.timeUntilAttack = randomBetween(0, 0.8);
    this.randomOffset = randomBetween(0, 9);
  }

  // An enemy is beaten: everyone learns from it, and the winner gets a reward.
  handleDefeat(winner) {
    this.health = 0;
    this.isDefeated = true;
    this.timeSinceLeaving = 0;

    const heroes = game.getActiveHeroes();
    const experience = ENEMY_KINDS[this.kind].experience + game.getAverageViewerLevel() * 0.9;
    for (const hero of heroes) {
      hero.gainExperience(experience / Math.sqrt(heroes.length));
    }

    // If the streamer won, a random viewer gets the reward instead.
    const viewers = game.getActiveViewers();
    if (viewers.length > 0) {
      const gold = 2 + Math.round(game.getAverageViewerLevel() * 0.5);
      const rewardedHero = winner.record ? winner : pickRandom(viewers);
      rewardedHero.record.gold += gold;
      const itemChance = this.isBoss ? 1 : ITEM_CHANCE_FROM_ENEMY;
      if (Math.random() < itemChance) {
        rewardedHero.findItem(this.isBoss ? 2 : 0);
      }
    }
  }
}
