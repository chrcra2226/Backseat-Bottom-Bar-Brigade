/* =====================================================================
   PETS AND TREASURE                               content/pets-and-treasure.js

   WHAT THIS FILE IS FOR
   The pets that follow the party, and the treasure the party tries to win.

   IN THIS FILE  (press Ctrl+F and search for a code, such as [P2])
     [P1]  List of pets
     [P2]  Animal colors and legs
     [P3]  Animal patterns
     [P4]  List of treasure

   RELATED FILES
     views/pixel-art-tools.js   the code that draws pets and treasure
   ===================================================================== */

/* ----- [P1] List of pets ----- */

// The pets a streamer can choose. "name" is the pet's name until they change it.
const PETS = {
  fox: { label: 'Fox', name: 'Fox' },
  hound: { label: 'Hound', name: 'Hound' },
  cat: { label: 'Cat', name: 'Cat' },
  drake: { label: 'Baby dragon', name: 'Ember' },
  robodog: { label: 'Robot dog', name: 'Bolt' },
  drone: { label: 'Hover drone', name: 'Orbit' },
};

/* ----- [P2] Animal colors and legs ----- */

// "pattern" is the name of a drawing in [P3].
// The colors, legs and pattern of each furry or scaly pet.
const ANIMAL_LOOKS = {
  fox: {
    pattern: 'fox',
    palette: { o: '#b04a14', f: '#ee7d2b', w: '#fff1dc', k: '#20122a', e: '#20122a' },
    legPositions: [-7, -4, 3, 6],
    farLegColor: '#54291a',
    nearLegColor: '#3a1c14',
  },
  hound: {
    pattern: 'hound',
    palette: { o: '#4a3428', f: '#a07850', w: '#e4d2b4', k: '#20122a', e: '#20122a' },
    legPositions: [-9, -6, 2, 5],
    farLegColor: '#7a5a3c',
    nearLegColor: '#4a3428',
  },
  cat: {
    pattern: 'cat',
    palette: { o: '#3a3648', f: '#6f6a84', w: '#f2ece0', k: '#e88a9a', e: '#c8f060' },
    legPositions: [-9, -6, 2, 5],
    farLegColor: '#5a5670',
    nearLegColor: '#3a3648',
  },
  drake: {
    pattern: 'dragon',
    palette: { o: '#256a4a', f: '#3fae6a', w: '#f0d88a', k: '#20122a', e: '#20122a' },
    legPositions: [-9, -6, 2, 5],
    farLegColor: '#2f8a58',
    nearLegColor: '#256a4a',
  },
};

/* ----- [P3] Animal patterns ----- */

// In these patterns: o is the outline, f is fur, w is white, k is the nose
// and e is the eye. Dots are see-through.
const ANIMAL_PATTERNS = {
  fox: [
    '......................o...o...',
    '......................fo..fo..',
    '....ooo...............ffoffo..',
    '..offfffo............offffffo.',
    '.wfffffffo...........offeffef.',
    'wwwfffffffooooooooooofffffffwk',
    'wwwwffffffffffffffffffwfffwww.',
    '.wwwwffffffffffffffffwwwwwww..',
    '..wwwfffffffffffffffwwwwww....',
    '....wfffoffffffffffffwww......',
    '.......ooffffffffffffww.......',
    '..........oofffffffoo.........',
  ],
  hound: [
    '..o.....................oo....',
    '.oo...................offffo..',
    '.o...................offffffo.',
    '.oo.................ooofeffffk',
    '..oo.oooooooooooooooofooffffo.',
    '...offfffffffffffffffffofwwo..',
    '....fffffffffffffffffffwwo....',
    '....fffffffffffffffffwww......',
    '....offffffffffffffwwww.......',
    '....offfffwwwwwwwwwwwo........',
    '.....offfo......offfo.........',
  ],
  cat: [
    '.oo...........................',
    'oo....................o...o...',
    'o.....................fo..fo..',
    'o....................offffffo.',
    'oo...................offeffef.',
    '.oo..................offfffwk.',
    '..oo.ooooooooooooooooofffwww..',
    '...ofofffoffofffoffffffwww....',
    '....ffofffoffofffofffffww.....',
    '....ffffffffffffffffffww......',
    '....offffwwwwwwwwwwwwwo.......',
  ],
  dragon: [
    '......................o...o...',
    '.....................ffo.ff...',
    '....................offffffo..',
    '....................offefffffo',
    '....................offffffffw',
    '...................offffffww..',
    '.o........oooooooooofffwww....',
    'oo.....ooffffffffffffwww......',
    'ofo..ooffffffffffffffww.......',
    '.offfffffffffffffffwww........',
    '..offfffffffwwwwwwwwo.........',
  ],
};

/* ----- [P4] List of treasure ----- */

// The treasure the party tries to win. "noun" is the word used in messages.
const TREASURES = {
  wagon: { label: 'Wagon', noun: 'Cart' },
  chest: { label: 'Treasure chest', noun: 'Treasure' },
  pod: { label: 'Supply pod', noun: 'Supply pod' },
};
