/* =====================================================================
   SHARED TOOLS                                    shared-tools.js

   WHAT THIS FILE IS FOR
   Small helpers that every other file can use.

   IN THIS FILE  (press Ctrl+F and search for a code, such as [T2])
     [T1]  Numbers and lists
     [T2]  Checking what kind of thing something is
     [T3]  Dates and words
     [T4]  Making pieces of the page
     [T5]  Canvases and pictures
     [T6]  The browser's memory
     [T7]  Joining the project's files into one

   RELATED FILES
     README.md        explains how all the files fit together
     join-files.html  uses [T7] to make the single file
   ===================================================================== */

/* ----- [T1] Numbers and lists ----- */

// Pick a random number between a smallest and a largest value.
function randomBetween(smallest, largest) {
  return smallest + Math.random() * (largest - smallest);
}

// Pick one random thing from a list.
function pickRandom(list) {
  return list[Math.floor(Math.random() * list.length)];
}

// Keep a number from going below or above a limit.
function limitNumber(number, smallest, largest) {
  return Math.max(smallest, Math.min(largest, number));
}

/* ----- [T2] Checking what kind of thing something is ----- */

// Is this a group of facts { }, and not a list, some text or nothing?
function isPlainObject(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isColor(value) {
  return /^#[0-9a-f]{6}$/i.test(value);
}

/* ----- [T3] Dates and words ----- */

// Turn a time into words, such as "Dec 28, 9:30 PM".
function describeTime(time) {
  const style = { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' };
  return new Date(time).toLocaleString([], style);
}

function describeHeroCount(save) {
  const count = Object.keys(save.heroRecords).length;
  return count === 1 ? '1 hero' : count + ' heroes';
}

/* ----- [T4] Making pieces of the page ----- */

// Find something on the page by its id.
function getElement(id) {
  return document.getElementById(id);
}

// Make a new piece of the page.
//   type:      what it is, such as 'button' or 'select'
//   details:   its settings, such as { id: 'my-button' }
//   contents:  text or other pieces to put inside it
function createElement(type, details = {}, ...contents) {
  const element = document.createElement(type);
  for (const name in details) {
    element[name] = details[name];
  }
  element.append(...contents);
  return element;
}

// Make a menu. "options" is a list of pairs: the value, then the text to show.
function createMenu(id, options, chosenValue, whenChosen) {
  const menu = createElement('select', { id: id });
  for (const [value, text] of options) {
    menu.append(createElement('option', { value: value }, text));
  }
  menu.value = chosenValue;
  menu.onchange = () => whenChosen(menu.value);
  return menu;
}

function createLabel(text, forId) {
  return createElement('label', { htmlFor: forId }, text);
}

// Let the browser download some text as a file.
function downloadFile(text, fileName, fileType) {
  const address = URL.createObjectURL(new Blob([text], { type: fileType }));
  const link = document.createElement('a');
  link.href = address;
  link.download = fileName;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(address), 5000);
}

/* ----- [T5] Canvases and pictures ----- */

function createCanvas(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  return canvas;
}

// Get the list of pixel numbers from a picture.
function getPixelNumbers(canvas) {
  return canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data;
}

// "Promise" and "await" mean: this takes a moment, so wait for it to finish.
function loadPicture(address) {
  return new Promise((whenLoaded, whenFailed) => {
    const picture = new Image();
    picture.onload = () => whenLoaded(picture);
    picture.onerror = whenFailed;
    picture.src = address;
  });
}

// Turn a file into text that can be placed inside a page.
function createDataAddress(file) {
  return new Promise((whenDone, whenFailed) => {
    const reader = new FileReader();
    reader.onload = () => whenDone(reader.result);
    reader.onerror = whenFailed;
    reader.readAsDataURL(file);
  });
}

/* ----- [T6] The browser's memory ----- */

// The browser can remember things between visits. This class uses that memory.
class BrowserStorage {
  read(name) {
    try {
      return JSON.parse(localStorage.getItem(name));
    } catch (error) {
      return null; // Nothing was saved, or it was damaged.
    }
  }

  // Gives back true if saving worked, or false if there was no room.
  write(name, value) {
    try {
      localStorage.setItem(name, JSON.stringify(value));
      return true;
    } catch (error) {
      return false;
    }
  }

  // Is anything stored under this name, even if it is damaged?
  has(name) {
    try {
      return localStorage.getItem(name) !== null;
    } catch (error) {
      return false;
    }
  }
}

/* ----- [T7] Joining the project's files into one ----- */

// Streamers use one single file. This class makes it from the project's files.
//   readText(path)      gives the text of a file, such as "content/heroes.js"
//   readAsAddress(path) gives a file as text that can be placed inside a page
class FileJoiner {
  constructor(readText, readAsAddress) {
    this.readText = readText;
    this.readAsAddress = readAsAddress;
  }

  // Find the code files that a page uses, in the order they are needed.
  static findCodeFiles(page) {
    const scripts = [...page.querySelectorAll('script[src]')];
    return scripts.map((script) => script.getAttribute('src'));
  }

  // "pageText" is the text of index.html. The answer is the text of the single file.
  async join(pageText) {
    const page = new DOMParser().parseFromString(pageText, 'text/html');
    await this.putStylesInside(page);
    await this.putCodeInside(page);
    return '<!DOCTYPE html>\n' + page.documentElement.outerHTML + '\n';
  }

  async putStylesInside(page) {
    for (const link of page.querySelectorAll('link[rel="stylesheet"]')) {
      let styles = await this.readText(link.getAttribute('href'));
      // The font is a separate file too, so place it inside the styles.
      for (const [wholeMatch, path] of styles.matchAll(/url\("([^":]+)"\)/g)) {
        styles = styles.replace(wholeMatch, `url("${await this.readAsAddress(path)}")`);
      }
      const styleElement = page.createElement('style');
      styleElement.textContent = '\n' + styles;
      link.replaceWith(styleElement);
    }
  }

  async putCodeInside(page) {
    // Everything goes into the last script, in the same order as on the page.
    const scripts = [...page.querySelectorAll('script:not([type])')];
    const codeParts = [];
    const directory = [];
    for (const script of scripts) {
      const path = script.getAttribute('src');
      if (path) {
        const code = await this.readText(path);
        codeParts.push(code.trim());
        directory.push('     ' + path, ...FileJoiner.readDirectory(code).map((line) => '       ' + line));
      } else {
        codeParts.push(script.textContent.trim());
      }
    }
    const masterDirectory = [
      '/* =====================================================================',
      '   MASTER DIRECTORY',
      '   This file was made by joining the files below. To change the game, edit',
      '   those files instead, and join them again with join-files.html.',
      '   Press Ctrl+F and search for a code, such as [H2], to jump to that part.',
      '',
      ...directory,
      '   ===================================================================== */',
    ].join('\n');
    const lastScript = scripts[scripts.length - 1];
    lastScript.removeAttribute('src');
    lastScript.textContent = '\n' + masterDirectory + '\n\n' + codeParts.join('\n\n') + '\n';
    for (const script of scripts) {
      if (script !== lastScript) {
        script.remove();
      }
    }
  }

  // Read the list at the top of a file, such as "[H2]  Main characters".
  static readDirectory(code) {
    const firstComment = code.slice(0, code.indexOf('*/'));
    const lines = firstComment.split('\n').map((line) => line.trim());
    return lines.filter((line) => /^\[[A-Z]+\d+\]/.test(line));
  }
}
