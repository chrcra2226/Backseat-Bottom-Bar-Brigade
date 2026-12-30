/* =====================================================================
   SCENERY                                         content/scenery.js

   WHAT THIS FILE IS FOR
   The nine places the party travels through.

   IN THIS FILE  (press Ctrl+F and search for a code, such as [S2])
     [S1]  How scenery works
     [S2]  Tools for painting, such as trees and roads
     [S3]  Forest, hills and castle      (Ranger party)
     [S4]  Meadow, graveyard and hall    (Medieval party)
     [S5]  Moon, city and starship       (Sci-fi party)
     [S6]  Building a place

   TO ADD A NEW PLACE
   Copy one whole place in [S3], paste it below, and change its id, names,
   start number and colors. It appears in the "Area" menus by itself.

   RELATED FILES
     views/game-world.js   moves the scenery while the party walks
   ===================================================================== */

/* ----- [S1] How scenery works -----
   Each place is made of 4 pictures stacked on top of each other:
     1. the sky           (does not move)
     2. things far away   (move slowly)
     3. things nearby     (move faster)
     4. the ground        (moves fastest)
   Moving them at different speeds makes the world look deep.

   "random()" gives a number from 0 up to 1. It comes from a list that is the
   same every time, so the forest always looks the same.
   "layer.paint(left, top, width, height, color)" fills in one rectangle. */

const SKY_WIDTH = 640;
const SCENERY_WIDTH = 960;

/* ----- [S2] Tools for painting, such as trees and roads ----- */

// One of the 4 pictures. Everything is painted three times, side by side, so
// that something cut off at the right edge carries on at the left edge.
class SceneryLayer {
  constructor(width, moveDown, random) {
    this.canvas = createCanvas(width, STRIP_HEIGHT);
    this.pen = this.canvas.getContext('2d');
    this.width = width;
    this.moveDown = moveDown;
    this.random = random;
  }

  paint(left, top, width, height, color) {
    this.pen.fillStyle = color;
    for (const offset of [-this.width, 0, this.width]) {
      this.pen.fillRect(Math.round(left + offset), Math.round(top + this.moveDown), width, height);
    }
  }

  // A filled circle. "chooseColor" is given -1 at the top, 0 in the middle and 1 at the bottom.
  paintCircle(centerX, centerY, radius, chooseColor) {
    for (let row = -radius; row <= radius; row++) {
      const halfWidth = Math.round(Math.sqrt(radius * radius - row * row));
      this.paint(centerX - halfWidth, centerY + row, halfWidth * 2, 1, chooseColor(row / radius));
    }
  }

  // A leafy tree. Colors: dark leaf, leaf, light leaf, trunk, light trunk.
  paintTree(x, groundY, height, colors) {
    const trunkWidth = Math.round(height * 0.13) + 1;
    this.paint(x - trunkWidth / 2, groundY - height * 0.6, trunkWidth, height * 0.6, colors[3]);
    this.paint(x - trunkWidth / 2, groundY - height * 0.6, 1, height * 0.6, colors[4]);
    // The leaves are nine round clumps...
    for (let clump = 0; clump < 9; clump++) {
      const clumpX = x + (this.random() - 0.5) * height * 0.75;
      const clumpY = groundY - height * (0.52 + this.random() * 0.42);
      const radius = height * (0.13 + this.random() * 0.12);
      for (let row = -radius; row <= radius; row++) {
        const halfWidth = Math.sqrt(radius * radius - row * row);
        let leafColor = colors[0];
        if (row < -radius * 0.35) {
          leafColor = colors[2];
        } else if (row < radius * 0.4) {
          leafColor = colors[1];
        }
        this.paint(clumpX - halfWidth, clumpY + row, halfWidth * 2, 1, leafColor);
      }
    }
    // ...with loose leaves sprinkled on top.
    for (let leaf = 0; leaf < height * 0.7; leaf++) {
      this.paint(
        x + (this.random() - 0.5) * height * 0.8,
        groundY - height * (0.5 + this.random() * 0.45),
        2,
        1,
        this.random() < 0.5 ? colors[2] : colors[0],
      );
    }
  }

  // A pointed tree made of six-pixel-high steps that get wider toward the bottom.
  paintPineTree(x, groundY, height, colors) {
    for (let row = 0; row < height; row++) {
      const step = row % 6;
      const halfWidth = Math.round((step / 6) * 3 + (row / height) * height * 0.27);
      const y = groundY - height + row;
      this.paint(x - halfWidth, y, halfWidth * 2 + 1, 1, colors[step > 3 ? 0 : 1]);
      this.paint(x - halfWidth, y, Math.max(1, halfWidth * 0.5), 1, colors[step > 3 ? 1 : 2]);
    }
  }

  // Grass with a dirt road. Colors: three greens, then three road colors.
  paintGrassyRoad(colors) {
    const width = SCENERY_WIDTH;
    this.paint(0, 46, width, 14, colors[1]);
    this.paint(0, 46, width, 1, colors[2]);
    for (let x = 0; x < width; x += 2) {
      const bladeHeight = Math.trunc(1 + this.random() * 3);
      this.paint(x, 46 - bladeHeight, 1, bladeHeight, this.random() < 0.5 ? colors[1] : colors[2]);
    }
    this.paint(0, 50, width, 7, colors[4]);
    this.paint(0, 50, width, 1, colors[5]);
    this.paint(0, 56, width, 1, colors[3]);
    for (let stone = 0; stone < 150; stone++) {
      this.paint(
        this.random() * width,
        51 + this.random() * 5,
        1 + this.random() * 3,
        1,
        this.random() < 0.5 ? colors[3] : colors[5],
      );
    }
    for (let x = 0; x < width; x += 2) {
      const bladeHeight = Math.trunc(1 + this.random() * 3);
      this.paint(x, 58 - bladeHeight, 1, bladeHeight, this.random() < 0.5 ? colors[0] : colors[1]);
    }
  }

  // A flat floor of large tiles, used indoors and in space.
  paintTiledFloor(colors) {
    const width = SCENERY_WIDTH;
    this.paint(0, 46, width, 14, colors[1]);
    this.paint(0, 46, width, 1, colors[2]);
    this.paint(0, 49, width, 8, colors[4]);
    this.paint(0, 49, width, 1, colors[5]);
    this.paint(0, 57, width, 1, colors[3]);
    this.paint(0, 58, width, 2, colors[0]);
    for (let x = 0; x < width; x += 32) {
      this.paint(x, 49, 1, 8, colors[3]);
      this.paint(x + 1, 50, 1, 6, colors[5]);
    }
    for (let scratch = 0; scratch < 70; scratch++) {
      this.paint(
        this.random() * width,
        51 + this.random() * 5,
        2 + this.random() * 4,
        1,
        this.random() < 0.5 ? colors[3] : colors[5],
      );
    }
  }

  // Low round bushes for the forest and the hills.
  paintBushes(darkColor, lightColor) {
    for (let bush = 0; bush < 26; bush++) {
      const x = this.random() * SCENERY_WIDTH;
      const size = 3 + this.random() * 4;
      for (let row = -size; row <= 0; row++) {
        const halfWidth = Math.sqrt(size * size - row * row) * 1.5;
        this.paint(x - halfWidth, 49 + row, halfWidth * 2, 1, row < -size * 0.5 ? lightColor : darkColor);
      }
    }
  }

  // Stars for the three Robin Hood places.
  paintStars() {
    for (let star = 0; star < 34; star++) {
      this.paint(this.random() * SKY_WIDTH, this.random() * 20, 1, 1, '#d8d0f0');
    }
  }

  paintMoon() {
    const moonX = 430;
    const moonY = 13;
    for (let row = -8; row <= 8; row++) {
      const halfWidth = Math.trunc(Math.sqrt(64 - row * row));
      this.paint(moonX - halfWidth, moonY + row, halfWidth * 2, 1, '#f2ecc8');
    }
    this.paint(moonX - 3, moonY - 3, 3, 2, '#d8cfa4');
    this.paint(moonX + 2, moonY + 1, 2, 2, '#d8cfa4');
    this.paint(moonX - 2, moonY + 4, 2, 1, '#d8cfa4');
  }

  paintTorch(x) {
    this.paint(x, 26, 2, 7, '#5a3a24');
    this.paint(x - 1, 22, 4, 4, '#ffb040');
    this.paint(x, 20, 2, 3, '#ffe080');
  }

  paintWallTorch(x) {
    this.paint(x, 24, 2, 8, '#5a3a24');
    this.paint(x - 1, 20, 4, 4, '#ffb040');
    this.paint(x, 17, 2, 3, '#ffe080');
  }

  paintWindmill(x) {
    this.paint(x - 7, 24, 14, 25, '#e4d8bc');
    this.paint(x - 7, 24, 3, 25, '#c8b894');
    for (let row = 0; row < 8; row++) {
      this.paint(x - row, 16 + row, row * 2 + 1, 1, '#a0503a');
    }
    this.paint(x - 2, 40, 5, 9, '#5a3a24');
    // Four sails, one toward each corner
    for (const [directionX, directionY] of [
      [1, 1],
      [-1, 1],
      [1, -1],
      [-1, -1],
    ]) {
      for (let step = 0; step < 14; step++) {
        this.paint(x + directionX * step, 24 + directionY * step, 2, 2, step % 3 ? '#f4ecd8' : '#8a6a44');
      }
    }
  }

  // A tree with no leaves: a thin, wavy trunk with six branches.
  paintBareTree(x, height, color) {
    for (let row = 0; row < height; row++) {
      this.paint(x + Math.sin(row * 0.2) * 2, 50 - row, Math.max(1, 3 - (row / height) * 2), 1, color);
    }
    for (let branch = 0; branch < 6; branch++) {
      const y = 50 - height * (0.45 + branch * 0.09);
      const direction = branch % 2 ? 1 : -1;
      for (let step = 0; step < height * 0.32; step++) {
        this.paint(x + direction * step, y - step * 0.6, 1, 1, color);
      }
    }
  }

  paintMoonBase(x, size) {
    // The dome
    for (let row = 0; row <= size; row++) {
      const halfWidth = Math.sqrt(size * size - (size - row) * (size - row));
      let domeColor = '#8490b0';
      if (row < size * 0.3) {
        domeColor = '#e4ecfa';
      } else if (row < size * 0.7) {
        domeColor = '#b0bcd4';
      }
      this.paint(x - halfWidth, 49 - size + row, halfWidth * 2, 1, domeColor);
    }
    // Three lit windows
    this.paint(x - 10, 42, 4, 3, '#ffd46a');
    this.paint(x - 2, 42, 4, 3, '#ffd46a');
    this.paint(x + 6, 42, 4, 3, '#ffd46a');
    this.paint(x - size, 48, size * 2, 2, '#5e6880');
    // The radio mast
    this.paint(x + size + 10, 20, 1, 30, '#7c88a4');
    this.paint(x + size + 6, 18, 9, 2, '#b0bcd4');
    this.paint(x + size + 10, 14, 1, 4, '#ff5a5a');
    // The solar panel
    this.paint(x - size - 24, 44, 20, 2, '#7c88a4');
    this.paint(x - size - 24, 46, 2, 4, '#5e6880');
    this.paint(x - size - 8, 46, 2, 4, '#5e6880');
  }

  paintMoonGround() {
    const width = SCENERY_WIDTH;
    this.paint(0, 46, width, 14, '#6a708c');
    this.paint(0, 46, width, 1, '#a4acc8');
    this.paint(0, 50, width, 7, '#7e86a4');
    this.paint(0, 50, width, 1, '#a4acc8');
    this.paint(0, 56, width, 1, '#565c78');
    // Craters
    for (let crater = 0; crater < 40; crater++) {
      const x = this.random() * width;
      const y = 52 + this.random() * 3;
      const size = 3 + this.random() * 6;
      this.paint(x, y, size * 2, 1, '#565c78');
      this.paint(x + 1, y + 1, size * 2 - 2, 1, '#a4acc8');
    }
    // Dust
    for (let speck = 0; speck < 90; speck++) {
      this.paint(
        this.random() * width,
        48 + this.random() * 11,
        1 + this.random() * 2,
        1,
        this.random() < 0.5 ? '#565c78' : '#a4acc8',
      );
    }
  }
}

// Make a "random()" that always gives the same numbers for the same start number.
function createRepeatableRandom(startNumber) {
  let number = startNumber;
  return () => {
    number = (number * 16807) % 2147483647;
    return number / 2147483647;
  };
}

// Make a layer. "drawEverything" is a list of steps that paints on it.
function createLayer(width, moveDown, random, drawEverything) {
  const layer = new SceneryLayer(width, moveDown, random);
  drawEverything(layer);
  return layer.canvas;
}

// A layer of land, which sits 10 pixels lower than the sky.
function createLandLayer(random, drawEverything) {
  return createLayer(SCENERY_WIDTH, 10, random, drawEverything);
}

// A sky that blends through four colors from top to bottom.
function createSky(random, skyColors, drawExtras) {
  return createLayer(SKY_WIDTH, 0, random, (layer) => {
    for (let y = 0; y < 60; y++) {
      const position = (y / 60) * 3;
      const colorNumber = Math.min(2, Math.trunc(position));
      // Rounding to fifths gives visible bands, which suits pixel art.
      const blend = Math.round((position - colorNumber) * 5) / 5;
      layer.paint(0, y, SKY_WIDTH, 1, mixColors(skyColors[colorNumber], skyColors[colorNumber + 1], blend));
    }
    drawExtras(layer);
  });
}

// Every place, by its id.
//   label:        the name in the menus on the setup page
//   areaName:     the name shown in the game
//   startNumber:  change it to put trees and stars in different spots
//   build:        paints the 4 layers in order: sky, far away, nearby, ground
const SCENES = {
  /* ----- [S3] Forest, hills and castle ----- */
  forest: {
    label: 'Moonlit forest',
    areaName: 'Greenwood',
    startNumber: 77,
    build(random) {
      const sky = createSky(random, ['#1b1838', '#2c2a5c', '#4a3f86', '#7a5aa8'], (layer) => {
        layer.paintStars();
        layer.paintMoon();
      });
      const farAway = createLandLayer(random, (layer) => {
        for (let pine = 0; pine < 64; pine++) {
          const x = random() * SCENERY_WIDTH;
          layer.paintPineTree(x, 50, 18 + random() * 16, ['#262650', '#2f3060', '#3a3c72']);
        }
      });
      const nearby = createLandLayer(random, (layer) => {
        for (let pine = 0; pine < 20; pine++) {
          const x = pine * 48 + random() * 30;
          layer.paintPineTree(x, 49, 26 + random() * 14, ['#16283a', '#1e3a46', '#2a5054']);
        }
        for (let tree = 0; tree < 9; tree++) {
          const x = tree * 107 + random() * 50;
          const height = 44 + random() * 12;
          layer.paintTree(x, 49, height, ['#1f3d2c', '#2f5a34', '#4b7f3c', '#2a1c22', '#3d2a2c']);
        }
        layer.paintBushes('#28502e', '#3f7038');
      });
      const ground = createLandLayer(random, (layer) => {
        layer.paintGrassyRoad(['#1c3a26', '#2c5a30', '#58923c', '#4a3240', '#6a4a50', '#8a6460']);
      });
      return [sky, farAway, nearby, ground];
    },
  },

  pass: {
    label: 'Golden hills',
    areaName: 'Merchant Pass',
    startNumber: 108,
    build(random) {
      const sky = createSky(random, ['#20284a', '#38507a', '#6a88a4', '#c0a890'], (layer) => {
        layer.paintStars();
      });
      const farAway = createLandLayer(random, (layer) => {
        // Blue mountains
        for (let mountain = 0; mountain < 26; mountain++) {
          const x = random() * SCENERY_WIDTH;
          const height = 14 + random() * 20;
          for (let row = 0; row < height; row++) {
            layer.paint(
              x - row * 1.6,
              50 - height + row,
              row * 3.2,
              1,
              row < height * 0.3 ? '#7088a0' : '#566c88',
            );
          }
        }
      });
      const nearby = createLandLayer(random, (layer) => {
        // Rocks
        for (let rock = 0; rock < 16; rock++) {
          const x = random() * SCENERY_WIDTH;
          const height = 8 + random() * 14;
          for (let row = 0; row < height; row++) {
            let rockColor = '#655c64';
            if (row < height * 0.35) {
              rockColor = '#a79a8c';
            } else if (row < height * 0.7) {
              rockColor = '#857a78';
            }
            layer.paint(x - row * 0.9 - 3, 49 - height + row, row * 1.8 + 6, 1, rockColor);
          }
        }
        for (let tree = 0; tree < 6; tree++) {
          const x = tree * 160 + random() * 90;
          const height = 34 + random() * 10;
          layer.paintTree(x, 49, height, ['#5a4a28', '#8a6a30', '#b8923e', '#2e2024', '#4a3430']);
        }
        layer.paintBushes('#5e6430', '#8a8a3a');
      });
      const ground = createLandLayer(random, (layer) => {
        layer.paintGrassyRoad(['#4a5028', '#6a7034', '#a0a048', '#6a5444', '#947660', '#b89a78']);
      });
      return [sky, farAway, nearby, ground];
    },
  },

  keep: {
    label: 'Castle wall',
    areaName: "Baron's Keep",
    startNumber: 139,
    build(random) {
      const sky = createSky(random, ['#1c1428', '#33203c', '#5a2c48', '#94485a'], (layer) => {
        layer.paintStars();
        layer.paintMoon();
      });
      const farAway = createLandLayer(random, (layer) => {
        // Dark towers with one lit window each
        for (let x = 0; x < SCENERY_WIDTH; x += 80) {
          layer.paint(x, 16, 62, 34, '#2b1d33');
          layer.paint(x + 62, 24, 18, 26, '#261a2d');
          for (let notch = 0; notch < 62; notch += 8) {
            layer.paint(x + notch, 12, 5, 4, '#2b1d33');
          }
          layer.paint(x + 28, 22, 6, 10, '#d99a4a');
          layer.paint(x + 28, 22, 6, 1, '#1c1428');
        }
      });
      const nearby = createLandLayer(random, (layer) => {
        // The castle wall, brick by brick
        layer.paint(0, 20, SCENERY_WIDTH, 30, '#4a3a4e');
        for (let y = 20; y < 50; y += 5) {
          for (let x = ((y / 5) % 2) * 6; x < SCENERY_WIDTH; x += 12) {
            layer.paint(x, y, 11, 4, random() < 0.25 ? '#5a485c' : '#524256');
            layer.paint(x, y + 4, 12, 1, '#372a3c');
          }
        }
        for (let x = 0; x < SCENERY_WIDTH; x += 12) {
          layer.paint(x, 16, 7, 4, '#524256');
        }
        // Red banners and torches
        for (let x = 50; x < SCENERY_WIDTH; x += 120) {
          layer.paint(x, 20, 12, 20, '#a3243f');
          layer.paint(x + 1, 20, 10, 1, '#d04a60');
          layer.paint(x + 4, 26, 4, 5, '#e0a63a');
          layer.paint(x + 2, 40, 3, 2, '#a3243f');
          layer.paint(x + 7, 40, 3, 2, '#a3243f');
          layer.paintTorch(x + 60);
        }
      });
      const ground = createLandLayer(random, (layer) => {
        layer.paintGrassyRoad(['#2a2030', '#3a2e40', '#54445a', '#382c3c', '#5a4a5c', '#76647a']);
      });
      return [sky, farAway, nearby, ground];
    },
  },

  /* ----- [S4] Meadow, graveyard and hall ----- */
  meadow: {
    label: 'Castle meadow',
    areaName: 'Kingsfield',
    startNumber: 2701776,
    build(random) {
      const sky = createSky(random, ['#3f7fc4', '#6aa8dc', '#a4d0ea', '#e6ecd4'], (layer) => {
        // Nine clouds, each made of five overlapping circles
        for (let cloud = 0; cloud < 9; cloud++) {
          const x = random() * 600;
          const y = 5 + random() * 18;
          for (let puff = 0; puff < 5; puff++) {
            layer.paintCircle(x + puff * 7, y + (puff % 2) * 2, 4 + (puff % 3), (position) =>
              position < 0.2 ? '#ffffff' : '#dcebf4',
            );
          }
        }
      });
      const farAway = createLandLayer(random, (layer) => {
        // Round green hills
        for (let hill = 0; hill < 14; hill++) {
          const x = random() * SCENERY_WIDTH;
          const size = 20 + random() * 26;
          const hillHeight = size * 0.55;
          for (let row = 0; row < hillHeight; row++) {
            const curve = Math.sqrt(1 - Math.pow(1 - row / hillHeight, 2));
            layer.paint(
              x - size * curve * 1.6,
              50 - hillHeight + row,
              size * 3.2 * curve,
              1,
              row < 3 ? '#8fb878' : '#79a56c',
            );
          }
        }
        // Two castles with red roofs
        for (const x of [180, 700]) {
          layer.paint(x, 20, 64, 28, '#8c94ac');
          for (const [towerX, towerHeight] of [
            [-4, 34],
            [26, 42],
            [58, 32],
          ]) {
            layer.paint(x + towerX, 48 - towerHeight, 12, towerHeight, '#9aa2ba');
            layer.paint(x + towerX, 48 - towerHeight, 2, towerHeight, '#b4bccf');
            for (let row = 0; row < 9; row++) {
              layer.paint(x + towerX + 6 - row * 0.8, 39 - towerHeight + row, row * 1.6 + 1, 1, '#b0453f');
            }
          }
          for (let notch = 0; notch < 64; notch += 6) {
            layer.paint(x + notch, 18, 3, 3, '#8c94ac');
          }
          layer.paint(x + 26, 36, 12, 12, '#4a4458');
        }
      });
      const nearby = createLandLayer(random, (layer) => {
        for (let tree = 0; tree < 8; tree++) {
          const x = tree * 120 + random() * 50;
          const height = 30 + random() * 12;
          layer.paintTree(x, 49, height, ['#3a6a34', '#569044', '#86b85a', '#5a3a24', '#7a5232']);
        }
        // A wooden fence
        for (let x = 0; x < SCENERY_WIDTH; x += 9) {
          layer.paint(x, 42, 2, 7, '#c8a878');
          layer.paint(x, 44, 9, 1, '#b08c5c');
          layer.paint(x, 47, 9, 1, '#b08c5c');
        }
        layer.paintWindmill(430);
        // Flowers
        for (let flower = 0; flower < 60; flower++) {
          const x = random() * SCENERY_WIDTH;
          const y = 45 + random() * 4;
          layer.paint(x, y, 1, 1, ['#f0d050', '#e87a8a', '#ffffff'][Math.trunc(random() * 3)]);
        }
      });
      const ground = createLandLayer(random, (layer) => {
        layer.paintGrassyRoad(['#3a6a30', '#4f8a3c', '#8cc058', '#a07c50', '#c09a68', '#dcbc88']);
      });
      return [sky, farAway, nearby, ground];
    },
  },

  crypt: {
    label: 'Haunted graveyard',
    areaName: 'Old Crypt',
    startNumber: 367665,
    build(random) {
      const sky = createSky(random, ['#0c161c', '#14292c', '#25463f', '#4a6e58'], (layer) => {
        for (let star = 0; star < 26; star++) {
          layer.paint(random() * SKY_WIDTH, random() * 18, 1, 1, '#b8d8c8');
        }
        layer.paintCircle(430, 14, 9, () => '#dff0c8');
        layer.paint(426, 11, 3, 2, '#b8cca4');
        layer.paint(432, 16, 2, 2, '#b8cca4');
      });
      const farAway = createLandLayer(random, (layer) => {
        for (let tree = 0; tree < 34; tree++) {
          const x = random() * SCENERY_WIDTH;
          layer.paintBareTree(x, 16 + random() * 20, '#1c3432');
        }
        // Small tombs with pointed roofs
        for (let tomb = 0; tomb < 8; tomb++) {
          const x = random() * SCENERY_WIDTH;
          layer.paint(x, 28, 14, 22, '#1c3432');
          for (let row = 0; row < 8; row++) {
            layer.paint(x + 7 - row, 20 + row, row * 2 + 1, 1, '#1c3432');
          }
        }
      });
      const nearby = createLandLayer(random, (layer) => {
        for (let tree = 0; tree < 9; tree++) {
          const x = tree * 106 + random() * 40;
          layer.paintBareTree(x, 32 + random() * 12, '#101c20');
        }
        // Gravestones, or sometimes a cross
        for (let grave = 0; grave < 30; grave++) {
          const x = random() * SCENERY_WIDTH;
          if (random() < 0.6) {
            layer.paint(x, 40, 8, 10, '#5c6c6c');
            layer.paint(x + 1, 38, 6, 2, '#5c6c6c');
            layer.paint(x, 40, 1, 10, '#7c8e8a');
            layer.paint(x + 2, 42, 4, 1, '#3c4a4c');
            layer.paint(x + 3, 41, 1, 4, '#3c4a4c');
          } else {
            layer.paint(x + 3, 36, 2, 14, '#66787a');
            layer.paint(x, 40, 8, 2, '#66787a');
          }
        }
        // Two large tombs with a green glow inside
        for (const x of [260, 740]) {
          layer.paint(x, 26, 40, 24, '#4a585c');
          for (let row = 0; row < 12; row++) {
            layer.paint(x + 20 - row * 2, 14 + row, row * 4, 1, '#38454a');
          }
          layer.paint(x + 14, 34, 12, 16, '#0c1416');
          layer.paint(x + 16, 38, 8, 12, '#58d88a');
          layer.paint(x + 17, 36, 6, 2, '#9affb8');
          layer.paint(x + 2, 26, 4, 24, '#6c7c7e');
          layer.paint(x + 34, 26, 4, 24, '#6c7c7e');
        }
        // An iron fence
        for (let x = 0; x < SCENERY_WIDTH; x += 7) {
          layer.paint(x, 43, 1, 7, '#1a2628');
          layer.paint(x - 1, 42, 3, 1, '#1a2628');
          layer.paint(x + 1, 45, 6, 1, '#1a2628');
        }
      });
      const ground = createLandLayer(random, (layer) => {
        layer.paintGrassyRoad(['#1a2e28', '#28443a', '#4a7a5a', '#38403e', '#525c56', '#6e7a70']);
      });
      return [sky, farAway, nearby, ground];
    },
  },

  throne: {
    label: 'Throne hall',
    areaName: 'Throne Hall',
    startNumber: 2832973,
    build(random) {
      // Indoors, so the "sky" is a brick wall.
      const wall = createLayer(SKY_WIDTH, 0, random, (layer) => {
        layer.paint(0, 0, SKY_WIDTH, 60, '#2c2438');
        for (let y = 0; y < 60; y += 6) {
          for (let x = ((y / 6) % 2) * 8; x < SKY_WIDTH; x += 16) {
            layer.paint(x, y, 15, 5, random() < 0.2 ? '#382e46' : '#322940');
          }
        }
      });
      const farAway = createLandLayer(random, (layer) => {
        // Colored glass windows
        for (let x = 30; x < SCENERY_WIDTH; x += 120) {
          layer.paint(x, -4, 26, 44, '#1a1424');
          layer.paint(x + 2, -2, 22, 40, '#3a5aa8');
          layer.paint(x + 2, -2, 10, 18, '#b0453f');
          layer.paint(x + 14, -2, 10, 18, '#e0a63a');
          layer.paint(x + 2, 20, 10, 18, '#3a9a6a');
          layer.paint(x + 14, 20, 10, 18, '#7a4ab0');
          layer.paint(x + 12, -2, 2, 40, '#1a1424');
          layer.paint(x + 2, 17, 22, 2, '#1a1424');
          layer.paintCircle(x + 13, 18, 5, () => '#ffe9a0');
        }
      });
      const nearby = createLandLayer(random, (layer) => {
        for (let x = 0; x < SCENERY_WIDTH; x += 120) {
          // A stone pillar
          layer.paint(x - 2, -10, 16, 60, '#6a6078');
          layer.paint(x - 2, -10, 4, 60, '#8a8098');
          layer.paint(x + 10, -10, 4, 60, '#4e465c');
          layer.paint(x - 5, 44, 22, 6, '#7a7088');
          layer.paint(x - 5, 44, 22, 1, '#a098ae');
          // A red and gold banner that ends in a point
          layer.paint(x + 60, 4, 18, 30, '#8a2440');
          layer.paint(x + 60, 4, 18, 2, '#e0a63a');
          layer.paint(x + 66, 12, 6, 8, '#e0a63a');
          for (let row = 0; row < 9; row++) {
            layer.paint(x + 60 + row, 34 + row * 0.5, 18 - row * 2, 1, '#8a2440');
          }
          layer.paintWallTorch(x + 26);
          layer.paintWallTorch(x + 100);
        }
        // The throne
        layer.paint(474, 14, 24, 36, '#e0a63a');
        layer.paint(477, 18, 18, 24, '#a32444');
        layer.paint(470, 32, 5, 18, '#e0a63a');
        layer.paint(497, 32, 5, 18, '#e0a63a');
        for (const x of [475, 484, 493]) {
          layer.paint(x, 9, 4, 5, '#ffd977');
        }
      });
      const ground = createLandLayer(random, (layer) => {
        layer.paintTiledFloor(['#2a2236', '#4a4258', '#6e6480', '#8a2034', '#a82c46', '#d8a040']);
        layer.paint(0, 49, SCENERY_WIDTH, 1, '#e0a63a');
        layer.paint(0, 57, SCENERY_WIDTH, 1, '#e0a63a');
      });
      return [wall, farAway, nearby, ground];
    },
  },

  /* ----- [S5] Moon, city and starship ----- */
  moon: {
    label: 'Moon base',
    areaName: 'Moon Base',
    startNumber: 55718,
    build(random) {
      const sky = createSky(random, ['#05060f', '#080a18', '#0e1226', '#1a2040'], (layer) => {
        for (let star = 0; star < 130; star++) {
          const x = random() * SKY_WIDTH;
          const y = random() * 56;
          layer.paint(x, y, 1, 1, random() < 0.2 ? '#9fd8ff' : '#e8ecff');
        }
        // Planet Earth, with green land and white ice on top
        layer.paintCircle(440, 22, 15, (position) => {
          if (position < -0.3) {
            return '#7fc4f0';
          }
          return position < 0.4 ? '#4a90d8' : '#2a5aa0';
        });
        for (const [landX, landY, landWidth] of [
          [430, 16, 9],
          [444, 22, 12],
          [434, 28, 8],
        ]) {
          layer.paint(landX, landY, landWidth, 3, '#5fae6a');
          layer.paint(landX + 2, landY - 1, landWidth - 4, 1, '#7cc884');
        }
        layer.paint(430, 12, 12, 1, '#ffffff');
      });
      const farAway = createLandLayer(random, (layer) => {
        // Gray mountains
        for (let mountain = 0; mountain < 20; mountain++) {
          const x = random() * SCENERY_WIDTH;
          const height = 8 + random() * 18;
          for (let row = 0; row < height; row++) {
            layer.paint(
              x - row * 1.5,
              50 - height + row,
              row * 3,
              1,
              row < height * 0.35 ? '#8088a4' : '#5e6480',
            );
          }
        }
      });
      const nearby = createLandLayer(random, (layer) => {
        for (let base = 0; base < 6; base++) {
          layer.paintMoonBase(70 + base * 160, 16 + random() * 7);
        }
        // Loose rocks
        for (let rock = 0; rock < 24; rock++) {
          const x = random() * SCENERY_WIDTH;
          const size = 2 + random() * 4;
          layer.paint(x, 49 - size * 0.6, size * 2, size, '#6a708c');
          layer.paint(x, 49 - size * 0.6, size * 2, 1, '#949cb8');
        }
      });
      const ground = createLandLayer(random, (layer) => layer.paintMoonGround());
      return [sky, farAway, nearby, ground];
    },
  },

  city: {
    label: 'Neon city',
    areaName: 'Neon City',
    startNumber: 52040,
    build(random) {
      const neonColors = ['#ff4fa0', '#4fe0ff', '#ffd04a', '#8a6aff', '#5dffb0'];
      const sky = createSky(random, ['#0c0820', '#1c1040', '#4a1a68', '#a03a80'], (layer) => {
        for (let star = 0; star < 30; star++) {
          layer.paint(random() * SKY_WIDTH, random() * 16, 1, 1, '#d8c8ff');
        }
      });
      const farAway = createLandLayer(random, (layer) => {
        // Distant buildings with tiny lit windows
        let x = 0;
        while (x < SCENERY_WIDTH) {
          const height = 20 + random() * 28;
          const width = Math.trunc(14 + random() * 10);
          layer.paint(x, 50 - height, width, height, '#231648');
          for (let windowY = 52 - height; windowY < 48; windowY += 3) {
            for (let windowX = 2; windowX < width - 2; windowX += 3) {
              if (random() < 0.45) {
                layer.paint(x + windowX, windowY, 1, 1, random() < 0.5 ? '#ffd48a' : '#8ac8ff');
              }
            }
          }
          x = Math.trunc(x + (18 + random() * 12));
        }
      });
      const nearby = createLandLayer(random, (layer) => {
        // Close buildings with big windows, a shop sign and an upright neon light
        for (let x = 0; x < SCENERY_WIDTH; x += 64) {
          const height = 34 + random() * 16;
          const width = Math.trunc(40 + random() * 16);
          const signColor = neonColors[Math.trunc(random() * 5)];
          const lightColor = neonColors[Math.trunc(random() * 5)];
          layer.paint(x, 50 - height, width, height, '#17102e');
          layer.paint(x, 50 - height, width, 1, '#3a2a68');
          layer.paint(x, 50 - height, 1, height, '#2c2050');
          for (let windowY = 54 - height; windowY < 36; windowY += 5) {
            for (let windowX = 4; windowX < width - 4; windowX += 5) {
              if (random() < 0.6) {
                layer.paint(x + windowX, windowY, 3, 2, random() < 0.6 ? '#3a5a8a' : '#ffce7a');
              }
            }
          }
          layer.paint(x + 4, 38, width - 8, 5, signColor);
          layer.paint(x + 5, 39, width - 10, 3, '#1a1030');
          for (let letterX = 7; letterX < width - 9; letterX += 4) {
            layer.paint(x + letterX, 40, 2, 1, signColor);
          }
          layer.paint(x + width, 18, 3, 16, lightColor);
          layer.paint(x + width + 1, 19, 1, 14, '#fff');
          layer.paint(x + 8, 45, 8, 5, '#ffce7a');
          layer.paint(x + width - 12, 45, 6, 5, lightColor);
        }
      });
      const ground = createLandLayer(random, (layer) => {
        layer.paintTiledFloor(['#0e0a1e', '#241a40', '#4fe0ff', '#1a1432', '#2c2348', '#ff4fa0']);
        for (let x = 0; x < SCENERY_WIDTH; x += 40) {
          layer.paint(x, 53, 18, 1, '#ffd04a');
        }
      });
      return [sky, farAway, nearby, ground];
    },
  },

  ship: {
    label: 'Starship deck',
    areaName: 'Star Cruiser',
    startNumber: 57393,
    build(random) {
      const sky = createSky(random, ['#04050d', '#080a1c', '#10143a', '#241a58'], (layer) => {
        for (let star = 0; star < 150; star++) {
          const x = random() * SKY_WIDTH;
          const y = random() * 60;
          layer.paint(x, y, 1, 1, random() < 0.25 ? '#ffc8a0' : '#e4ecff');
        }
        // Purple space clouds
        for (let cloud = 0; cloud < 30; cloud++) {
          layer.paint(random() * SKY_WIDTH, 20 + random() * 14, 6 + random() * 20, 1, '#3a2a7a');
        }
        // A striped planet with a ring
        layer.paintCircle(250, 26, 13, (position) => {
          if (position < -0.2) {
            return '#f0a868';
          }
          return position < 0.3 ? '#c87848' : '#8a4a38';
        });
        layer.paint(232, 26, 36, 2, '#e8d0a0');
      });
      // Nothing floats between the ship's windows and the stars.
      const farAway = createLandLayer(random, () => {});
      const nearby = createLandLayer(random, (layer) => {
        // The ship's walls, above and below a long window
        layer.paint(0, -10, SCENERY_WIDTH, 16, '#3c4664');
        layer.paint(0, 5, SCENERY_WIDTH, 1, '#6c7ca4');
        layer.paint(0, 32, SCENERY_WIDTH, 18, '#3c4664');
        layer.paint(0, 32, SCENERY_WIDTH, 1, '#6c7ca4');
        for (let x = 0; x < SCENERY_WIDTH; x += 96) {
          // A metal post with a light in it
          layer.paint(x, -10, 14, 60, '#4c5878');
          layer.paint(x, -10, 2, 60, '#7c8cb0');
          layer.paint(x + 12, -10, 2, 60, '#2c3450');
          layer.paint(x + 5, 8, 4, 18, '#5fe0ff');
          layer.paint(x + 6, 8, 2, 18, '#d8faff');
          // A control panel with colored buttons
          layer.paint(x + 22, 37, 22, 8, '#242c44');
          for (let button = 0; button < 6; button++) {
            const buttonColor = ['#5dffb0', '#ffb03a', '#ff5a6a', '#5fd8ff'][Math.trunc(random() * 4)];
            layer.paint(x + 24 + button * 3, 39 + (button % 2) * 2, 2, 1, buttonColor);
          }
          // A second panel and the ceiling light
          layer.paint(x + 54, 36, 30, 1, '#5fe0ff');
          layer.paint(x + 54, 40, 30, 6, '#4c5878');
          layer.paint(x + 56, 42, 10, 2, '#242c44');
          layer.paint(x + 30, -4, 40, 3, '#cfeeff');
          layer.paint(x + 14, 4, 82, 1, '#242c44');
        }
      });
      const ground = createLandLayer(random, (layer) => {
        layer.paintTiledFloor(['#1c2236', '#3c4664', '#5fe0ff', '#2c3450', '#4c5878', '#6c7ca4']);
      });
      return [sky, farAway, nearby, ground];
    },
  },
};

/* ----- [S6] Building a place ----- */

function createScenery(sceneId) {
  const scene = SCENES[sceneId];
  return scene.build(createRepeatableRandom(scene.startNumber));
}
