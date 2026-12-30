/* =====================================================================
   PIXEL ART TOOLS                                 views/pixel-art-tools.js

   WHAT THIS FILE IS FOR
   Drawing characters, pets and treasure, one small square ("pixel") at a
   time. No picture files are used.

   IN THIS FILE  (press Ctrl+F and search for a code, such as [A2])
     [A1]  Sizes
     [A2]  Mixing colors
     [A3]  PixelPicture: a sheet to draw on
     [A4]  Colors and stances of a character
     [A5]  CharacterArtist: draws heroes and enemies
     [A6]  PetArtist: draws pets
     [A7]  TreasureArtist: draws treasure

   RELATED FILES
     content/heroes.js              what heroes look like
     content/enemies.js             what enemies look like
     content/pets-and-treasure.js   what pets look like
   ===================================================================== */

/* ----- [A1] Sizes ----- */

// The strip is drawn small and then enlarged 3 times, for chunky pixels.
// The strip is drawn small and then enlarged 3 times, for chunky pixels.
const STRIP_WIDTH = 640;
const STRIP_HEIGHT = 70;
const PIXEL_SIZE = 3;

// The size of the invisible sheet each character is drawn on.
const SPRITE_WIDTH = 56;
const SPRITE_HEIGHT = 46;

// Where the character's feet touch the ground on that sheet.
const FEET_X = 24;
const FEET_Y = 41;

// The dark color drawn around the edge of everything.
const OUTLINE_COLOR = '#1a1020';

/* ----- [A2] Mixing colors -----
   Colors are written as #RRGGBB: two characters each for how much red,
   green and blue to mix. #000000 is black and #ffffff is white. */

// Split a color like '#ff8000' into three numbers: red, green and blue.
function colorToNumbers(color) {
  const red = parseInt(color.slice(1, 3), 16);
  const green = parseInt(color.slice(3, 5), 16);
  const blue = parseInt(color.slice(5, 7), 16);
  return [red, green, blue];
}

// The opposite: turn three numbers back into a color like '#ff8000'.
function numbersToColor(numbers) {
  const parts = numbers.map((number) => Math.round(number).toString(16).padStart(2, '0'));
  return '#' + parts.join('');
}

// Mix two colors. An amount of 0 gives the first color, and 1 gives the second.
function mixColors(firstColor, secondColor, amount) {
  const first = colorToNumbers(firstColor);
  const second = colorToNumbers(secondColor);
  return numbersToColor(first.map((number, index) => number + (second[index] - number) * amount));
}

// Make a color darker (amount below 0) or lighter (amount above 0).
function changeBrightness(color, amount) {
  const darkPurple = '#180a30';
  const warmWhite = '#fff4cd';
  return mixColors(color, amount < 0 ? darkPurple : warmWhite, Math.abs(amount));
}

// Make three shades of one color, for shadow, normal and highlight.
function makeThreeShades(color) {
  return [changeBrightness(color, -0.42), color, changeBrightness(color, 0.3)];
}

// Some viewers use very dark name colors. Make those lighter, so they can be seen.
function lightenDarkColor(color) {
  const [red, green, blue] = colorToNumbers(color);
  const brightness = red * 0.3 + green * 0.59 + blue * 0.11;
  if (brightness >= 85) {
    return color.toLowerCase();
  }
  return mixColors(color, '#ffffff', (85 - brightness) / (255 - brightness));
}

/* ----- [A3] PixelPicture: a sheet to draw on ----- */

// A small picture made of colored pixels.
// "x" counts pixels from the left edge, and "y" counts pixels from the top.
class PixelPicture {
  constructor(width = SPRITE_WIDTH, height = SPRITE_HEIGHT) {
    this.width = width;
    this.height = height;
    // One color for each pixel. "null" means see-through.
    this.pixels = new Array(width * height).fill(null);
  }

  // Color one pixel. Anything outside the picture is ignored.
  paintPixel(x, y, color) {
    x = Math.trunc(x);
    y = Math.trunc(y);
    const isInside = x >= 0 && y >= 0 && x < this.width && y < this.height;
    if (color && isInside) {
      this.pixels[y * this.width + x] = color;
    }
  }

  // Fill in a rectangle.
  paintRectangle(left, top, width, height, color) {
    for (let row = 0; row < height; row++) {
      for (let column = 0; column < width; column++) {
        this.paintPixel(left + column, top + row, color);
      }
    }
  }

  // Draw a straight line from one point to another.
  paintLine(startX, startY, endX, endY, color, thickness = 1) {
    startX = Math.round(startX);
    startY = Math.round(startY);
    endX = Math.round(endX);
    endY = Math.round(endY);
    const distanceX = endX - startX;
    const distanceY = endY - startY;
    const steps = Math.max(Math.abs(distanceX), Math.abs(distanceY)) || 1;
    const isSteep = Math.abs(distanceY) > Math.abs(distanceX);
    for (let step = 0; step <= steps; step++) {
      const x = Math.round(startX + (distanceX * step) / steps);
      const y = Math.round(startY + (distanceY * step) / steps);
      for (let extra = 0; extra < thickness; extra++) {
        if (isSteep) {
          this.paintPixel(x + extra, y, color);
        } else {
          this.paintPixel(x, y + extra, color);
        }
      }
    }
  }

  // Draw a pattern made of letters. Each letter stands for a color in the palette.
  // Letters that are not in the palette, such as dots, are left see-through.
  paintPattern(rows, left, top, palette) {
    rows.forEach((letters, row) => {
      for (let column = 0; column < letters.length; column++) {
        const color = palette[letters[column]];
        if (color) {
          this.paintPixel(left + column, top + row, color);
        }
      }
    });
  }

  // Put a dark edge around everything that has been drawn so far.
  addOutline(color = OUTLINE_COLOR) {
    const originalPixels = this.pixels.slice();
    const isPainted = (x, y) =>
      x >= 0 && y >= 0 && x < this.width && y < this.height && originalPixels[y * this.width + x];
    for (let y = 0; y < this.height; y++) {
      for (let x = 0; x < this.width; x++) {
        const touchesPaint =
          isPainted(x - 1, y) || isPainted(x + 1, y) || isPainted(x, y - 1) || isPainted(x, y + 1);
        if (!isPainted(x, y) && touchesPaint) {
          this.pixels[y * this.width + x] = color;
        }
      }
    }
    return this;
  }

  // Blend a color over the whole picture. Used for the red flash when hurt.
  addTint(tintColor, amount) {
    this.pixels = this.pixels.map((color) => (color ? mixColors(color, tintColor, amount) : color));
    return this;
  }

  // Lay the picture on its side. Used for defeated characters.
  layDown() {
    const lyingPicture = new PixelPicture(this.width, this.height);
    for (let y = 0; y < this.height; y++) {
      for (let x = 0; x < this.width; x++) {
        const color = this.pixels[y * this.width + x];
        if (color) {
          lyingPicture.paintPixel(FEET_X - (y - FEET_Y) - 16, FEET_Y + (x - FEET_X) - 6, color);
        }
      }
    }
    return lyingPicture;
  }

  // Turn the list of pixels into a real picture ("canvas") the browser can show.
  toCanvas() {
    const canvas = document.createElement('canvas');
    canvas.width = this.width;
    canvas.height = this.height;
    const pen = canvas.getContext('2d');
    for (let y = 0; y < this.height; y++) {
      for (let x = 0; x < this.width; x++) {
        const color = this.pixels[y * this.width + x];
        if (color) {
          pen.fillStyle = color;
          pen.fillRect(x, y, 1, 1);
        }
      }
    }
    return canvas;
  }
}

/* ----- [A4] Colors and stances of a character ----- */

// Every head from content/heroes.js and content/enemies.js in one list.
const HEAD_PATTERNS = { ...HERO_HEADS, ...ENEMY_HEADS };

// How far apart the feet are in each of the 6 walking steps.
// Each line: near foot forward, near foot lift, far foot forward, far foot lift, body lift.
const WALKING_STEPS = [
  [3, 0, -3, 0, 0],
  [1, 0, -1, 1, 1],
  [-1, 0, 2, 2, 1],
  [-3, 0, 3, 0, 0],
  [-1, 1, 1, 0, 1],
  [2, 2, -1, 0, 1],
];

// Decide which color each letter in the patterns stands for.
function chooseCharacterColors(appearance) {
  const cloth = makeThreeShades(appearance.cloth);
  const tunic = makeThreeShades(appearance.tunic);
  const hair = makeThreeShades(appearance.hair);
  const skin = makeThreeShades(appearance.skin);
  const boots = makeThreeShades(appearance.boot || '#6b3f24');
  const metal = appearance.metal ? makeThreeShades(appearance.metal) : ['#5d6784', '#a9b4cc', '#eef3ff'];
  const glow = makeThreeShades(appearance.visor || '#5fd8ff');

  // Rosy cheeks are the skin color with less green and blue.
  const [cheekRed, cheekGreen, cheekBlue] = colorToNumbers(changeBrightness(appearance.skin, -0.02));
  const cheek = numbersToColor([cheekRed, cheekGreen * 0.78, cheekBlue * 0.8]);

  const palette = {
    1: cloth[0],
    2: cloth[1],
    3: cloth[2],
    4: hair[0],
    5: hair[1],
    6: hair[2],
    7: skin[0],
    8: skin[1],
    9: skin[2],
    a: tunic[1],
    A: tunic[2],
    d: tunic[0],
    m: metal[0],
    n: metal[1],
    o: metal[2],
    q: glow[0],
    p: glow[1],
    P: glow[2],
    e: '#20122a', // eyes
    w: '#f4efe0', // white
    r: cheek,
    g: '#e0a63a', // gold
    G: '#e0426a', // jewel
    l: appearance.belt || '#4a2a1a',
  };
  return { cloth, tunic, hair, skin, boots, metal, glow, palette };
}

// Work out where the feet and body go for one moment of a movement.
function chooseStance(pose, frame) {
  const stance = { bodyDrop: 0, lean: 0, feet: [2, 0, -2, 0] };
  if (pose === 'idle') {
    // Breathing: the body moves down one pixel and back up.
    stance.bodyDrop = [0, 0, 1, 1][frame % 4];
  }
  if (pose === 'walk') {
    const step = WALKING_STEPS[frame % 6];
    stance.feet = step.slice(0, 4);
    stance.bodyDrop = 1 - step[4];
  }
  if (pose === 'attack') {
    stance.lean = [-1, 0, 2, 1][frame % 4];
    stance.feet = [
      [2, 0, -3, 0],
      [3, 0, -3, 0],
      [5, 0, -4, 0],
      [4, 0, -3, 0],
    ][frame % 4];
    stance.bodyDrop = frame === 2 ? 1 : 0;
  }
  if (pose === 'hurt') {
    stance.lean = -2;
    stance.feet = [2, 0, -3, 0];
  }
  if (pose === 'kneel') {
    stance.bodyDrop = 4;
    stance.feet = [4, 0, -4, 0];
  }
  return stance;
}

/* ----- [A5] CharacterArtist: draws heroes and enemies ----- */

// Draws one character in one moment of a movement.
//   appearance: the colors, head, weapon and extras to use
//   pose:       'idle', 'walk', 'attack', 'hurt' or 'kneel'
//   frame:      which moment of the movement to draw (0, 1, 2 and so on)
class CharacterArtist {
  constructor(appearance, pose, frame) {
    this.picture = new PixelPicture();
    this.appearance = appearance;
    this.pose = pose;
    this.frame = frame;
    this.isAttacking = pose === 'attack';
    this.colors = chooseCharacterColors(appearance);
    this.stance = chooseStance(pose, frame);
    this.bodyX = FEET_X + this.stance.lean;
    this.bodyY = FEET_Y + this.stance.bodyDrop - 1;
  }

  // Things drawn first end up behind things drawn later.
  draw() {
    const [nearFootForward, nearFootLift, farFootForward, farFootLift] = this.stance.feet;
    if (this.appearance.cloak !== false) {
      this.paintCloak();
    }
    this.paintLeg(farFootForward, farFootLift, this.bodyX - 3, true);
    this.paintLeg(nearFootForward, nearFootLift, this.bodyX + 1, false);
    this.paintThingsBehindBody();
    this.paintBodyAndHead();
    this.paintWeaponInFront();
    return this.picture.addOutline(this.appearance.elite ? '#5a1030' : OUTLINE_COLOR);
  }

  // The cloak hangs behind the body and swings while moving.
  paintCloak() {
    const { picture, colors, appearance, pose, frame, bodyX, bodyY } = this;
    let sway = [0, 0, 1, 1][frame % 4];
    if (pose === 'walk') {
      sway = [2, 3, 3, 2, 3, 3][frame % 6];
    } else if (pose === 'attack') {
      sway = [1, 2, 4, 2][frame % 4];
    }
    for (let row = 0; row < 13; row++) {
      const howFarDown = row / 12; // 0 at the shoulders, 1 at the bottom
      const left = bodyX - 5 - Math.round(howFarDown * (1 + sway));
      const width = 5 + Math.round(howFarDown * 2);
      const y = bodyY - 15 + row;
      picture.paintRectangle(left, y, width, 1, colors.cloth[1]);
      picture.paintPixel(left, y, colors.cloth[0]);
      if (row > 3) {
        picture.paintPixel(left + 3, y, colors.cloth[0]);
      }
      if (appearance.trim && row === 12) {
        picture.paintRectangle(left, y, width, 1, '#e0a63a');
      }
    }
  }

  // An arm is a thick line from the shoulder, with a small square for the hand.
  paintArm(shoulderX, shoulderY, handX, handY, sleeveColor, handColor) {
    this.picture.paintLine(shoulderX, shoulderY, handX, handY, sleeveColor, 2);
    this.picture.paintRectangle(handX, handY, 2, 2, handColor);
  }

  // A leg is two lines that meet at the knee, plus a boot.
  paintLeg(footForward, footLift, hipX, isFarLeg) {
    const { picture, colors, appearance, bodyY } = this;
    const footY = FEET_Y - 1 - footLift;
    const kneeX = hipX + Math.round(footForward * 0.5);
    const legTop = bodyY - 6;
    const kneeY = Math.round((legTop + footY - 2) / 2);
    const legColor = isFarLeg ? colors.tunic[0] : changeBrightness(appearance.tunic, -0.55);
    const bootColor = isFarLeg ? colors.boots[0] : colors.boots[1];
    const toeColor = isFarLeg ? colors.boots[0] : colors.boots[2];
    picture.paintLine(hipX, legTop, kneeX, kneeY, legColor, 3);
    picture.paintLine(kneeX, kneeY, hipX + footForward, footY - 3, bootColor, 3);
    picture.paintRectangle(hipX + footForward, footY - 2, 3, 2, bootColor);
    picture.paintRectangle(hipX + footForward, footY, 5, 1, colors.boots[0]);
    picture.paintRectangle(hipX + footForward + 1, footY - 1, 4, 1, toeColor);
  }

  // Bows, blasters, shields and backpacks sit behind the body.
  paintThingsBehindBody() {
    const { picture, colors, appearance, frame, isAttacking, bodyX, bodyY } = this;
    const weapon = appearance.weapon;

    if (weapon === 'bow') {
      this.paintBow();
    }
    if (weapon === 'spear' && appearance.shield) {
      picture.paintRectangle(bodyX - 7, bodyY - 13, 5, 9, colors.tunic[0]);
      picture.paintRectangle(bodyX - 6, bodyY - 13, 4, 8, colors.tunic[1]);
      picture.paintRectangle(bodyX - 5, bodyY - 11, 1, 5, '#f4efe0');
    }
    if (weapon === 'sword' && appearance.shield) {
      const shieldTop = bodyY - (isAttacking ? 12 : 13);
      picture.paintRectangle(bodyX - 7, shieldTop, 5, 8, colors.tunic[0]);
      picture.paintRectangle(bodyX - 6, shieldTop, 4, 8, colors.cloth[1]);
      picture.paintRectangle(bodyX - 5, shieldTop + 2, 2, 4, '#e0a63a');
    }
    if (weapon === 'blaster') {
      const isFiring = isAttacking && frame === 2;
      const gunX = bodyX + (isAttacking ? 9 : 6) + (isFiring ? -2 : 0);
      const gunY = bodyY - (isAttacking ? 12 : 8);
      const handColor = appearance.robot ? colors.metal[1] : colors.skin[1];
      this.paintArm(bodyX + 2, bodyY - 12, gunX - 1, gunY + 1, colors.tunic[0], handColor);
      picture.paintRectangle(gunX, gunY, 7, 2, colors.metal[1]);
      picture.paintRectangle(gunX, gunY, 7, 1, colors.metal[2]);
      picture.paintRectangle(gunX + 1, gunY + 2, 2, 2, colors.metal[0]);
      picture.paintRectangle(gunX + 6, gunY, 2, 1, colors.glow[2]);
      if (isFiring) {
        picture.paintRectangle(gunX + 8, gunY - 1, 3, 3, colors.glow[1]);
        picture.paintRectangle(gunX + 9, gunY, 3, 1, colors.glow[2]);
      }
    }
    if (weapon === 'crossbow') {
      const bowX = bodyX + (isAttacking ? 8 : 6);
      const bowY = bodyY - (isAttacking ? 12 : 8);
      this.paintArm(bodyX + 2, bodyY - 12, bowX - 1, bowY + 1, colors.tunic[0], colors.skin[1]);
      picture.paintRectangle(bowX - 1, bowY, 9, 2, '#7a4a22');
      picture.paintRectangle(bowX - 1, bowY, 9, 1, '#b87a3a');
      picture.paintLine(bowX + 7, bowY - 4, bowX + 7, bowY + 5, colors.metal[1], 1);
      picture.paintLine(bowX + 7, bowY - 4, bowX + 2, bowY, '#e9e2cf');
      picture.paintLine(bowX + 7, bowY + 5, bowX + 2, bowY, '#e9e2cf');
    }
    if (appearance.pack) {
      picture.paintRectangle(bodyX - 9, bodyY - 14, 4, 9, colors.metal[0]);
      picture.paintRectangle(bodyX - 8, bodyY - 14, 3, 8, colors.metal[1]);
      picture.paintRectangle(bodyX - 8, bodyY - 12, 1, 2, colors.glow[1]);
    }
  }

  // A bow, held out in front by the far arm, and a quiver of arrows on the back.
  paintBow() {
    const { picture, colors, frame, isAttacking, bodyX, bodyY } = this;
    const stringPull = isAttacking ? [2, 5, 0, 0][frame % 4] : 0;
    const bowX = bodyX + (isAttacking ? 12 : 7);
    const bowY = bodyY - (isAttacking ? 12 : 9);
    const stringColor = '#e9e2cf';
    this.paintArm(bodyX + 2, bodyY - 12, bowX - 2, bowY, colors.tunic[0], colors.skin[1]);

    // The curved wooden part.
    for (let row = -9; row <= 9; row++) {
      const curve = Math.round((1 - (row * row) / 81) * 4.2);
      picture.paintPixel(bowX + curve - 3, bowY + row, '#7a4a22');
      picture.paintPixel(bowX + curve - 2, bowY + row, Math.abs(row) < 8 ? '#b87a3a' : '#7a4a22');
    }

    // The string is bent while it is pulled back, and straight otherwise.
    if (stringPull) {
      picture.paintLine(bowX - 3, bowY - 9, bowX - 4 - stringPull, bowY, stringColor);
      picture.paintLine(bowX - 4 - stringPull, bowY, bowX - 3, bowY + 9, stringColor);
    } else {
      picture.paintLine(bowX - 3, bowY - 9, bowX - 3, bowY + 9, stringColor);
    }

    // The arrow, until it is let go.
    if (isAttacking && frame < 2) {
      picture.paintLine(bowX - 4 - stringPull, bowY, bowX + 6, bowY, '#d9c08a');
      picture.paintRectangle(bowX + 5, bowY - 1, 2, 3, colors.metal[2]);
    }

    // The quiver.
    picture.paintRectangle(bodyX - 9, bodyY - 19, 3, 9, '#5a321c');
    picture.paintRectangle(bodyX - 9, bodyY - 19, 3, 1, '#8a5a30');
    picture.paintRectangle(bodyX - 9, bodyY - 22, 1, 3, '#f4efe0');
    picture.paintRectangle(bodyX - 7, bodyY - 22, 1, 3, '#e0426a');
  }

  // The chest, the head and small extras such as a beard or scarf.
  paintBodyAndHead() {
    const { picture, colors, appearance, frame, isAttacking, bodyX, bodyY } = this;
    let bodyPattern = BODY_PATTERN;
    if (appearance.suit) {
      bodyPattern = SUIT_PATTERN;
    } else if (appearance.mail) {
      bodyPattern = ARMOR_PATTERN;
    }
    picture.paintPattern(bodyPattern, bodyX - 5, bodyY - 14, colors.palette);

    if (appearance.strap) {
      picture.paintLine(bodyX - 3, bodyY - 13, bodyX + 3, bodyY - 9, '#4a2a1a', 1);
    }

    const headNod = isAttacking && frame === 2 ? 1 : 0;
    picture.paintPattern(HEAD_PATTERNS[appearance.head], bodyX - 7 + headNod, bodyY - 27, colors.palette);

    if (appearance.head === 'hood' && appearance.trim) {
      picture.paintRectangle(bodyX + 5, bodyY - 22, 1, 1, '#e0a63a');
    }
    if (appearance.beard) {
      picture.paintRectangle(bodyX - 1, bodyY - 17, 6, 2, colors.hair[1]);
      picture.paintRectangle(bodyX, bodyY - 15, 4, 1, colors.hair[0]);
      picture.paintRectangle(bodyX + 1, bodyY - 17, 2, 1, colors.skin[0]);
    }
    if (appearance.scarf) {
      picture.paintRectangle(bodyX - 4, bodyY - 15, 8, 2, colors.cloth[2]);
      picture.paintRectangle(bodyX - 4, bodyY - 14, 8, 1, colors.cloth[1]);
    }
  }

  // The near arm and whatever it holds are drawn last, so they are on top.
  paintWeaponInFront() {
    const { picture, colors, appearance, frame, isAttacking, bodyX, bodyY } = this;
    const weapon = appearance.weapon;

    // Finish by drawing the arm that reaches the hand.
    const reachWithArm = (handX, handY, handColor = colors.skin[1]) =>
      this.paintArm(bodyX + 2, bodyY - 13, handX, handY, colors.tunic[2], handColor);

    if (weapon === 'sword' || weapon === 'saber') {
      this.paintSword(reachWithArm);
    } else if (weapon === 'dagger') {
      const bladeColors = appearance.shock ? colors.glow : ['#5d6784', '#a9b4cc', '#eef3ff'];
      const attackHands = [
        [-2, -9],
        [4, -11],
        [12, -11],
        [7, -9],
      ];
      const hand = isAttacking ? attackHands[frame % 4] : [6, -8];
      const handX = bodyX + hand[0];
      const handY = bodyY + hand[1];
      const tipRise = isAttacking ? 0 : 3;
      picture.paintLine(handX + 2, handY, handX + 7, handY - tipRise, bladeColors[2]);
      picture.paintLine(handX + 2, handY + 1, handX + 6, handY + 1 - tipRise, bladeColors[1]);
      picture.paintRectangle(handX + 1, handY - 1, 1, 3, '#e0a63a');
      reachWithArm(handX, handY);
      // Thieves carry a loot sack on their back.
      picture.paintRectangle(bodyX - 10, bodyY - 14, 6, 7, '#b08a50');
      picture.paintRectangle(bodyX - 11, bodyY - 13, 1, 5, '#8a6636');
      picture.paintRectangle(bodyX - 9, bodyY - 15, 4, 1, '#8a6636');
      picture.paintRectangle(bodyX - 9, bodyY - 13, 2, 2, '#d3b076');
    } else if (weapon === 'blaster' || weapon === 'crossbow') {
      const hand = isAttacking ? [6, -11] : [5, -7];
      reachWithArm(bodyX + hand[0], bodyY + hand[1], appearance.robot ? colors.metal[1] : colors.skin[1]);
    } else if (weapon === 'staff') {
      const attackHands = [
        [0, -13],
        [2, -16],
        [9, -13],
        [7, -11],
      ];
      const hand = isAttacking ? attackHands[frame % 4] : [7, -9];
      const handX = bodyX + hand[0];
      const handY = bodyY + hand[1];
      if (isAttacking && frame > 1) {
        picture.paintLine(handX - 7, handY + 5, handX + 8, handY - 4, '#7a4a22', 2);
        picture.paintRectangle(handX + 7, handY - 8, 5, 5, colors.glow[1]);
        picture.paintRectangle(handX + 8, handY - 7, 2, 2, colors.glow[2]);
      } else {
        picture.paintLine(handX + 1, handY + 8, handX + 1, handY - 11, '#7a4a22', 1);
        picture.paintRectangle(handX - 1, handY - 16, 5, 5, colors.glow[1]);
        picture.paintRectangle(handX, handY - 15, 2, 2, colors.glow[2]);
      }
      reachWithArm(handX, handY);
    } else if (weapon === 'bow') {
      const attackHands = [
        [3, -12],
        [1, -12],
        [6, -13],
        [5, -10],
      ];
      const hand = isAttacking ? attackHands[frame % 4] : [4, -7];
      reachWithArm(bodyX + hand[0], bodyY + hand[1]);
    } else if (weapon === 'spear') {
      const attackHands = [
        [-1, -9],
        [-3, -9],
        [8, -10],
        [5, -9],
      ];
      const hand = isAttacking ? attackHands[frame % 4] : [6, -9];
      const handX = bodyX + hand[0];
      const handY = bodyY + hand[1];
      if (isAttacking) {
        picture.paintLine(handX - 9, handY + 1, handX + 12, handY + 1, '#9a6a38', 1);
        picture.paintRectangle(handX + 12, handY, 2, 3, colors.metal[1]);
        picture.paintRectangle(handX + 14, handY + 1, 3, 1, colors.metal[2]);
      } else {
        picture.paintLine(handX + 1, FEET_Y - 1, handX + 1, bodyY - 30, '#9a6a38', 1);
        picture.paintRectangle(handX, bodyY - 33, 3, 3, colors.metal[1]);
        picture.paintPixel(handX + 1, bodyY - 35, colors.metal[2]);
        picture.paintPixel(handX + 1, bodyY - 34, colors.metal[2]);
      }
      reachWithArm(handX, handY, appearance.mail ? colors.metal[1] : colors.skin[1]);
    } else if (weapon === 'mace') {
      const attackHands = [
        [-4, -20],
        [1, -23],
        [11, -11],
        [8, -6],
      ];
      const attackDirections = [
        [-0.7, -0.7],
        [0.2, -1],
        [1, 0.1],
        [0.7, 0.7],
      ];
      const hand = isAttacking ? attackHands[frame % 4] : [6, -10];
      const direction = isAttacking ? attackDirections[frame % 4] : [0.35, -0.93];
      const handX = bodyX + hand[0];
      const handY = bodyY + hand[1];
      picture.paintLine(handX, handY, handX + direction[0] * 8, handY + direction[1] * 8, '#6b3f24', 2);
      const headX = Math.round(handX + direction[0] * 10);
      const headY = Math.round(handY + direction[1] * 10);
      picture.paintRectangle(headX - 2, headY - 2, 5, 5, colors.metal[1]);
      picture.paintRectangle(headX - 1, headY - 3, 3, 7, colors.metal[1]);
      picture.paintRectangle(headX - 3, headY - 1, 7, 3, colors.metal[1]);
      picture.paintRectangle(headX - 1, headY - 2, 2, 2, colors.metal[2]);
      picture.paintRectangle(headX + 1, headY + 1, 2, 2, colors.metal[0]);
      reachWithArm(handX, handY, colors.metal[1]);
    }
  }

  // Swords and laser swords. "direction" is where the blade points:
  // the first number is left or right, and the second is up or down.
  paintSword(reachWithArm) {
    const { picture, colors, appearance, pose, frame, isAttacking, bodyX, bodyY } = this;
    const isLaser = appearance.weapon === 'saber';
    const brightColor = isLaser ? colors.glow[2] : colors.metal[2];
    const darkColor = isLaser ? colors.glow[1] : colors.metal[1];
    const guardColor = isLaser ? colors.metal[0] : '#e0a63a';
    const bladeLength = 12;

    let hand = [6, -9];
    let direction = [0.5, -0.86];
    if (isAttacking) {
      hand = [
        [-4, -19],
        [2, -22],
        [11, -12],
        [8, -7],
      ][frame % 4];
      direction = [
        [-0.75, -0.65],
        [0.25, -1],
        [1, 0.12],
        [0.75, 0.65],
      ][frame % 4];
    } else if (pose === 'walk') {
      hand = [6, -10 + (frame % 3 === 1 ? 1 : 0)];
      direction = [0.55, -0.84];
    } else if (pose === 'kneel') {
      hand = [7, -8];
      direction = [0.05, 1];
    }
    const handX = bodyX + hand[0];
    const handY = bodyY + hand[1];
    const [forwardX, forwardY] = direction;
    // "Sideways" is the forward direction turned a quarter turn.
    const sideX = -forwardY;
    const sideY = forwardX;

    // The blade is two lines side by side, one bright and one darker.
    picture.paintLine(
      handX + forwardX * 2,
      handY + forwardY * 2,
      handX + forwardX * bladeLength,
      handY + forwardY * bladeLength,
      brightColor,
      1,
    );
    picture.paintLine(
      handX + forwardX * 2 + sideX,
      handY + forwardY * 2 + sideY,
      handX + forwardX * (bladeLength - 1) + sideX,
      handY + forwardY * (bladeLength - 1) + sideY,
      darkColor,
      1,
    );
    // The guard is the small bar that protects the hand.
    picture.paintLine(
      handX + forwardX * 2 - sideX * 2,
      handY + forwardY * 2 - sideY * 2,
      handX + forwardX * 2 + sideX * 2.6,
      handY + forwardY * 2 + sideY * 2.6,
      guardColor,
    );
    picture.paintPixel(Math.round(handX - forwardX * 2), Math.round(handY - forwardY * 2), guardColor);
    reachWithArm(handX, handY);
  }
}

// Draw every pose of a character once, so the game can show them quickly later.
function createAnimations(appearance) {
  const drawFrames = (pose, count) => {
    const frames = [];
    for (let frame = 0; frame < count; frame++) {
      frames.push(new CharacterArtist(appearance, pose, frame).draw().toCanvas());
    }
    return frames;
  };
  const withoutWeapon = { ...appearance, weapon: null };
  return {
    idle: drawFrames('idle', 4),
    walk: drawFrames('walk', 6),
    attack: drawFrames('attack', 4),
    hurt: [new CharacterArtist(appearance, 'hurt', 0).draw().addTint('#ff5a4a', 0.45).toCanvas()],
    kneel: [new CharacterArtist(appearance, 'kneel', 0).draw().toCanvas()],
    down: [new CharacterArtist(withoutWeapon, 'idle', 0).draw().layDown().toCanvas()],
  };
}

/* ----- [A6] PetArtist: draws pets ----- */

// How far each of the four legs swings in the 6 running steps.
const RUNNING_LEGS = [
  [4, -3, -3, 4],
  [2, -1, -1, 2],
  [-1, 2, 2, -1],
  [-4, 4, 4, -4],
  [-2, 2, 1, -2],
  [1, -1, -1, 1],
];

// How far the body bounces in the same 6 steps.
const RUNNING_BOUNCE = [0, -1, -1, 0, 1, 0];

class PetArtist {
  constructor(kind, frame, isRunning, isCarryingSack) {
    this.picture = new PixelPicture();
    this.kind = kind;
    this.frame = frame;
    this.isRunning = isRunning;
    this.isCarryingSack = isCarryingSack;
  }

  // Draw one frame of a pet, standing or running, with or without a sack of gold.
  draw() {
    if (this.kind === 'drone') {
      return this.drawDrone();
    }
    if (this.kind === 'robodog') {
      return this.drawRobotDog();
    }

    const look = ANIMAL_LOOKS[this.kind] || ANIMAL_LOOKS.fox;
    const bodyY = FEET_Y - 15 + (this.isRunning ? RUNNING_BOUNCE[this.frame % 6] : 0);
    this.paintPetLegs(look.legPositions, bodyY, look.nearLegColor, look.farLegColor);
    this.picture.paintPattern(
      ANIMAL_PATTERNS[look.pattern],
      FEET_X - 17,
      bodyY - (this.kind === 'drake' ? 0 : 1),
      look.palette,
    );

    if (this.kind === 'drake') {
      this.paintDragonWing(bodyY);
    }

    // Standing pets flick the tip of their tail.
    if (!this.isRunning && this.frame > 1) {
      if (this.kind === 'fox') {
        this.picture.paintRectangle(FEET_X - 16, bodyY + 2, 2, 2, look.palette.w);
      } else if (this.kind !== 'drake') {
        this.picture.paintPixel(FEET_X - 17, bodyY - 1, look.palette.f);
      }
    }
    if (this.isCarryingSack) {
      this.paintSack(FEET_X + 9, bodyY + 8);
    }
    return this.picture.addOutline();
  }

  paintPetLegs(legPositions, bodyY, nearColor, farColor) {
    const legSwings = this.isRunning ? RUNNING_LEGS[this.frame % 6] : [0, 0, 0, 0];
    legPositions.forEach((position, index) => {
      const isNearLeg = index % 2 === 1;
      this.picture.paintLine(
        FEET_X + position,
        bodyY + 10,
        FEET_X + position + legSwings[index],
        FEET_Y - 1,
        isNearLeg ? nearColor : farColor,
        2,
      );
    });
  }

  // The stolen sack of gold, carried in the pet's mouth.
  paintSack(x, y) {
    this.picture.paintRectangle(x, y, 5, 5, '#b08a50');
    this.picture.paintRectangle(x + 1, y - 1, 3, 1, '#8a6636');
    this.picture.paintPixel(x + 1, y + 1, '#d3b076');
  }

  paintDragonWing(bodyY) {
    const wingRise = this.isRunning ? [0, 3, 6, 3, 0, -2][this.frame % 6] : [1, 1, 2, 2][this.frame % 4];
    for (let column = 0; column < 9; column++) {
      const height = Math.max(1, Math.round((9 - column) * 0.9));
      const top = bodyY + 4 - Math.round(wingRise * (1 - column / 14)) - Math.round(column * 0.35);
      this.picture.paintRectangle(FEET_X - 4 - column, top, 1, height, column % 3 ? '#f0a03a' : '#c06a20');
    }
    this.picture.paintLine(FEET_X - 3, bodyY + 4 - wingRise, FEET_X - 13, bodyY + 1 - wingRise, '#8a4a1c', 1);
  }

  drawRobotDog() {
    const darkMetal = '#5d6784';
    const metal = '#a9b4cc';
    const lightMetal = '#eef3ff';
    const greenLight = '#5dffb0';
    const bodyY = FEET_Y - 15 + (this.isRunning ? RUNNING_BOUNCE[this.frame % 6] : 0);
    this.paintPetLegs([-7, -4, 4, 7], bodyY, darkMetal, '#7c88a4');
    // Body
    this.picture.paintRectangle(FEET_X - 9, bodyY + 4, 18, 6, metal);
    this.picture.paintRectangle(FEET_X - 9, bodyY + 4, 18, 1, lightMetal);
    this.picture.paintRectangle(FEET_X - 9, bodyY + 9, 18, 1, darkMetal);
    this.picture.paintRectangle(FEET_X - 3, bodyY + 6, 5, 2, greenLight);
    // Head, nose, eye and ear
    this.picture.paintRectangle(FEET_X + 7, bodyY - 2, 9, 7, metal);
    this.picture.paintRectangle(FEET_X + 7, bodyY - 2, 9, 1, lightMetal);
    this.picture.paintRectangle(FEET_X + 14, bodyY + 1, 4, 3, darkMetal);
    this.picture.paintRectangle(FEET_X + 11, bodyY, 4, 2, '#20283f');
    this.picture.paintRectangle(FEET_X + 12, bodyY, 2, 2, greenLight);
    this.picture.paintRectangle(FEET_X + 8, bodyY - 5, 2, 3, darkMetal);
    // Wagging tail with a light on the end
    const tailWag = this.frame % 2;
    this.picture.paintLine(FEET_X - 10, bodyY + 4, FEET_X - 14, bodyY - 1 + tailWag, darkMetal, 1);
    this.picture.paintRectangle(FEET_X - 15, bodyY - 2 + tailWag, 2, 2, greenLight);
    if (this.isCarryingSack) {
      this.paintSack(FEET_X + 15, bodyY + 4);
    }
    return this.picture.addOutline();
  }

  drawDrone() {
    const darkMetal = '#5d6784';
    const metal = '#a9b4cc';
    const blueLight = '#5fd8ff';
    const top = FEET_Y - 19 + [0, -1, -1, -2, -1, -1][this.frame % 6]; // floats up and down
    const spin = this.frame % 2;
    // Round body
    this.picture.paintRectangle(FEET_X - 6, top + 1, 12, 8, metal);
    this.picture.paintRectangle(FEET_X - 4, top, 8, 10, metal);
    this.picture.paintRectangle(FEET_X - 4, top, 8, 2, '#eef3ff');
    this.picture.paintRectangle(FEET_X - 6, top + 6, 12, 2, darkMetal);
    // Camera eye
    this.picture.paintRectangle(FEET_X, top + 2, 6, 4, '#20283f');
    this.picture.paintRectangle(FEET_X + 2, top + 3, 3, 2, blueLight);
    this.picture.paintRectangle(FEET_X + 3, top + 3, 1, 1, '#eaffff');
    // Arms and spinning propellers
    this.picture.paintRectangle(FEET_X - 11, top + 3, 5, 2, darkMetal);
    this.picture.paintRectangle(FEET_X + 6, top + 3, 4, 2, darkMetal);
    this.picture.paintRectangle(FEET_X - 12, top + 1 + spin, 3, 1, '#cfe6ff');
    this.picture.paintRectangle(FEET_X + 8, top + 1 + spin, 3, 1, '#cfe6ff');
    // Blinking antenna and the glow underneath
    this.picture.paintRectangle(FEET_X - 1, top - 3, 1, 3, darkMetal);
    this.picture.paintRectangle(FEET_X - 2, top - 4, 3, 1, spin ? '#ff7ab0' : blueLight);
    this.picture.paintRectangle(FEET_X - 2, top + 10, 4, 1, blueLight);
    if (this.isCarryingSack) {
      this.picture.paintRectangle(FEET_X - 3, top + 12, 6, 5, '#b08a50');
      this.picture.paintRectangle(FEET_X - 1, top + 11, 2, 1, '#8a6636');
    }
    return this.picture.addOutline();
  }
}

/* ----- [A7] TreasureArtist: draws treasure ----- */

// Treasure is drawn on a wider sheet than characters.
const TREASURE_CENTER_X = 32;
const TREASURE_BOTTOM_Y = 41;
const GOLD_COLOR = '#e0a63a';
const BRIGHT_GOLD_COLOR = '#ffd977';

class TreasureArtist {
  constructor(kind, isBossTreasure, isEmpty) {
    this.picture = new PixelPicture(64, 46);
    this.kind = kind;
    this.isBossTreasure = isBossTreasure;
    this.isEmpty = isEmpty;
  }

  draw() {
    if (this.kind === 'wagon') {
      this.paintWagon();
    } else if (this.kind === 'chest') {
      this.paintChest();
    } else {
      this.paintSupplyPod();
    }
    return this.picture.addOutline().toCanvas();
  }

  paintWagon() {
    const wood = makeThreeShades(this.isBossTreasure ? '#a3243f' : '#8a5a30');
    const cover = makeThreeShades(this.isBossTreasure ? '#a3243f' : '#d8c8a4');

    // The round cloth cover, with a stripe every 10 pixels.
    for (let column = 0; column < 40; column++) {
      const height = Math.round(Math.sqrt(Math.max(0, 1 - Math.pow((column - 19.5) / 21, 2))) * 13);
      let coverColor = cover[1];
      if (column % 10 < 1) {
        coverColor = cover[0];
      } else if (column % 10 < 3) {
        coverColor = cover[2];
      }
      this.picture.paintRectangle(12 + column, 27 - height, 1, height + 1, coverColor);
    }

    // The dark opening, with a pile of gold inside.
    this.picture.paintRectangle(20, 19, 18, 9, '#2a1826');
    if (!this.isEmpty) {
      for (let column = 0; column < 16; column++) {
        const pileHeight = Math.round(5 * Math.sin(((column + 0.5) / 16) * Math.PI));
        const goldColor = column % 3 ? GOLD_COLOR : BRIGHT_GOLD_COLOR;
        this.picture.paintRectangle(21 + column, 28 - pileHeight - 1, 1, 6, goldColor);
      }
    }

    // The wooden sides.
    this.picture.paintRectangle(10, 28, 44, 8, wood[1]);
    this.picture.paintRectangle(10, 28, 44, 1, wood[2]);
    this.picture.paintRectangle(10, 31, 44, 1, wood[0]);
    this.picture.paintRectangle(10, 35, 44, 1, wood[0]);
    for (const postX of [10, 24, 39, 53]) {
      this.picture.paintRectangle(postX, 28, 1, 8, '#4a2a1a');
    }

    // Two wheels: two circles of dots, then the spokes.
    for (const wheelX of [19, 45]) {
      for (let step = 0; step < 64; step++) {
        const angle = (step / 64) * Math.PI * 2;
        for (const radius of [7.4, 6.6]) {
          const dotX = Math.round(wheelX + Math.cos(angle) * radius);
          const dotY = Math.round(34 + Math.sin(angle) * radius);
          this.picture.paintPixel(dotX, dotY, radius > 7 ? '#4a2a1a' : '#8a5a30');
        }
      }
      this.picture.paintRectangle(wheelX - 6, 34, 13, 1, '#8a5a30');
      this.picture.paintRectangle(wheelX, 28, 1, 13, '#8a5a30');
      this.picture.paintRectangle(wheelX - 1, 33, 3, 3, GOLD_COLOR);
    }
    this.picture.paintLine(10, 32, 2, 35, '#6b3f24', 2);
  }

  paintChest() {
    const wood = makeThreeShades(this.isBossTreasure ? '#5a3a7a' : '#8a5a30');

    // The lid: open and flat when empty, or closed and rounded when full.
    if (this.isEmpty) {
      this.picture.paintRectangle(14, 12, 36, 8, wood[0]);
      this.picture.paintRectangle(16, 14, 32, 5, '#2a1826');
      this.picture.paintRectangle(15, 22, 34, 3, '#1a1020');
    } else {
      for (let column = 0; column < 34; column++) {
        const height = Math.round(Math.sqrt(1 - Math.pow((column - 16.5) / 19, 2)) * 10);
        this.picture.paintRectangle(
          15 + column,
          24 - height,
          1,
          height,
          column % 11 < 2 ? GOLD_COLOR : wood[1],
        );
        this.picture.paintPixel(15 + column, 24 - height, wood[2]);
      }
    }

    // The box, its gold bands and the lock.
    this.picture.paintRectangle(14, 24, 36, 16, wood[1]);
    this.picture.paintRectangle(14, 24, 36, 1, wood[2]);
    this.picture.paintRectangle(14, 32, 36, 1, wood[0]);
    this.picture.paintRectangle(14, 39, 36, 1, wood[0]);
    for (const bandX of [14, 24, 38, 47]) {
      this.picture.paintRectangle(bandX, 24, 3, 16, GOLD_COLOR);
    }
    this.picture.paintRectangle(29, 23, 6, 7, GOLD_COLOR);
    this.picture.paintRectangle(31, 26, 2, 3, '#1a1020');

    // Loose coins on the ground.
    if (!this.isEmpty) {
      for (const [coinX, coinY] of [
        [8, 38],
        [11, 39],
        [52, 38],
        [55, 39],
        [50, 36],
      ]) {
        this.picture.paintRectangle(coinX, coinY, 3, 2, GOLD_COLOR);
        this.picture.paintPixel(coinX, coinY, '#ffe9a0');
      }
    }
  }

  paintSupplyPod() {
    const metal = makeThreeShades(this.isBossTreasure ? '#7a4a9a' : '#7c88a4');
    const lightColor = this.isBossTreasure ? '#ff5a8a' : '#5fd8ff';

    // The metal box.
    this.picture.paintRectangle(12, 14, 40, 20, metal[1]);
    this.picture.paintRectangle(14, 12, 36, 2, metal[2]);
    this.picture.paintRectangle(12, 14, 40, 1, metal[2]);
    this.picture.paintRectangle(12, 33, 40, 2, metal[0]);
    this.picture.paintRectangle(12, 14, 3, 20, metal[0]);
    this.picture.paintRectangle(49, 14, 3, 20, metal[0]);

    // The window, with gold bars inside.
    this.picture.paintRectangle(22, 17, 20, 12, '#1c2236');
    if (!this.isEmpty) {
      for (let bar = 0; bar < 5; bar++) {
        const shorter = (bar % 2) * 2;
        const barColor = bar % 2 ? GOLD_COLOR : BRIGHT_GOLD_COLOR;
        this.picture.paintRectangle(24 + bar * 3.4, 20 + shorter, 2, 7 - shorter, barColor);
      }
    }

    // Lights and feet.
    this.picture.paintRectangle(22, 17, 20, 1, lightColor);
    this.picture.paintRectangle(22, 28, 20, 1, lightColor);
    this.picture.paintRectangle(16, 20, 3, 3, lightColor);
    this.picture.paintRectangle(45, 20, 3, 3, lightColor);
    this.picture.paintRectangle(18, 36, 8, 2, metal[0]);
    this.picture.paintRectangle(38, 36, 8, 2, metal[0]);
    this.picture.paintRectangle(19, 38, 6, 1, lightColor);
    this.picture.paintRectangle(39, 38, 6, 1, lightColor);
  }
}
