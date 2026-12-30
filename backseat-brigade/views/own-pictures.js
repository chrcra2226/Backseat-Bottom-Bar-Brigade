/* =====================================================================
   OWN PICTURES                                    views/own-pictures.js

   WHAT THIS FILE IS FOR
   Pictures that the streamer adds from their computer, and making one
   still picture walk and fight.

   IN THIS FILE  (press Ctrl+F and search for a code, such as [O2])
     [O1]  How pictures are stored
     [O2]  OwnPictureLibrary: finding and preparing pictures
     [O3]  OwnPictureLibrary: cutting, resizing and coloring
     [O4]  OwnPictureLibrary: reading a file
     [O5]  Lists of weapons and poses
     [O6]  PictureAnimator: making all 20 poses
     [O7]  PictureAnimator: finding legs and hands
     [O8]  PictureAnimator: drawing one pose
     [O9]  PictureAnimator: weapons and effects

   This is the most difficult file, so save it for last.

   RELATED FILES
     views/setup-page.js   the menus for own pictures
     views/game-world.js   shows the finished pictures in the game
   ===================================================================== */

/* ----- [O1] How pictures are stored -----
   A picture inside the computer is a long list of numbers. Each pixel uses
   four of them: red, green, blue and "alpha". Alpha says how solid the pixel
   is, from 0 (see-through) to 255 (solid).
   "await" means: this takes a moment, so wait for it to finish. */

const MOST_ANIMATION_FRAMES = 12;

/* ----- [O2] OwnPictureLibrary: finding and preparing pictures ----- */

class OwnPictureLibrary {
  constructor() {
    this.readyPictures = {}; // pictures that are ready to draw, by card id
    this.finishedRedCopies = new WeakMap(); // so each red copy is only made once
  }

  // Give back the streamer's own picture for a card, or null if they use a ready-made model.
  getPicture(cardId) {
    const usesOwnPicture = settings.look[cardId] === 'own' && settings.look.ownPictures[cardId];
    return (usesOwnPicture && this.readyPictures[cardId]) || null;
  }

  // Prepare every picture the streamer has chosen. If one fails, use a ready-made model.
  async prepareAllPictures() {
    for (const card of LOOK_CARDS) {
      if (settings.look[card.id] === 'own' && !this.readyPictures[card.id]) {
        try {
          await this.preparePicture(card.id);
        } catch (error) {
          settings.look[card.id] = READY_MADE_PARTIES.ranger.look[card.id];
        }
      }
    }
  }

  // Get one of the streamer's pictures ready to use in the game.
  async preparePicture(cardId) {
    const choices = settings.look.ownPictures[cardId];
    if (!choices) {
      return;
    }
    const picture = await loadPicture(choices.imageData);
    if (cardId.startsWith('area')) {
      this.readyPictures[cardId] = this.prepareSceneryPicture(picture, choices);
    } else {
      this.readyPictures[cardId] = this.prepareCharacterPicture(picture, choices, cardId);
    }
  }

  prepareSceneryPicture(picture, choices) {
    const stripWidth = STRIP_WIDTH * PIXEL_SIZE;
    const stripHeight = STRIP_HEIGHT * PIXEL_SIZE;
    const pictureWidth = picture.naturalWidth;
    const pictureHeight = picture.naturalHeight;
    // Which part of a tall picture to show: 1 is the bottom and 0 is the top.
    const visiblePart = choices.visiblePart === undefined ? 1 : choices.visiblePart;
    const widthAtStripHeight = Math.max(1, Math.round((pictureWidth * stripHeight) / pictureHeight));
    const isStill = Boolean(choices.keepStill) || widthAtStripHeight < 8;

    if (isStill) {
      // Make the picture just large enough to cover the whole strip.
      const canvas = createCanvas(stripWidth, stripHeight);
      const scale = Math.max(stripWidth / pictureWidth, stripHeight / pictureHeight);
      const width = pictureWidth * scale;
      const height = pictureHeight * scale;
      const left = (stripWidth - width) / 2;
      const top = (stripHeight - height) * visiblePart;
      canvas.getContext('2d').drawImage(picture, left, top, width, height);
      return { canvas: canvas, isStill: true };
    }

    // Draw it once normally and once mirrored, so the ends always match when it scrolls.
    const width = Math.max(widthAtStripHeight, 960);
    const height = (width * pictureHeight) / pictureWidth;
    const top = (stripHeight - height) * visiblePart;
    const canvas = createCanvas(width * 2, stripHeight);
    const pen = canvas.getContext('2d');
    pen.drawImage(picture, 0, top, width, height);
    pen.translate(width * 2, 0);
    pen.scale(-1, 1); // everything drawn after this is mirrored
    pen.drawImage(picture, 0, top, width, height);
    return { canvas: canvas, isStill: false };
  }

  prepareCharacterPicture(picture, choices, cardId) {
    // Cut a sprite sheet into separate frames. A normal picture has just one.
    const frameCount = Math.max(1, choices.frameCount || 1);
    const frameWidth = Math.floor(picture.naturalWidth / frameCount);
    const frameHeight = picture.naturalHeight;
    const cutFrames = [];
    for (let frame = 0; frame < frameCount; frame++) {
      const canvas = createCanvas(frameWidth, frameHeight);
      const pen = canvas.getContext('2d', { willReadFrequently: true });
      const left = frame * frameWidth;
      pen.drawImage(picture, left, 0, frameWidth, frameHeight, 0, 0, frameWidth, frameHeight);
      if (choices.removeBackground) {
        this.removePlainBackground(canvas);
      }
      cutFrames.push(canvas);
    }

    const area = this.findPaintedArea(cutFrames);
    const size = this.chooseDrawnSize(area, choices, cardId);

    // Redraw every frame at the size used in the game.
    const frames = [];
    const redFrames = [];
    for (const cutFrame of cutFrames) {
      const scale = (size.height * PIXEL_SIZE) / area.height;
      const canvas = choices.pixelate
        ? createCanvas(size.width, size.height)
        : createCanvas(area.width * scale, area.height * scale);
      const pen = canvas.getContext('2d');
      pen.imageSmoothingQuality = 'high';
      const isSmallPixelArt = !choices.pixelate && area.height <= 72 && scale > 1;
      if (isSmallPixelArt) {
        pen.imageSmoothingEnabled = false; // keep the pixels sharp
      }
      if (choices.turnAround) {
        pen.translate(canvas.width, 0);
        pen.scale(-1, 1);
      }
      pen.drawImage(
        cutFrame,
        area.left,
        area.top,
        area.width,
        area.height,
        0,
        0,
        canvas.width,
        canvas.height,
      );
      frames.push(canvas);
      redFrames.push(this.createRedCopy(canvas));
    }

    const animations = {
      isOwnPicture: true,
      frames: frames,
      redFrames: redFrames,
      width: size.width,
      height: size.height,
      isPixelated: Boolean(choices.pixelate),
      isAnimated: Boolean(choices.isAnimated),
      movement: null,
      foundLegs: false,
      poses: null,
    };
    // One still picture is brought to life by PictureAnimator.
    if (frameCount === 1 && cardId !== 'treasure') {
      const animator = new PictureAnimator(frames[0], cardId, choices);
      animations.movement = animator.movement;
      animations.foundLegs = animator.foundLegs;
      animations.poses = animator.createPoses();
    }
    return animations;
  }

  /* ----- [O3] OwnPictureLibrary: cutting, resizing and coloring ----- */

  // Remove a plain background, like the paint bucket tool in a drawing program.
  // It starts at the edges and spreads inward for as long as the color matches.
  removePlainBackground(canvas) {
    const width = canvas.width;
    const height = canvas.height;
    const pen = canvas.getContext('2d');
    const image = pen.getImageData(0, 0, width, height);
    const numbers = image.data;

    // If the corners are already see-through, there is nothing to remove.
    const cornerPixels = [0, width - 1, (height - 1) * width, height * width - 1];
    const solidCorners = cornerPixels.filter((pixel) => numbers[pixel * 4 + 3] > 200);
    if (solidCorners.length < 3) {
      return;
    }

    // The background color is taken from the top left corner.
    const [backgroundRed, backgroundGreen, backgroundBlue] = numbers;
    const alreadyChecked = new Uint8Array(width * height);
    const pixelsToCheck = [];
    for (let x = 0; x < width; x++) {
      pixelsToCheck.push(x, x + (height - 1) * width);
    }
    for (let y = 0; y < height; y++) {
      pixelsToCheck.push(y * width, y * width + width - 1);
    }

    while (pixelsToCheck.length > 0) {
      const pixel = pixelsToCheck.pop();
      if (alreadyChecked[pixel]) {
        continue; // skip to the next one
      }
      alreadyChecked[pixel] = 1;
      const start = pixel * 4;
      const colorDifference =
        Math.abs(numbers[start] - backgroundRed) +
        Math.abs(numbers[start + 1] - backgroundGreen) +
        Math.abs(numbers[start + 2] - backgroundBlue);
      if (numbers[start + 3] > 0 && colorDifference > 66) {
        continue; // this pixel belongs to the character, so stop here
      }
      numbers[start + 3] = 0; // make it see-through

      // Check the neighbors next: left, right, above and below.
      const x = pixel % width;
      if (x > 0) {
        pixelsToCheck.push(pixel - 1);
      }
      if (x < width - 1) {
        pixelsToCheck.push(pixel + 1);
      }
      if (pixel >= width) {
        pixelsToCheck.push(pixel - width);
      }
      if (pixel < width * (height - 1)) {
        pixelsToCheck.push(pixel + width);
      }
    }
    pen.putImageData(image, 0, 0);
  }

  // Find the part of the picture that is not empty, using all frames together.
  findPaintedArea(canvases) {
    const width = canvases[0].width;
    const height = canvases[0].height;
    let left = width;
    let top = height;
    let right = 0;
    let bottom = 0;
    for (const canvas of canvases) {
      const numbers = getPixelNumbers(canvas);
      for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
          const alpha = numbers[(y * width + x) * 4 + 3];
          if (alpha > 24) {
            left = Math.min(left, x);
            right = Math.max(right, x);
            top = Math.min(top, y);
            bottom = Math.max(bottom, y);
          }
        }
      }
    }
    if (right < left) {
      // The picture is completely empty, so use all of it.
      return { left: 0, top: 0, width: width, height: height };
    }
    return { left: left, top: top, width: right - left + 1, height: bottom - top + 1 };
  }

  // Decide how large to draw the character, in the strip's small pixels.
  chooseDrawnSize(area, choices, cardId) {
    const chosenSize = (choices.size || 100) / 100;
    const wantedHeight = limitNumber(findLookCard(cardId).normalHeight * chosenSize, 6, 62);
    // Very wide pictures are made smaller, so they don't cover the others.
    let shrink = 1;
    if (cardId === 'pet') {
      shrink = Math.min(1, (2.2 * area.height) / area.width);
    } else if (cardId !== 'treasure') {
      shrink = Math.min(1, (1.15 * area.height) / area.width);
    }
    const height = Math.max(5, wantedHeight * shrink);
    const width = Math.min((height * area.width) / area.height, 150);
    return { width: width, height: height };
  }

  // Make a copy with a red tint, shown for a moment when the character is hurt.
  createRedCopy(canvas) {
    const copy = createCanvas(canvas.width, canvas.height);
    const pen = copy.getContext('2d');
    pen.drawImage(canvas, 0, 0);
    pen.globalCompositeOperation = 'source-atop'; // only color what is already painted
    pen.fillStyle = 'rgba(255,80,60,.5)';
    pen.fillRect(0, 0, copy.width, copy.height);
    return copy;
  }

  getRedCopy(canvas) {
    if (!this.finishedRedCopies.has(canvas)) {
      this.finishedRedCopies.set(canvas, this.createRedCopy(canvas));
    }
    return this.finishedRedCopies.get(canvas);
  }

  /* ----- [O4] OwnPictureLibrary: reading a file ----- */

  // Add a file to one of the cards. The picture is made smaller and turned into
  // text ("imageData"), so it can be stored inside the settings.
  async addPictureFile(cardId, file) {
    if (file.size > 25000000) {
      throw new Error('That file is over 25 MB. Pick a smaller one.');
    }
    let frames;
    try {
      frames = await this.readPictureFile(file);
    } catch (error) {
      throw new Error("That file isn't a picture this page can read. Use PNG, GIF, WebP or JPG.");
    }

    const ownPictures = settings.look.ownPictures;
    const oldChoices = ownPictures[cardId] || {};
    const firstFrame = frames[0];

    if (cardId.startsWith('area')) {
      const scale = Math.min(1, 2400 / firstFrame.width, 900 / firstFrame.height);
      const canvas = createCanvas(firstFrame.width * scale, firstFrame.height * scale);
      canvas.getContext('2d').drawImage(firstFrame, 0, 0, canvas.width, canvas.height);
      ownPictures[cardId] = {
        keepStill: oldChoices.keepStill || false,
        visiblePart: 1,
        imageData: canvas.toDataURL('image/webp', 0.86),
      };
    } else {
      // Place all frames next to each other in one wide picture.
      const scale = Math.min(1, 240 / firstFrame.height, 4000 / (firstFrame.width * frames.length));
      const width = Math.max(1, Math.round(firstFrame.width * scale));
      const height = Math.max(1, Math.round(firstFrame.height * scale));
      const canvas = createCanvas(width * frames.length, height);
      const pen = canvas.getContext('2d');
      pen.imageSmoothingQuality = 'high';
      frames.forEach((frame, index) => pen.drawImage(frame, index * width, 0, width, height));
      ownPictures[cardId] = {
        size: 100,
        projectileType: 'arrow',
        fightsFromDistance: true,
        ...oldChoices,
        frameCount: frames.length,
        isAnimated: frames.length > 1,
        imageData: canvas.toDataURL('image/webp', 0.92),
      };
    }
    await this.preparePicture(cardId);
    settings.look[cardId] = 'own';
  }

  // Animated files give back several frames. Other pictures give back one.
  async readPictureFile(file) {
    const canBeAnimated = 'ImageDecoder' in window && /gif|webp|png/.test(file.type);
    if (canBeAnimated) {
      try {
        const frames = await this.readAnimatedFile(file);
        if (frames.length > 1) {
          return frames;
        }
      } catch (error) {
        // Not an animated file. Read it as a normal picture below.
      }
    }

    const address = URL.createObjectURL(file);
    try {
      const picture = await loadPicture(address);
      const width = picture.naturalWidth || 512;
      const height = picture.naturalHeight || 512;
      const canvas = createCanvas(width, height);
      canvas.getContext('2d').drawImage(picture, 0, 0, width, height);
      return [canvas];
    } finally {
      URL.revokeObjectURL(address);
    }
  }

  async readAnimatedFile(file) {
    const decoder = new ImageDecoder({ data: await file.arrayBuffer(), type: file.type });
    await decoder.tracks.ready;
    await decoder.completed;
    const framesInFile = decoder.tracks.selectedTrack.frameCount;
    const framesToKeep = Math.min(MOST_ANIMATION_FRAMES, framesInFile);
    const canvases = [];
    if (framesInFile > 1) {
      for (let count = 0; count < framesToKeep; count++) {
        // Spread the chosen frames evenly over the whole animation.
        const frameIndex = Math.floor((count * framesInFile) / framesToKeep);
        const { image } = await decoder.decode({ frameIndex: frameIndex });
        const canvas = createCanvas(image.displayWidth, image.displayHeight);
        canvas.getContext('2d').drawImage(image, 0, 0);
        image.close();
        canvases.push(canvas);
      }
    }
    return canvases;
  }
}

/* ----- [O5] Lists of weapons and poses ----- */

// Weapons that can be added to a picture: the id, then the name in the menu.
const CLOSE_WEAPONS = [
  ['none', 'Nothing extra'],
  ['sword', 'Sword'],
  ['saber', 'Laser sword'],
  ['dagger', 'Dagger'],
  ['mace', 'Mace'],
];
const DISTANCE_WEAPONS = [
  ['none', 'Nothing extra'],
  ['bow', 'Bow'],
  ['blaster', 'Blaster'],
  ['staff', 'Staff'],
];

// A pixel counts as part of the character when it is at least this solid.
const SOLID_ALPHA = 90;

/* A pose is a small list of instructions. Anything left out is 0.
   Most numbers are shares of the character's height, so 0.1 means 10%.
     step        where the legs are in the walk, as an angle
     stance      how far apart the feet are when not walking
     crouch      how far the body moves down
     lean        how far the head moves forward
     up          how high the whole character is off the ground
     wide, tall  stretch the character. 1 is normal
     breath      how far the chest moves down
     hemWave     makes the bottom of a robe wave
     handAngle   which way the weapon points
     reach       how far the hand moves forward
     stringPull  how far a bow is pulled, from 0 to 1
     slash       1 or 2 draws a sword trail
     flash       true draws a flash at the end of a weapon */

// The six moments of a swing with a sword or another close weapon.
const SWING_POSES = [
  { lean: -0.05, handAngle: -0.5, reach: -0.05 },
  { lean: -0.1, handAngle: -1, stance: 0.05, reach: -0.08 },
  { lean: 0.1, handAngle: 0.9, stance: 0.1, crouch: 0.03, reach: 0.07, slash: 1 },
  { lean: 0.13, handAngle: 1.75, stance: 0.12, crouch: 0.045, reach: 0.09, slash: 2 },
  { lean: 0.08, handAngle: 1.5, stance: 0.07, crouch: 0.02, reach: 0.04 },
  { lean: 0.02, handAngle: 0.9 },
];

// The six moments of aiming, shooting and being pushed back a little.
const SHOOTING_POSES = [
  { lean: -0.02, stringPull: 0.5 },
  { lean: -0.045, stringPull: 1, stance: 0.05 },
  { lean: -0.05, stringPull: 1, stance: 0.06, flash: true },
  { lean: -0.11, stance: 0.07, flash: true, reach: -0.05 },
  { lean: -0.06, stance: 0.05, reach: -0.02 },
  { lean: -0.02 },
];

/* ----- [O6] PictureAnimator: making all 20 poses ----- */

// Takes one still picture and makes 20 new ones from it. It cuts the picture
// into thin rows, like slices of bread, and slides the slices sideways.
// Sliding the leg slices makes the character step, and sliding the body
// slices makes it lean.
class PictureAnimator {
  constructor(source, cardId, choices) {
    this.source = source;
    this.choices = choices;
    this.numbers = getPixelNumbers(source);
    this.isPet = cardId === 'pet';
    this.isDistanceFighter = settings.fightsFromDistance(cardId);

    const allowedWeapons = this.isDistanceFighter ? DISTANCE_WEAPONS : CLOSE_WEAPONS;
    const isAllowed = allowedWeapons.some((weapon) => weapon[0] === choices.weapon);
    this.weapon = !this.isPet && isAllowed ? choices.weapon : 'none';

    // Extra room around the picture for weapons and leaning.
    this.sideSpace = Math.ceil(source.height * 0.62);
    this.topSpace = Math.ceil(source.height * 0.4);

    this.legs = null;
    this.foundLegs = false;
    this.movement = this.chooseMovement();
    this.hand = this.findHand(source);
  }

  // Choose how the character moves: 'walk', 'glide', 'hop' or 'still'.
  chooseMovement() {
    const source = this.source;
    const wantedMovement = this.choices.movement || 'auto';
    if (wantedMovement !== 'auto' && wantedMovement !== 'walk') {
      return wantedMovement;
    }
    this.legs = this.findLegs(source, this.isPet);
    this.foundLegs = this.legs !== null && !this.legs.edgeColor;
    if (wantedMovement === 'walk' && !this.legs) {
      this.legs = this.splitTouchingLegs(source, Math.round(source.height * 0.7));
    }
    if (this.legs) {
      return 'walk';
    }
    return source.height / source.width > 1.25 ? 'glide' : 'hop';
  }

  // Draw every pose. Gives back null when the picture should stay in one piece.
  createPoses() {
    if (this.movement === 'still') {
      return null;
    }
    const height = this.source.height;

    const walk = [];
    for (let frame = 0; frame < 8; frame++) {
      walk.push(this.drawPose(this.createMovingPose(this.movement, frame / 8)));
    }

    const idle = [0, 0.5, 1, 0.5].map((breath) => {
      if (this.legs) {
        return this.drawPose({ breath: 0.013 * breath });
      }
      return this.drawPose({ tall: 1 - 0.022 * breath, wide: 1 + 0.012 * breath });
    });

    let attackPoses = SWING_POSES;
    if (this.weapon === 'staff') {
      attackPoses = SHOOTING_POSES.map((pose) => ({ ...pose, handAngle: -pose.lean * 3 }));
    } else if (this.isDistanceFighter) {
      attackPoses = SHOOTING_POSES;
    }

    const kneelingPose = {
      crouch: this.legs ? ((height - this.legs.hipY) / height) * 0.5 : 0.2,
      lean: 0.07,
      stance: 0.07,
      handAngle: this.isDistanceFighter ? 0.25 : 1.35,
    };
    const hurtPose = { lean: -0.1, stance: 0.04, handAngle: -0.3 };

    return {
      walk: walk,
      idle: idle,
      attack: attackPoses.map((pose) => this.drawPose(pose)),
      kneel: this.drawPose(kneelingPose),
      hurt: this.drawPose(hurtPose),
      sideSpace: this.sideSpace,
      topSpace: this.topSpace,
    };
  }

  // One moment of moving forward. "progress" goes from 0 to 1 and then repeats.
  // Sine and cosine turn that into a smooth back-and-forth motion.
  createMovingPose(movement, progress) {
    const angle = progress * Math.PI * 2;
    if (movement === 'walk') {
      return { step: angle, crouch: 0.028 * Math.pow(Math.sin(angle), 2), lean: 0.025 };
    }
    if (movement === 'glide') {
      return { hemWave: angle + 0.01, up: 0.022 + 0.018 * Math.sin(angle), lean: 0.045 };
    }
    // Hopping: squash when landing, and stretch in the air.
    const jumpHeight = Math.abs(Math.sin(angle / 2));
    const isLanding = jumpHeight < 0.15;
    return {
      up: jumpHeight * 0.16,
      wide: 1 + (isLanding ? 0.1 : -0.05 * jumpHeight),
      tall: 1 - (isLanding ? 0.13 : -0.07 * jumpHeight),
      lean: 0.02,
    };
  }

  /* ----- [O7] PictureAnimator: finding legs and hands ----- */

  // Look for legs. The answer tells how many there are, where the hips are,
  // and where to cut between the legs in every row. No legs gives null.
  findLegs(canvas, isPet) {
    const width = canvas.width;
    const height = canvas.height;
    const numbers = getPixelNumbers(canvas);
    const rows = [];
    for (let y = 0; y < height; y++) {
      rows.push(this.findShapesInRow(numbers, width, y));
    }

    // Start near the bottom, at the lowest row that has two or more shapes.
    let bottom = -1;
    for (let y = height - 1; y > height * 0.86; y--) {
      if (rows[y].length > 1) {
        bottom = y;
        break; // stop looking
      }
    }

    if (bottom > 0) {
      // Follow the legs upward until they join together.
      let top = bottom;
      let missedRows = 0;
      for (let y = bottom; y > height * 0.4; y--) {
        if (rows[y].length > 1) {
          top = y;
          missedRows = 0;
        } else {
          missedRows++;
          if (missedRows > Math.max(1, height * 0.02)) {
            break;
          }
        }
      }
      const areLongEnough = bottom - top >= Math.max(2, height * 0.055);
      if (areLongEnough) {
        const legCount = limitNumber(this.findMostCommonCount(rows, top, bottom), 2, isPet ? 4 : 2);
        const hipY = limitNumber(top - (bottom - top) * 0.3, height * 0.42, height * 0.9);
        return {
          count: legCount,
          hipY: Math.round(hipY),
          cuts: this.findCutsBetweenLegs(rows, bottom, legCount),
          edgeColor: null,
        };
      }
    }

    // No gap was found. A narrow lower body may still be two legs that touch.
    if (!isPet && height / width > 1.15) {
      const getRowWidth = (shapes) =>
        shapes.length > 0 ? shapes[shapes.length - 1].right - shapes[0].left + 1 : 0;
      const widestRow = Math.max(...rows.map(getRowWidth));
      let totalWidth = 0;
      let rowCount = 0;
      for (let y = Math.floor(height * 0.76); y < height * 0.92; y++) {
        totalWidth += getRowWidth(rows[y]);
        rowCount++;
      }
      if (totalWidth / rowCount < widestRow * 0.72) {
        return this.splitTouchingLegs(canvas, Math.round(height * 0.7));
      }
    }
    return null;
  }

  // Find the separate shapes in one row of the picture.
  // Two shapes side by side near the bottom are usually two legs.
  findShapesInRow(numbers, width, y) {
    const smallestShape = Math.max(1, width * 0.02);
    const largestGap = Math.max(1, width * 0.02);
    const shapes = [];
    let start = -1; // -1 means we are not inside a shape
    let lastSolidX = -1;
    for (let x = 0; x <= width; x++) {
      const isSolid = x < width && numbers[(y * width + x) * 4 + 3] > SOLID_ALPHA;
      if (isSolid) {
        if (start < 0) {
          start = x;
        }
        lastSolidX = x;
      } else if (start >= 0 && (x - lastSolidX > largestGap || x === width)) {
        if (lastSolidX - start + 1 >= smallestShape) {
          shapes.push({ left: start, right: lastSolidX });
        }
        start = -1;
      }
    }
    if (start >= 0) {
      shapes.push({ left: start, right: lastSolidX });
    }
    return shapes;
  }

  // How many shapes do most rows have? If it's a tie, choose the larger number.
  findMostCommonCount(rows, top, bottom) {
    const tally = {};
    for (let y = top; y <= bottom; y++) {
      const count = rows[y].length;
      tally[count] = (tally[count] || 0) + 1;
    }
    let mostCommon = 0;
    for (const text in tally) {
      const count = Number(text);
      if (mostCommon === 0 || tally[count] >= tally[mostCommon]) {
        mostCommon = count;
      }
    }
    return mostCommon;
  }

  // In every row, find the middle of the widest gaps. That is where one leg ends.
  findCutsBetweenLegs(rows, bottom, legCount) {
    const cuts = [];
    let latestCuts = null;
    for (let y = bottom; y >= 0; y--) {
      const shapes = rows[y];
      if (shapes.length >= legCount) {
        const gaps = [];
        for (let index = 1; index < shapes.length; index++) {
          const left = shapes[index - 1].right;
          const right = shapes[index].left;
          gaps.push({ middle: (left + right) / 2, size: right - left });
        }
        gaps.sort((first, second) => second.size - first.size);
        latestCuts = gaps.slice(0, legCount - 1).map((gap) => gap.middle);
        latestCuts.sort((first, second) => first - second);
      }
      // A row without a clear gap uses the cuts from the row below it.
      cuts[y] = latestCuts;
    }
    const bottomCuts = cuts[bottom] || latestCuts;
    for (let y = 0; y < rows.length; y++) {
      if (!cuts[y] || y > bottom) {
        cuts[y] = bottomCuts;
      }
    }
    return cuts;
  }

  // The legs touch each other. Find the line between them and cut there,
  // so there are always exactly two.
  splitTouchingLegs(canvas, hipY) {
    const width = canvas.width;
    const height = canvas.height;
    const numbers = getPixelNumbers(canvas);
    const firstRow = hipY + Math.floor((height - hipY) * 0.25);
    const lastRow = Math.floor(height * 0.9);

    // Measure how wide the legs are together.
    let farLeft = width;
    let farRight = 0;
    let totalWidth = 0;
    let rowCount = 0;
    for (let y = firstRow; y < lastRow; y++) {
      let left = width;
      let right = -1;
      for (let x = 0; x < width; x++) {
        if (numbers[(y * width + x) * 4 + 3] > SOLID_ALPHA) {
          left = Math.min(left, x);
          right = x;
        }
      }
      if (right >= 0) {
        farLeft = Math.min(farLeft, left);
        farRight = Math.max(farRight, right);
        totalWidth += right - left + 1;
        rowCount++;
      }
    }

    // Something this thin can only be one leg, so it will be drawn twice.
    const isOneThinLeg = rowCount === 0 || totalWidth / rowCount < height * 0.1;
    if (isOneThinLeg) {
      return { count: 1, hipY: hipY, cuts: null, edgeColor: null };
    }

    // The darkest column near the middle is usually the outline between the legs.
    const middle = (farLeft + farRight) / 2;
    const searchDistance = (farRight - farLeft) * 0.24;
    const columns = [];
    for (let x = Math.ceil(middle - searchDistance); x <= middle + searchDistance; x++) {
      let totalBrightness = 0;
      let pixelCount = 0;
      for (let y = firstRow; y < lastRow; y++) {
        const start = (y * width + x) * 4;
        if (numbers[start + 3] > SOLID_ALPHA) {
          // Eyes see green as brighter than red, and red as brighter than blue.
          totalBrightness += numbers[start] * 0.3 + numbers[start + 1] * 0.59 + numbers[start + 2] * 0.11;
        }
        pixelCount++;
      }
      columns.push({ x: x, brightness: totalBrightness / pixelCount });
    }
    let sumOfBrightness = 0;
    let darkest = columns[0];
    const getScore = (column) => column.brightness + Math.abs(column.x - middle) * 0.05;
    for (const column of columns) {
      sumOfBrightness += column.brightness;
      if (getScore(column) < getScore(darkest)) {
        darkest = column;
      }
    }
    const averageBrightness = sumOfBrightness / columns.length;
    const foundLine = darkest.brightness < averageBrightness * 0.8;
    const cutX = foundLine ? darkest.x + 0.5 : middle;

    return {
      count: 2,
      hipY: hipY,
      cuts: new Array(height).fill([cutX]), // the same cut in every row
      edgeColor: this.findDarkestColor(numbers, width, height, hipY),
    };
  }

  // Used to draw an outline along the new edge of each leg.
  findDarkestColor(numbers, width, height, firstRow) {
    let darkest = [26, 16, 32];
    let lowestTotal = 999;
    for (let y = firstRow; y < height; y += 2) {
      for (let x = 0; x < width; x += 2) {
        const start = (y * width + x) * 4;
        const total = numbers[start] + numbers[start + 1] + numbers[start + 2];
        if (numbers[start + 3] > 200 && total < lowestTotal) {
          lowestTotal = total;
          darkest = [numbers[start], numbers[start + 1], numbers[start + 2]];
        }
      }
    }
    return `rgb(${darkest})`;
  }

  // The hand is probably the point farthest forward at chest height.
  findHand(canvas) {
    const width = canvas.width;
    const height = canvas.height;
    const numbers = getPixelNumbers(canvas);
    const findFrontEdge = (y) => {
      for (let x = width - 1; x >= 0; x--) {
        if (numbers[(y * width + x) * 4 + 3] > SOLID_ALPHA) {
          return x;
        }
      }
      return 0;
    };

    const edges = [];
    for (let y = Math.floor(height * 0.41); y < height * 0.66; y++) {
      edges.push({ x: findFrontEdge(y), y: y });
    }
    const farthestX = Math.max(...edges.map((edge) => edge.x));
    const farthestEdges = edges.filter((edge) => edge.x >= farthestX - width * 0.03);
    let totalY = 0;
    for (const edge of farthestEdges) {
      totalY += edge.y;
    }
    const handY = totalY / farthestEdges.length;

    // Too low means we found a wide robe or belly, so guess a normal height.
    if (handY > height * 0.62) {
      const guessedY = height * 0.56;
      return { x: findFrontEdge(Math.floor(guessedY)) - width * 0.05, y: guessedY };
    }
    return { x: farthestX - width * 0.04, y: handY };
  }

  /* ----- [O8] PictureAnimator: drawing one pose ----- */

  drawPose(pose) {
    const { source, legs, sideSpace, topSpace, choices } = this;
    const height = source.height;
    // The new picture has extra room around it for weapons and leaning.
    const canvas = createCanvas(source.width + sideSpace * 2, height + topSpace);
    const pen = canvas.getContext('2d');
    pen.translate(sideSpace, topSpace);
    pen.imageSmoothingEnabled = !choices.pixelate;

    if (legs) {
      this.drawLegs(pen, canvas, pose);
      this.drawBodyAboveLegs(pen, pose);
    } else {
      this.drawWholeBody(pen, pose);
    }

    // Move the hand together with the body.
    const hipY = legs ? legs.hipY : height;
    const crouch = (pose.crouch || 0) * height;
    const howFarUp = 1 - this.hand.y / Math.max(hipY, height * 0.7);
    const hand = {
      x: this.hand.x + (pose.lean || 0) * height * howFarUp + (pose.reach || 0) * height,
      y: this.hand.y + crouch * (legs ? 1 : 0.5) - (pose.up || 0) * height,
    };
    if (this.weapon !== 'none') {
      this.drawWeaponInHand(pen, pose, hand);
    }
    if (pose.slash) {
      this.drawSlash(pen, pose.slash, hand);
    }
    if (pose.flash) {
      this.drawFlash(pen, hand);
    }
    if (choices.pixelate) {
      this.removeSoftEdges(canvas);
    }
    return canvas;
  }

  drawLegs(pen, canvas, pose) {
    const { legs, isPet, sideSpace, topSpace } = this;
    const isWalking = pose.step !== undefined;
    const isStandingStill = !isWalking && !pose.stance;

    if (legs.count === 1 && isStandingStill) {
      this.drawOneLeg(pen, pose, 0, 0, 0);
      return;
    }
    // A single thin leg is drawn twice, once for each side.
    const legCount = legs.count === 1 ? 2 : legs.count;
    const longestStep = isPet ? 0.1 : 0.13;

    const drawLegNumber = (legNumber) => {
      // Every other leg does the opposite, like when people walk.
      const isOtherSide = legNumber % 2 === 1;
      let swing = (pose.stance || 0) * (isOtherSide ? -1 : 1);
      let lift = 0;
      if (isWalking) {
        const angle = pose.step + (isOtherSide ? Math.PI : 0);
        swing = Math.sin(angle) * longestStep;
        lift = Math.max(0, Math.cos(angle)) * 0.2;
      }
      this.drawOneLeg(pen, pose, legs.count === 1 ? 0 : legNumber, swing, lift);
    };
    const darkenWhatIsDrawn = () => {
      pen.globalCompositeOperation = 'source-atop';
      pen.fillStyle = 'rgba(12,6,24,.24)';
      pen.fillRect(-sideSpace, -topSpace, canvas.width, canvas.height);
      pen.globalCompositeOperation = 'source-over'; // back to normal
    };

    // Legs on the first side are drawn in order. Each time, whatever is already
    // there is made darker, so the newest leg stands out in front of it.
    for (let legNumber = 1; legNumber < legCount; legNumber += 2) {
      drawLegNumber(legNumber);
    }
    for (let legNumber = 0; legNumber < legCount; legNumber += 2) {
      darkenWhatIsDrawn();
      drawLegNumber(legNumber);
    }
  }

  // Draw one leg, row by row. Rows near the foot slide farther than rows near the hip.
  drawOneLeg(pen, pose, legNumber, swing, lift) {
    const { source, legs, numbers, choices } = this;
    const width = source.width;
    const height = source.height;
    const crouch = (pose.crouch || 0) * height;
    const legLength = height - legs.hipY;
    const shorten = ((legLength - crouch) / legLength) * (1 - lift);
    let lastDrawnY = -99;

    for (let y = legs.hipY; y < height; y++) {
      const howFarDown = (y - legs.hipY) / legLength; // 0 at the hip, 1 at the foot
      const drawnY = Math.round(legs.hipY + crouch + (y - legs.hipY) * shorten);
      const cuts = legs.cuts && legs.cuts[y];
      const left = cuts && legNumber > 0 ? Math.round(cuts[legNumber - 1]) : 0;
      const right = cuts && legNumber < cuts.length ? Math.round(cuts[legNumber]) : width;
      if (drawnY === lastDrawnY || right <= left) {
        continue;
      }
      lastDrawnY = drawnY;
      const drawnLeft = left + Math.round(swing * howFarDown * height);
      pen.drawImage(source, left, y, right - left, 1, drawnLeft, drawnY, right - left, 1);

      // Legs that were cut apart need a new outline along the cut.
      if (legs.edgeColor && swing && howFarDown > 0.12) {
        const cutX = legNumber > 0 ? left : right - 1;
        if (numbers[(y * width + cutX) * 4 + 3] > SOLID_ALPHA) {
          const lineWidth = choices.pixelate ? 1 : Math.max(1, Math.round(height / 60));
          const lineX = legNumber > 0 ? drawnLeft : drawnLeft + right - left - lineWidth;
          pen.fillStyle = legs.edgeColor;
          pen.fillRect(lineX, drawnY, lineWidth, 1);
        }
      }
    }
  }

  // Everything above the hips. Rows near the head lean the most.
  drawBodyAboveLegs(pen, pose) {
    const { source, legs } = this;
    const width = source.width;
    const height = source.height;
    const lean = (pose.lean || 0) * height;
    const crouch = (pose.crouch || 0) * height;
    const breath = pose.breath || 0;
    for (let y = 0; y < Math.min(height, legs.hipY + 1); y++) {
      const howFarUp = 1 - y / legs.hipY; // 1 at the head, 0 at the hips
      const drawnX = Math.round(lean * howFarUp);
      const drawnY = Math.round(y + crouch + breath * height * howFarUp);
      pen.drawImage(source, 0, y, width, 1, drawnX, drawnY, width, 1);
    }
  }

  // Characters without legs are stretched, squashed or waved as one piece.
  drawWholeBody(pen, pose) {
    const source = this.source;
    const width = source.width;
    const height = source.height;
    const lean = (pose.lean || 0) * height;
    const up = (pose.up || 0) * height;
    const drawnHeight = height * (pose.tall || 1) - (pose.crouch || 0) * height;
    const drawnWidth = width * (pose.wide || 1);
    for (let y = 0; y < drawnHeight; y++) {
      const howFarUp = 1 - y / drawnHeight;
      const sourceY = Math.min(height - 1, Math.floor((y / drawnHeight) * height));
      let wave = 0;
      if (pose.hemWave) {
        wave = Math.sin(pose.hemWave + howFarUp * 4) * height * 0.022 * (1 - howFarUp);
      }
      const drawnX = Math.round((width - drawnWidth) / 2 + lean * howFarUp + wave);
      const drawnY = Math.round(height - drawnHeight + y - up);
      pen.drawImage(source, 0, sourceY, width, 1, drawnX, drawnY, Math.round(drawnWidth), 1);
    }
  }

  // Make every pixel either solid or see-through, for a clean pixel art look.
  removeSoftEdges(canvas) {
    const pen = canvas.getContext('2d');
    const image = pen.getImageData(0, 0, canvas.width, canvas.height);
    for (let index = 3; index < image.data.length; index += 4) {
      image.data[index] = image.data[index] > 110 ? 255 : 0;
    }
    pen.putImageData(image, 0, 0);
  }

  /* ----- [O9] PictureAnimator: weapons and effects ----- */

  drawWeaponInHand(pen, pose, hand) {
    const scale = this.source.height / 30;
    let angle = pose.handAngle;
    if (angle === undefined) {
      if (!this.isDistanceFighter) {
        angle = 0.55;
      } else {
        angle = this.weapon === 'staff' ? 0.12 : 0;
      }
    }
    pen.save(); // remember the pen's position...
    pen.translate(hand.x, hand.y);
    pen.rotate(angle);
    this.drawWeapon(pen, this.weapon, scale, pose.stringPull || 0);
    // A small hand around the handle.
    pen.fillStyle = OUTLINE_COLOR;
    pen.fillRect(-1.7 * scale, -1.7 * scale, 3.4 * scale, 3.4 * scale);
    pen.fillStyle = '#e0ac82';
    pen.fillRect(-1.1 * scale, -1.1 * scale, 2.2 * scale, 2.2 * scale);
    pen.restore(); // ...and go back to it
  }

  // Draw a weapon. The hand is at 0,0 and the weapon points up from there.
  drawWeapon(pen, weapon, scale, stringPull) {
    const paint = (color, left, top, width, height) => {
      pen.fillStyle = color;
      pen.fillRect(left * scale, top * scale, width * scale, height * scale);
    };

    if (weapon === 'sword') {
      paint(OUTLINE_COLOR, -1.6, -15, 3.2, 14);
      paint('#dfe6f2', -0.9, -14.4, 1.8, 13);
      paint('#9aa6bf', 0.2, -14, 0.7, 12);
      paint(OUTLINE_COLOR, -3.4, -2.4, 6.8, 2.4);
      paint('#ffd061', -2.8, -1.9, 5.6, 1.4);
      paint('#6b4423', -0.9, 0, 1.8, 3);
    } else if (weapon === 'saber') {
      paint('rgba(80,220,255,.45)', -2, -16, 4, 15);
      paint('#eafcff', -0.8, -15.4, 1.6, 14);
      paint(OUTLINE_COLOR, -1.4, -1.4, 2.8, 4.6);
      paint('#aab4c8', -0.8, -1, 1.6, 3.8);
    } else if (weapon === 'dagger') {
      paint(OUTLINE_COLOR, -1.4, -8, 2.8, 8);
      paint('#dfe6f2', -0.8, -7.4, 1.6, 7);
      paint(OUTLINE_COLOR, -2.6, -1, 5.2, 1.8);
      paint('#6b4423', -0.8, 0.6, 1.6, 2.4);
    } else if (weapon === 'mace') {
      paint(OUTLINE_COLOR, -1.2, -11, 2.4, 14);
      paint('#7a5232', -0.6, -11, 1.2, 13.4);
      paint(OUTLINE_COLOR, -3.4, -15.4, 6.8, 6.4);
      paint('#8f98ad', -2.7, -14.7, 5.4, 5);
      paint('#c8d0e0', -2.2, -14.2, 2, 1.6);
    } else if (weapon === 'bow') {
      // The curved wood: a thick dark line with a thinner brown one on top.
      pen.lineCap = 'round';
      for (const [color, thickness] of [
        [OUTLINE_COLOR, 2.6],
        ['#a0703c', 1.4],
      ]) {
        pen.strokeStyle = color;
        pen.lineWidth = thickness * scale;
        pen.beginPath();
        pen.arc(-4 * scale, 0, 9 * scale, -1.05, 1.05);
        pen.stroke();
      }
      // The string, pulled back in the middle.
      pen.strokeStyle = '#e8e2d0';
      pen.lineWidth = 0.5 * scale;
      pen.beginPath();
      pen.moveTo(0.5 * scale, -7.8 * scale);
      pen.lineTo((0.5 - stringPull * 5) * scale, 0);
      pen.lineTo(0.5 * scale, 7.8 * scale);
      pen.stroke();
      if (stringPull > 0.2) {
        paint('#e2cb95', 0.5 - stringPull * 5, -0.4, 9, 0.8);
        paint('#fff', 9.5 - stringPull * 5, -0.8, 1.6, 1.6);
      }
    } else if (weapon === 'blaster') {
      paint(OUTLINE_COLOR, -2.4, -2.4, 11, 4);
      paint('#aab4c8', -1.8, -1.8, 9.6, 1.6);
      paint('#5b6884', -1.8, -0.2, 6, 1.2);
      paint('#3fd0ff', 5.4, -1.7, 2, 1.2);
      paint(OUTLINE_COLOR, -1.8, 1, 3.2, 4);
      paint('#5b6884', -1.2, 1, 2, 3.4);
    } else if (weapon === 'staff') {
      paint(OUTLINE_COLOR, -1.2, -14, 2.4, 24);
      paint('#7a5232', -0.6, -14, 1.2, 23.4);
      paint(OUTLINE_COLOR, -2.8, -18.4, 5.6, 5.4);
      paint('#7fa8ff', -2.1, -17.7, 4.2, 4);
      paint('#f0f6ff', -1.4, -17, 1.6, 1.4);
    }
  }

  // The bright curved trail behind a swinging weapon.
  // "stage" is 1 at the start of the swing and 2 at the end.
  drawSlash(pen, stage, hand) {
    const height = this.source.height;
    const radius = height * (0.42 + 0.05 * stage);
    const centerX = hand.x - height * 0.06;
    const centerY = hand.y - height * 0.06;
    const isLaser = this.weapon === 'saber';
    const outerColor = isLaser ? 'rgba(63,208,255,.55)' : 'rgba(255,214,110,.6)';
    const innerColor = isLaser ? '#eafcff' : '#fffbe8';
    const startAngle = stage > 1 ? -0.5 : -1.25;
    const endAngle = stage > 1 ? 1.05 : 0.75;

    // Two crescent shapes: a soft wide one, then a bright thin one.
    for (const [color, thickness, length] of [
      [outerColor, 0.12, 1],
      [innerColor, 0.05, 0.86],
    ]) {
      pen.fillStyle = color;
      pen.globalAlpha = stage > 1 ? 0.55 : 1;
      pen.beginPath();
      pen.arc(centerX, centerY, radius, startAngle * length, endAngle * length);
      pen.arc(
        centerX - radius * thickness * 2,
        centerY,
        radius * (1 - thickness * 0.6),
        endAngle * length,
        startAngle * length,
        true,
      );
      pen.closePath();
      pen.fill();
    }
    pen.globalAlpha = 1;
  }

  // A small burst of light when a laser or magic is fired.
  drawFlash(pen, hand) {
    const colors = { bolt: '#3fd0ff', orb: '#7fa8ff' };
    const color = colors[this.choices.projectileType];
    if (!color) {
      return; // arrows don't flash
    }
    const height = this.source.height;
    const scale = height / 30;
    let x = hand.x + height * 0.32;
    let y = hand.y - height * 0.02;
    if (this.weapon === 'none') {
      x = hand.x + height * 0.12;
    } else if (this.weapon === 'staff') {
      x = hand.x + height * 0.06;
      y = hand.y - height * 0.52;
    }
    for (const [flashColor, size] of [
      [color, 3],
      ['#fff', 1.5],
    ]) {
      const half = size * scale;
      pen.fillStyle = flashColor;
      pen.fillRect(x - half, y - half * 0.5, half * 2, half);
      pen.fillRect(x - half * 0.5, y - half, half, half * 2);
    }
  }
}
