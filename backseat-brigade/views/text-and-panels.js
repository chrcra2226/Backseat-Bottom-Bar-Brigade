/* =====================================================================
   TEXT AND PANELS                                 views/text-and-panels.js

   WHAT THIS FILE IS FOR
   Everything on the strip that you can read: names, numbers, the two side
   panels and the messages at the top.

   IN THIS FILE  (press Ctrl+F and search for a code, such as [X2])
     [X1]  PanelView: small drawing helpers
     [X2]  PanelView: the whole screen, in order
     [X3]  PanelView: names and floating numbers
     [X4]  PanelView: the left and right panels
     [X5]  PanelView: the message at the top

   Numbers here are real screen pixels: 0 to 1920 across, 0 to 210 down.

   RELATED FILES
     views/game-world.js   draws the characters and scenery first
   ===================================================================== */

// keep the pixels sharp

const SCREEN_WIDTH = STRIP_WIDTH * PIXEL_SIZE;
const SCREEN_HEIGHT = STRIP_HEIGHT * PIXEL_SIZE;

/* ----- [X1] PanelView: small drawing helpers ----- */

class PanelView {
  constructor() {
    this.canvas = getElement('game-canvas');
    this.pen = this.canvas.getContext('2d');
  }

  // Draw text with a dark edge, so it can be read on any background.
  drawText(text, x, y, size, color, align = 'left', maxWidth = undefined) {
    this.pen.font = `400 ${size}px "Jersey 15",monospace`;
    this.pen.textAlign = align;
    this.pen.lineJoin = 'round';
    this.pen.lineWidth = 5;
    this.pen.strokeStyle = '#140c1c';
    this.pen.strokeText(text, x, y, maxWidth);
    this.pen.fillStyle = color;
    this.pen.fillText(text, x, y, maxWidth);
  }

  measureText(text, size) {
    this.pen.font = `400 ${size}px "Jersey 15",monospace`;
    return this.pen.measureText(text).width;
  }

  // One of the dark boxes at the left and right.
  drawPanel(left, width) {
    const top = 15;
    const height = 183;
    const border = 3;
    this.pen.fillStyle = 'rgba(20,12,28,.86)';
    this.pen.fillRect(left, top, width, height);
    this.pen.fillStyle = settings.look.borderColor;
    this.pen.fillRect(left, top, width, border);
    this.pen.fillRect(left, top + height - border, width, border);
    this.pen.fillRect(left, top, border, height);
    this.pen.fillRect(left + width - border, top, border, height);
  }

  // A bar that fills up. "amount" is 0 when empty and 1 when full.
  drawProgressBar(left, top, width, amount, color) {
    this.pen.fillStyle = '#0f0a16';
    this.pen.fillRect(left, top, width, 12);
    const filledWidth = Math.round(((width - 6) * limitNumber(amount, 0, 1)) / 3) * 3;
    this.pen.fillStyle = color;
    this.pen.fillRect(left + 3, top + 3, filledWidth, 6);
  }

  /* ----- [X2] PanelView: the whole screen, in order ----- */

  // Copy the finished world onto the screen, then add all the text on top.
  drawScreen(finishedWorld) {
    this.pen.clearRect(0, 0, SCREEN_WIDTH, SCREEN_HEIGHT);
    this.pen.drawImage(finishedWorld, 0, 0);
    if (settings.background !== 'off') {
      this.pen.fillStyle = '#140c1c';
      this.pen.fillRect(0, 0, SCREEN_WIDTH, 3);
    }
    this.drawHeroNames(game.getHeroesFromLeftToRight());
    this.drawPetName();
    game.floatingTexts.forEach((floatingText) => this.drawFloatingText(floatingText));
    this.drawLeftPanel();
    this.drawRightPanel();
    this.drawBanner();
    if (game.isPaused) {
      this.drawText('Paused', SCREEN_WIDTH / 2, 120, 48, COLORS.gold, 'center');
    }
  }

  /* ----- [X3] PanelView: names and floating numbers ----- */

  // Names are on three rows. A name moves up a row only when it would touch another.
  drawHeroNames(heroes) {
    const rowHeights = [88, 67, 46];
    const rowEnds = [-99, -99, -99]; // where the last name in each row ends
    for (const hero of heroes) {
      const name = hero.isStreamer ? settings.playerName : hero.name;
      const halfWidth = this.measureText(name, 22) / 2 + 7;
      const centerX = hero.xPosition * PIXEL_SIZE;
      let row = rowEnds.findIndex((end) => centerX - halfWidth > end);
      if (row < 0) {
        row = rowEnds.indexOf(Math.min(...rowEnds)); // no free row, so use the best one
      }
      rowEnds[row] = centerX + halfWidth;

      // Tall characters need their name a bit higher.
      const extraHeight = (GROUND_Y - 31 - gameWorldView.getHealthBarTop(hero)) * PIXEL_SIZE;
      const y = Math.max(44 - row * 3, rowHeights[row] - extraHeight);
      let color = COLORS.white;
      if (hero.isStreamer) {
        color = COLORS.gold;
      } else if (hero.isSubscriber) {
        color = COLORS.purple;
      }
      this.drawText(name, centerX, y, 22, color, 'center', 170);
    }
  }

  // The pet's name keeps clear of the last hero and the left panel.
  drawPetName() {
    const halfWidth = this.measureText(settings.petName, 20) / 2;
    const lastHeroX = game.lastHeroX * PIXEL_SIZE;
    let x = game.pet.xPosition * PIXEL_SIZE;
    const distanceToHero = lastHeroX - x;
    if (distanceToHero > 0 && distanceToHero < 140) {
      x = Math.min(x, lastHeroX - 28 - halfWidth);
    }
    x = Math.max(x, 284 + halfWidth);
    this.drawText(settings.petName, x, 138, 20, '#ffb37a', 'center', 150);
  }

  drawFloatingText(floatingText) {
    const { text, age, color, isDamageNumber, xPosition } = floatingText;
    const startY = isDamageNumber ? 124 : 58;
    const riseDistance = isDamageNumber ? 26 : 10;
    const y = startY - Math.min(1, age * 3) * riseDistance;
    this.pen.globalAlpha = limitNumber((1.1 - age) * 3, 0, 1); // fade out at the end
    this.drawText(text, xPosition * PIXEL_SIZE, y, isDamageNumber ? 28 : 22, color, 'center');
    this.pen.globalAlpha = 1;
  }

  /* ----- [X4] PanelView: the left and right panels ----- */

  drawLeftPanel() {
    this.drawPanel(12, 264);
    this.drawText(
      settings.getAreaName(game.regionNumber),
      28,
      48,
      31,
      settings.look.headingColor,
      'left',
      232,
    );
    this.drawText(`Stage ${game.stageNumber} of ${STAGES_PER_AREA}`, 28, 75, 23, COLORS.white);
    const finishedWaves = game.waveNumber + (game.phase === 'rest' ? 1 : 0);
    const stageProgress = game.stageNumber - 1 + finishedWaves / WAVES_PER_STAGE;
    this.drawProgressBar(28, 85, 232, stageProgress / STAGES_PER_AREA, COLORS.gold);

    const villageText = `${settings.getVillageName()} level ${game.village.level}`;
    this.drawText(villageText, 28, 130, 23, COLORS.white, 'left', 232);
    this.drawProgressBar(28, 140, 232, game.village.gold / game.village.getGoldNeeded(), COLORS.green);
    this.drawText('!give 20 feeds the poor', 28, 180, 20, '#cfc4e2');
  }

  drawRightPanel() {
    this.drawPanel(1644, 264);
    if (game.waitingLine.isFull()) {
      const message = game.waitingLine.getLimit() > 0 ? 'The line is full' : 'The party is full';
      this.drawText(message, 1660, 48, 31, COLORS.orange);
    } else {
      this.drawText('Join the party', 1660, 48, 31, settings.look.headingColor);
    }

    let howToJoin = 'Type !join';
    if (settings.joinMethod !== 'free') {
      howToJoin = `${Number(settings.pointCost || 0).toLocaleString('en-US')} points`;
      if (settings.joinMethod === 'both') {
        howToJoin += ' or !join';
      }
    }
    this.drawText(howToJoin, 1660, 75, 23, COLORS.white);

    const heroCount = game.getActiveHeroes().length;
    const waitingCount = game.waitingLine.viewers.length;
    let partyText = `Party ${heroCount} of ${MAX_PARTY_SIZE}`;
    let lineText = heroCount < MAX_PARTY_SIZE ? 'Room for more' : 'Line is open';
    if (waitingCount > 0) {
      partyText += `, line ${waitingCount}`;
      lineText = `Next: ${game.waitingLine.viewers[0].name}`;
    }
    this.drawText(partyText, 1660, 111, 23, COLORS.white);
    this.drawText(lineText, 1660, 138, 21, '#cfc4e2', 'left', 236);
    this.drawText(this.chooseTipOrNews(), 1660, 179, 20, COLORS.gold, 'left', 236);
  }

  // Show the latest news for 5 seconds. Otherwise show a tip, and change it every 7 seconds.
  chooseTipOrNews() {
    const latestNews = game.news[0];
    if (latestNews && game.time - latestNews.time < 5) {
      return latestNews.text;
    }
    const tips = [
      'Type !sword, !bow or !steal',
      'Type !buy weapon or !buy armor',
      'Fall, and you keep your loot',
      'Type !me to see your gear',
    ];
    const topHero = game.findTopHero();
    if (topHero) {
      tips.push(`Top hero: ${topHero.name}, level ${topHero.level}`);
    }
    return tips[Math.floor(game.time / 7) % tips.length];
  }

  /* ----- [X5] PanelView: the message at the top ----- */

  drawBanner() {
    const banner = game.currentBanner;
    if (!banner || game.time >= banner.endTime) {
      return;
    }
    // Fade in at the start and fade out at the end.
    const timeFromEdge = Math.min(game.time - banner.startTime, banner.endTime - game.time);
    this.pen.globalAlpha = limitNumber(timeFromEdge * 6, 0, 1);
    const width = Math.min(720, this.measureText(banner.text, 28) + 44);
    const centerX = SCREEN_WIDTH / 2;
    this.pen.fillStyle = 'rgba(20,12,28,.9)';
    this.pen.fillRect(centerX - width / 2, 5, width, 33);
    this.pen.fillStyle = banner.color;
    this.pen.fillRect(centerX - width / 2, 5, 6, 33);
    this.drawText(banner.text, centerX + 3, 30, 28, banner.color, 'center', width - 30);
    this.pen.globalAlpha = 1;
  }
}
