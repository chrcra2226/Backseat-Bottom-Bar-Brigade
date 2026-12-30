/* =====================================================================
   SETUP PAGE                                      views/setup-page.js

   WHAT THIS FILE IS FOR
   Showing things on the setup page. What happens after a click is in
   controllers/setup-page-buttons.js.

   IN THIS FILE  (press Ctrl+F and search for a code, such as [V2])
     [V1]  SetupPageView: settings and messages
     [V2]  LookCardsView: the three ready-made parties
     [V3]  LookCardsView: the 13 cards
     [V4]  LookCardsView: extra choices for own pictures
     [V5]  LookCardsView: names and colors
     [V6]  LookCardsView: the moving pictures on the cards

   RELATED FILES
     index.html                          the boxes and buttons themselves
     controllers/setup-page-buttons.js   what each button does
     models/streamer-settings.js         the list of cards
   ===================================================================== */

/* ----- [V1] SetupPageView: settings and messages ----- */

class SetupPageView {
  // Fill in the boxes with the current settings.
  showSettings() {
    getElement('channel').value = settings.channel;
    getElement('join-method').value = settings.joinMethod;
    getElement('line-limit').value = settings.lineLimit;
    getElement('point-cost').value = settings.pointCost;
    getElement('background').value = settings.background;
    getElement('player-name').value = settings.playerName;
    getElement('pet-name').value = settings.petName;
    getElement('sound-volume').value = settings.soundVolume;
    getElement('sign-in-help').hidden = !twitchAccount.isAvailable();
    getElement('version-text').textContent = 'Version ' + GAME_VERSION;
  }

  showRewardStatus() {
    const usesPoints = settings.joinMethod !== 'free';
    getElement('reward-section').style.opacity = usesPoints ? 1 : 0.45;
    const status = getElement('reward-status');
    if (settings.rewardId) {
      status.className = 'status good';
      status.textContent = 'Reward found. Anyone who redeems it joins.';
    } else {
      status.className = 'status';
      status.textContent =
        'Waiting for someone to redeem it. The first redemption that says sword, bow, steal or join links it for good.';
    }
  }

  // "mood" is 'good', 'bad' or nothing, and changes the color of the message.
  showConnectionStatus(message, mood = '') {
    const element = getElement('connection-status');
    element.textContent = message;
    element.className = 'status ' + mood;
  }

  showPendingRestore() {
    const restore = settings.pendingRestore;
    getElement('backup-ready-box').hidden = !restore;
    if (!restore) {
      return;
    }
    let text =
      `Ready: ${describeHeroCount(restore.save)}, village level ${restore.save.village.level}, ` +
      `from ${describeTime(restore.madeAt)}. Now save your OBS file and select it in OBS. ` +
      'It replaces the progress there once.';
    const isOtherChannel =
      settings.channel && restore.channel && restore.channel.toLowerCase() !== settings.channel.toLowerCase();
    if (isOtherChannel) {
      text += ` This backup came from ${restore.channel}, and it will load into ${settings.channel}.`;
    }
    getElement('backup-ready-text').textContent = text;
    getElement('backup-look-button').hidden = !restore.settings;
  }
}

/* ----- [V2] LookCardsView: the three ready-made parties ----- */

// The "Your look" section. The cards are made by code instead of being typed
// into index.html, because all 13 of them work in the same way.
class LookCardsView {
  constructor() {
    this.cardParts = {}; // the pieces of each card that change later
    this.lastCardDrawTime = 0;
  }

  // Make the whole "Your look" section.
  createLookSection() {
    for (const partyId in READY_MADE_PARTIES) {
      const canvas = createCanvas(300, 110);
      const button = createElement(
        'button',
        {
          type: 'button',
          id: 'party-' + partyId,
          onclick: () => setupPageController.useReadyMadeParty(partyId),
        },
        canvas,
        READY_MADE_PARTIES[partyId].label,
      );
      getElement('party-buttons').append(button);
      this.drawPartyPreview(canvas, partyId);
    }
    for (const card of LOOK_CARDS) {
      this.createCard(card);
    }
    this.createNameBoxes();
    this.updateNameBoxes();
    this.highlightChosenParty();
  }

  // A party's button is highlighted only when every single choice matches it.
  highlightChosenParty() {
    for (const partyId in READY_MADE_PARTIES) {
      const look = READY_MADE_PARTIES[partyId].look;
      const isChosen = LOOK_CARDS.every((card) => settings.look[card.id] === look[card.id]);
      getElement('party-' + partyId).setAttribute('aria-pressed', isChosen);
    }
  }

  // Draw the small picture on a party's button.
  drawPartyPreview(canvas, partyId) {
    const pen = canvas.getContext('2d');
    const look = READY_MADE_PARTIES[partyId].look;
    pen.imageSmoothingEnabled = false;
    for (const layer of createScenery(look.area1)) {
      pen.drawImage(layer, 120, 0, 200, 70, 0, 0, 300, 105);
    }
    const drawEnlarged = (picture, x, scale) => {
      pen.drawImage(
        picture,
        x - FEET_X * scale,
        100 - FEET_Y * scale,
        SPRITE_WIDTH * scale,
        SPRITE_HEIGHT * scale,
      );
    };
    const drawTeamMember = (fightStyle, x) => {
      const animations = createAnimations(
        artworkLibrary.createExampleAppearance(TEAMS[look[fightStyle]], fightStyle),
      );
      drawEnlarged(animations.idle[0], x, 1.6);
    };
    drawEnlarged(new PetArtist(look.pet, 0, false, false).draw().toCanvas(), 34, 1.5);
    drawTeamMember('bow', 95);
    drawTeamMember('steal', 145);
    drawTeamMember('sword', 195);
    drawEnlarged(createAnimations(MAIN_CHARACTERS[look.main].appearance).idle[0], 250, 1.6);
  }

  /* ----- [V3] LookCardsView: the 13 cards ----- */

  createCard(card) {
    const isScenery = card.group === 'scenery';
    const canvas = isScenery ? createCanvas(320, 70) : createCanvas(192, 132);
    const extraChoices = createElement('div');
    const errorMessage = createElement('p', { className: 'error', role: 'status' });

    // The button that opens the computer's file window. It is hidden, because
    // other buttons open it.
    const filePicker = createElement('input', { type: 'file', accept: 'image/*', hidden: true });
    filePicker.onchange = () => {
      const file = filePicker.files[0];
      filePicker.value = ''; // so the same file can be picked again
      if (file) {
        setupPageController.useFileForCard(card, file);
      }
    };

    const menu = createMenu(
      'choice-' + card.id,
      this.getCardOptions(card),
      settings.look[card.id],
      (choice) => setupPageController.chooseModel(card, choice),
    );
    menu.setAttribute('aria-label', card.title);

    const box = createElement(
      'div',
      { className: 'card' },
      canvas,
      createElement('b', {}, card.title),
      menu,
      extraChoices,
      filePicker,
      errorMessage,
    );
    // Files can also be dropped onto the card.
    box.ondragover = (event) => event.preventDefault();
    box.ondrop = (event) => {
      event.preventDefault();
      const file = event.dataTransfer.files[0];
      if (file) {
        setupPageController.useFileForCard(card, file);
      }
    };

    this.cardParts[card.id] = { canvas, menu, extraChoices, filePicker, errorMessage };
    getElement('cards-' + card.group).append(box);
    this.updateCard(card);
  }

  // Get the menu for a card, such as [['fox', 'Fox'], ['cat', 'Cat']].
  getCardOptions(card) {
    const options = [];
    for (const id in card.choices) {
      const choice = card.choices[id];
      const isEnemyCard = card.choices === ENEMY_GROUPS;
      options.push([id, isEnemyCard ? choice.names[card.id] : choice.label]);
    }
    options.push(['own', 'My own picture']);
    return options;
  }

  updateCard(card) {
    const { menu, extraChoices, filePicker } = this.cardParts[card.id];
    const picture = settings.look.ownPictures[card.id];
    menu.value = settings.look[card.id];
    extraChoices.replaceChildren(); // remove the old choices
    if (settings.look[card.id] !== 'own' || !picture) {
      return;
    }

    extraChoices.append(
      createElement(
        'button',
        { type: 'button', onclick: () => filePicker.click() },
        'Choose another picture',
      ),
    );
    if (card.group === 'scenery') {
      this.addSceneryChoices(card, picture, extraChoices);
    } else {
      this.addCharacterChoices(card, picture, extraChoices);
    }
  }

  updateAllCards() {
    for (const card of LOOK_CARDS) {
      this.updateCard(card);
    }
    this.updateNameBoxes();
  }

  /* ----- [V4] LookCardsView: extra choices for own pictures ----- */

  // A box to tick. "name" is the setting that it turns on and off.
  createTickBox(card, picture, name, text) {
    const box = createElement('input', { type: 'checkbox', checked: Boolean(picture[name]) });
    box.onchange = () => setupPageController.changePictureChoice(card, name, box.checked);
    return createElement('label', { className: 'tick-box' }, box, text);
  }

  addSceneryChoices(card, picture, container) {
    const partId = card.id + '-visible-part';
    const visiblePart = picture.visiblePart === undefined ? 1 : picture.visiblePart;
    const parts = [
      ['1', 'Bottom'],
      ['0.5', 'Middle'],
      ['0', 'Top'],
    ];
    container.append(
      this.createTickBox(card, picture, 'keepStill', 'Keep it still'),
      createLabel('Show which part', partId),
      createMenu(partId, parts, String(visiblePart), (value) =>
        setupPageController.changePictureChoice(card, 'visiblePart', Number(value)),
      ),
    );
  }

  addCharacterChoices(card, picture, container) {
    const animations = ownPictureLibrary.readyPictures[card.id];
    const isStillPicture = !picture.isAnimated && (picture.frameCount || 1) === 1;

    const sizeId = card.id + '-size';
    const sizeSlider = createElement('input', { id: sizeId, type: 'range', min: 50, max: 180, step: 5 });
    sizeSlider.value = picture.size || 100;
    sizeSlider.oninput = () =>
      setupPageController.changePictureChoice(card, 'size', Number(sizeSlider.value));
    container.append(
      createLabel('Size', sizeId),
      sizeSlider,
      this.createTickBox(card, picture, 'turnAround', 'Turn it around'),
      this.createTickBox(card, picture, 'removeBackground', 'Remove plain background'),
      this.createTickBox(card, picture, 'pixelate', 'Pixelate to match'),
    );

    if (animations && card.id !== 'treasure' && isStillPicture) {
      this.addMovementChoices(card, picture, animations, container);
    }

    if (card.canChooseRange) {
      const rangeId = card.id + '-range';
      const ranges = [
        ['far', 'From a distance'],
        ['close', 'Up close'],
      ];
      const range = picture.fightsFromDistance === false ? 'close' : 'far';
      const rangeMenu = createMenu(rangeId, ranges, range, async (value) => {
        await setupPageController.changePictureChoice(card, 'fightsFromDistance', value === 'far');
        this.updateCard(card); // the list of weapons is different now
      });
      container.append(createLabel('Fights', rangeId), rangeMenu);
    }

    const fightsUpClose = card.canChooseRange && picture.fightsFromDistance === false;
    if (card.canShoot && !fightsUpClose) {
      const shotId = card.id + '-projectile';
      const shots = [
        ['arrow', 'Arrows'],
        ['bolt', 'Lasers'],
        ['orb', 'Magic'],
      ];
      const shotMenu = createMenu(shotId, shots, picture.projectileType || 'arrow', (value) =>
        setupPageController.changePictureChoice(card, 'projectileType', value),
      );
      container.append(createLabel('Shoots', shotId), shotMenu);
    }

    if (!picture.isAnimated) {
      const framesId = card.id + '-frames';
      const framesBox = createElement('input', { id: framesId, type: 'number', min: 1, max: 24 });
      framesBox.value = picture.frameCount || 1;
      framesBox.onchange = () => {
        const frameCount = limitNumber(Math.round(Number(framesBox.value)) || 1, 1, 24);
        framesBox.value = frameCount;
        setupPageController.changePictureChoice(card, 'frameCount', frameCount);
      };
      container.append(createLabel('Frames side by side', framesId), framesBox);
    }
  }

  // "How it moves" and "Add a weapon", for pictures animated by PictureAnimator.
  addMovementChoices(card, picture, animations, container) {
    const movementId = card.id + '-movement';
    const movements = [
      ['auto', 'Automatic'],
      ['walk', 'Walk'],
      ['hop', 'Hop'],
      ['glide', 'Glide'],
      ['still', 'One piece'],
    ];
    const movementMenu = createMenu(movementId, movements, picture.movement || 'auto', async (value) => {
      await setupPageController.changePictureChoice(card, 'movement', value);
      this.updateCard(card); // show the new explanation
    });
    const explanations = {
      walk: animations.foundLegs
        ? 'The game found legs, so it walks.'
        : 'The legs were touching, so the game split them.',
      glide: 'It glides along.',
      hop: 'It hops along.',
      still: 'It bobs along in one piece.',
    };
    container.append(
      createLabel('How it moves', movementId),
      movementMenu,
      createElement('p', { className: 'small-text' }, explanations[animations.movement]),
    );

    if (card.id !== 'pet' && animations.movement !== 'still') {
      const weaponId = card.id + '-weapon';
      const weapons = settings.fightsFromDistance(card.id) ? DISTANCE_WEAPONS : CLOSE_WEAPONS;
      const isInList = weapons.some((weapon) => weapon[0] === picture.weapon);
      const weaponMenu = createMenu(weaponId, weapons, isInList ? picture.weapon : 'none', (value) =>
        setupPageController.changePictureChoice(card, 'weapon', value),
      );
      container.append(createLabel('Add a weapon', weaponId), weaponMenu);
    }
  }

  /* ----- [V5] LookCardsView: names and colors ----- */

  createNameBoxes() {
    const container = getElement('names-and-colors');
    for (const { id, label } of NAME_BOXES) {
      const box = createElement('input', { type: 'text', id: 'name-' + id, maxLength: 18 });
      box.oninput = () => {
        settings.look.customNames[id] = box.value.trim();
        settings.remember();
      };
      container.append(createElement('div', {}, createLabel(label, 'name-' + id), box));
    }
    for (const { id, label } of COLOR_BOXES) {
      const box = createElement('input', { type: 'color', id: 'color-' + id });
      box.oninput = () => {
        settings.look[id] = box.value;
        settings.remember();
      };
      container.append(createElement('div', {}, createLabel(label, 'color-' + id), box));
    }
  }

  // Show the chosen names. An empty box shows the normal name in gray.
  updateNameBoxes() {
    const normalNames = {
      area1: settings.getNormalAreaName(0),
      area2: settings.getNormalAreaName(1),
      area3: settings.getNormalAreaName(2),
      boss: settings.getNormalBossName(),
      village: 'Village',
    };
    for (const { id } of NAME_BOXES) {
      const box = getElement('name-' + id);
      box.value = settings.look.customNames[id] || '';
      box.placeholder = normalNames[id];
    }
    for (const { id } of COLOR_BOXES) {
      getElement('color-' + id).value = settings.look[id];
    }
  }

  /* ----- [V6] LookCardsView: the moving pictures on the cards ----- */

  // "milliseconds" is the browser's clock. There are 1000 in a second.
  drawCardPreviews(milliseconds) {
    if (milliseconds - this.lastCardDrawTime < 90) {
      return; // about 11 times a second is enough here
    }
    this.lastCardDrawTime = milliseconds;
    const seconds = milliseconds / 1000;

    for (const card of LOOK_CARDS) {
      const canvas = this.cardParts[card.id].canvas;
      const pen = canvas.getContext('2d');
      pen.imageSmoothingEnabled = false;
      pen.clearRect(0, 0, canvas.width, canvas.height);
      if (card.group === 'scenery') {
        const areaNumber = Number(card.id.replace('area', '')) - 1;
        gameWorldView.drawArea(pen, areaNumber, seconds * 14);
      } else {
        this.drawCharacterPreview(pen, canvas, card, seconds);
      }
    }
  }

  drawCharacterPreview(pen, canvas, card, seconds) {
    const animations = artworkLibrary.getCardAnimations(card);
    const facesLeft = card.group === 'enemy' && card.id !== 'treasure';
    const centerX = canvas.width / 2;
    const feetY = canvas.height - 12;
    pen.fillStyle = '#2a2340';
    pen.fillRect(0, canvas.height - 14, canvas.width, 14);

    if (animations.poses) {
      const picture = this.choosePreviewPose(animations.poses, card.id === 'pet', seconds);
      const zoom = Math.min(
        3,
        (canvas.height - 34) / animations.height,
        (canvas.width - 50) / animations.width,
      );
      gameWorldView.drawFinishedPose(pen, animations, picture, centerX, feetY, facesLeft, zoom, false);
      return;
    }

    pen.save();
    pen.translate(centerX, feetY);
    if (facesLeft) {
      pen.scale(-1, 1);
    }
    if (animations.isOwnPicture) {
      const zoom = Math.min(
        3,
        (canvas.height - 22) / animations.height,
        (canvas.width - 10) / animations.width,
      );
      const width = animations.width * zoom;
      const height = animations.height * zoom;
      const frame = Math.floor(seconds * 10) % animations.frames.length;
      pen.imageSmoothingEnabled = !animations.isPixelated;
      pen.drawImage(animations.frames[frame], -width / 2, -height, width, height);
    } else {
      let picture = null;
      let zoom = 3;
      let feetX = FEET_X;
      if (card.id === 'treasure') {
        picture = animations.full;
        zoom = 2.5;
        feetX = TREASURE_CENTER_X;
      } else if (card.id === 'pet') {
        picture = animations.run[Math.floor(seconds * 10) % 6];
      } else {
        picture = animations.walk[Math.floor(seconds * 9) % 6];
      }
      pen.drawImage(picture, -feetX * zoom, -FEET_Y * zoom, picture.width * zoom, picture.height * zoom);
    }
    pen.restore();
  }

  // Show off the moves one after another: walk, stand still, then attack twice.
  choosePreviewPose(poses, isPet, seconds) {
    const moment = seconds % 4.6;
    if (moment < 2.2) {
      return poses.walk[Math.floor(seconds * 12) % poses.walk.length];
    }
    if (moment < 3.1 || isPet) {
      return poses.idle[Math.floor(seconds * 4) % poses.idle.length];
    }
    const attackMoment = (moment - 3.1) % 0.75;
    if (attackMoment < ATTACK_SECONDS) {
      return poses.attack[Math.min(5, Math.floor((attackMoment / ATTACK_SECONDS) * 6))];
    }
    return poses.idle[0];
  }
}
