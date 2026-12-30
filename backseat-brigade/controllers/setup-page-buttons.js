/* =====================================================================
   SETUP PAGE BUTTONS                              controllers/setup-page-buttons.js

   WHAT THIS FILE IS FOR
   What happens when someone clicks, types or chooses something, both on
   the setup page and in the small tools inside OBS.

   IN THIS FILE  (press Ctrl+F and search for a code, such as [U2])
     [U1]  SetupPageController: connecting every box and button
     [U2]  SetupPageController: the channel and testing
     [U3]  SetupPageController: making the OBS file
     [U4]  SetupPageController: changing the look
     [U5]  SetupPageController: restoring a backup
     [U6]  StreamToolsController: the buttons inside OBS

   "onclick", "oninput" and "onchange" mean: run these steps when someone
   clicks, types or chooses something.

   RELATED FILES
     index.html                     the boxes and buttons themselves
     views/setup-page.js            shows the results on the page
     models/saves-and-backups.js    makes and reads backups
   ===================================================================== */

/* ----- [U1] SetupPageController: connecting every box and button ----- */

class SetupPageController {
  // Tell every box and button what to do.
  connectPageControls() {
    getElement('connect-button').onclick = () => this.useChannelFromPage();
    getElement('channel').onkeydown = (event) => {
      if (event.key === 'Enter') {
        this.useChannelFromPage();
      }
    };
    getElement('join-method').onchange = (event) => {
      settings.joinMethod = event.target.value;
      settings.remember();
      setupPageView.showRewardStatus();
    };
    getElement('line-limit').onchange = (event) => {
      settings.lineLimit = event.target.value;
      settings.remember();
    };
    getElement('point-cost').oninput = (event) => {
      settings.pointCost = event.target.value.replace(/\D/g, '') || '0'; // keep only digits
      settings.remember();
    };
    getElement('background').onchange = (event) => {
      settings.background = event.target.value;
      settings.remember();
    };
    getElement('player-name').oninput = (event) => {
      settings.playerName = event.target.value.trim() || STARTING_SETTINGS.playerName;
      settings.remember();
    };
    getElement('pet-name').oninput = (event) => {
      settings.petName = event.target.value.trim() || STARTING_SETTINGS.petName;
      settings.remember();
    };
    getElement('sound-volume').oninput = (event) => {
      settings.soundVolume = Number(event.target.value);
      soundPlayer.turnOn();
      soundPlayer.updateVolume();
      settings.remember();
    };
    getElement('forget-reward-button').onclick = () => {
      settings.rewardId = '';
      settings.rewardResetTime = Date.now(); // makes OBS forget the old reward too
      settings.remember();
      setupPageView.showRewardStatus();
    };
    getElement('save-file-button').onclick = () => this.saveStreamFile();
    getElement('add-one-button').onclick = () => gameController.addTestViewers(1);
    getElement('add-seven-button').onclick = () => gameController.addTestViewers(7);
    getElement('heal-button').onclick = () => game.healParty();
    getElement('next-stage-button').onclick = () => game.skipToNextStage();
    getElement('test-message-form').onsubmit = (event) => {
      event.preventDefault(); // stop the page from reloading
      this.sendTestMessage();
    };
    addEventListener('pointerdown', () => soundPlayer.turnOn()); // the first click turns on sound
  }

  connectBackupControls() {
    const filePicker = getElement('backup-file');
    filePicker.onchange = async () => {
      const file = filePicker.files[0];
      if (!file) {
        return;
      }
      if (file.size > 60000000) {
        getElement('backup-error').textContent = 'That file is too large to be a backup.';
      } else {
        this.useBackupText(await file.text());
      }
      filePicker.value = ''; // so the same file can be picked again
    };
    getElement('backup-file-button').onclick = () => filePicker.click();
    getElement('backup-text-button').onclick = () => this.useBackupText(getElement('backup-text').value);
    getElement('backup-look-button').onclick = () => this.useSettingsFromBackup();
    getElement('backup-cancel-button').onclick = () => {
      delete settings.pendingRestore;
      settings.remember();
      setupPageView.showPendingRestore();
    };
    setupPageView.showPendingRestore();
  }

  /* ----- [U2] SetupPageController: the channel and testing ----- */

  // Read the channel box and connect. Pasting a full twitch.tv link also works.
  useChannelFromPage() {
    const box = getElement('channel');
    const channel = box.value
      .trim()
      .replace(/^.*twitch\.tv\//i, '') // remove everything up to "twitch.tv/"
      .replace(/\W/g, ''); // remove anything that isn't a letter, number or _
    box.value = channel;

    const isDifferentChannel = channel.toLowerCase() !== settings.channel.toLowerCase();
    if (isDifferentChannel) {
      saveManager.saveGame(); // keep the progress of the old channel first
      settings.channel = channel;
      settings.rewardId = '';
      game.startFromSave();
    }
    settings.channel = channel;
    settings.remember();
    setupPageView.showRewardStatus();
    setupPageView.showPendingRestore();
    chatController.failedAttempts = 0;
    chatController.connect();
  }

  // The "Type as a test viewer" box.
  sendTestMessage() {
    const box = getElement('test-message');
    const text = box.value.trim();
    if (!text) {
      return;
    }
    box.value = '';
    const message = {
      id: 'test_you',
      name: 'TestViewer',
      isSubscriber: true,
      isModerator: false,
      isStreamer: false,
      isTestViewer: true,
      color: '',
      rewardId: '',
      text: text,
    };
    const isWaiting = game.waitingLine.viewers.some((viewer) => viewer.id === message.id);
    if (!game.findInParty(message.id) && !isWaiting) {
      game.join(message, chatController.findFightStyle(text), false);
    }
    chatController.handleChatMessage(message);
  }

  /* ----- [U3] SetupPageController: making the OBS file ----- */

  // The OBS file is a copy of this page with the settings written inside it.
  async saveStreamFile() {
    if (getElement('channel').value.trim() !== settings.channel) {
      this.useChannelFromPage();
    }
    const message = getElement('save-message');
    message.textContent = '';
    if (!settings.hasChannelName()) {
      message.textContent =
        'Type your Twitch channel name in step 1 first. The game needs it to read your chat.';
      return;
    }
    let page;
    try {
      page = await this.getCompletePage();
    } catch (error) {
      message.textContent =
        'The project folder can only be used for trying things out. ' +
        'Open join-files.html to make the single file, then save your OBS file from that.';
      return;
    }
    const settingsText = JSON.stringify({ ...settings, isStreamFile: true });
    // The < sign has a special meaning on web pages, so write it in a safe way.
    page.querySelector('#file-settings').textContent = settingsText.replace(/</g, '\\u003c');
    const text = '<!DOCTYPE html>\n' + page.outerHTML;
    downloadFile(text, 'backseat-brigade-obs.html', 'text/html');
  }

  // The single file is already complete. The project's index.html is not,
  // because its code is in other files, so those are put inside first.
  // That only works on a website. Browsers don't allow it for files on a computer.
  async getCompletePage() {
    const usesOtherFiles = document.querySelector('script[src]') !== null;
    if (!usesOtherFiles) {
      return untouchedPage.cloneNode(true);
    }
    const readFile = async (path) => {
      const response = await fetch(path);
      if (!response.ok) {
        throw new Error('Could not read ' + path);
      }
      return response;
    };
    const readText = async (path) => (await readFile(path)).text();
    const readAsAddress = async (path) => createDataAddress(await (await readFile(path)).blob());
    const pageText = await readText(location.pathname);
    const completeText = await new FileJoiner(readText, readAsAddress).join(pageText);
    return new DOMParser().parseFromString(completeText, 'text/html').documentElement;
  }

  /* ----- [U4] SetupPageController: changing the look ----- */

  // Use the new choices in the game, and remember them.
  whenLookChanges() {
    artworkLibrary.applyLook();
    settings.remember();
    lookCardsView.highlightChosenParty();
  }

  useReadyMadeParty(partyId) {
    const party = READY_MADE_PARTIES[partyId];

    // Change the names too, unless the streamer already chose their own.
    const normalPlayerNames = Object.values(READY_MADE_PARTIES).map((other) => other.playerName);
    if (normalPlayerNames.includes(settings.playerName)) {
      settings.playerName = party.playerName;
    }
    const normalPetNames = Object.values(PETS).map((pet) => pet.name);
    if (normalPetNames.includes(settings.petName)) {
      settings.petName = PETS[party.look.pet].name;
    }

    Object.assign(settings.look, party.look); // copy every choice of the party
    settings.look.customNames = {};
    this.whenLookChanges();
    setupPageView.showSettings();
    lookCardsView.updateAllCards();
  }

  // Someone chose something from a card's menu.
  async chooseModel(card, choice) {
    const hasOwnPicture = Boolean(settings.look.ownPictures[card.id]);
    if (choice === 'own' && !hasOwnPicture) {
      // There is no picture yet. Put the menu back and ask for a file.
      lookCardsView.updateCard(card);
      lookCardsView.cardParts[card.id].filePicker.click();
      return;
    }
    settings.look[card.id] = choice;
    if (choice === 'own' && !ownPictureLibrary.readyPictures[card.id]) {
      await ownPictureLibrary.preparePicture(card.id);
    }
    this.whenLookChanges();
    lookCardsView.updateCard(card);
    lookCardsView.updateNameBoxes();
  }

  async useFileForCard(card, file) {
    const errorMessage = lookCardsView.cardParts[card.id].errorMessage;
    errorMessage.textContent = '';
    try {
      await ownPictureLibrary.addPictureFile(card.id, file);
      this.whenLookChanges();
      lookCardsView.updateNameBoxes();
    } catch (error) {
      errorMessage.textContent = error.message;
    }
    lookCardsView.updateCard(card);
  }

  // Change one setting of the streamer's own picture, such as its size.
  async changePictureChoice(card, name, value) {
    settings.look.ownPictures[card.id][name] = value;
    await ownPictureLibrary.preparePicture(card.id);
    this.whenLookChanges();
  }

  /* ----- [U5] SetupPageController: restoring a backup ----- */

  useBackupText(text) {
    const errorMessage = getElement('backup-error');
    errorMessage.textContent = '';
    try {
      settings.pendingRestore = backupManager.readBackupText(text);
      settings.remember();
      setupPageView.showPendingRestore();
      getElement('backup-text').value = '';
    } catch (error) {
      errorMessage.textContent = error.message;
    }
  }

  // Also use the look and settings from a backup. Only known, safe facts are copied.
  async useSettingsFromBackup() {
    const saved = settings.pendingRestore && settings.pendingRestore.settings;
    if (!saved) {
      return;
    }
    for (const name of ['joinMethod', 'pointCost', 'lineLimit', 'background', 'playerName', 'petName']) {
      if (typeof saved[name] === 'string') {
        settings[name] = saved[name].slice(0, 14);
      }
    }
    if (Number.isFinite(saved.soundVolume)) {
      settings.soundVolume = limitNumber(saved.soundVolume, 0, 1);
    }

    const savedLook = isPlainObject(saved.look) ? saved.look : {};
    const savedPictures = isPlainObject(savedLook.ownPictures) ? savedLook.ownPictures : {};
    const savedNames = isPlainObject(savedLook.customNames) ? savedLook.customNames : {};
    const newLook = { ...READY_MADE_PARTIES.ranger.look, ownPictures: {}, customNames: {} };

    for (const card of LOOK_CARDS) {
      // A picture must really be a picture that is stored as text.
      const picture = savedPictures[card.id];
      const isRealPicture =
        isPlainObject(picture) &&
        /^data:image\/(png|webp|jpeg|gif);base64,[\w+/=]+$/.test(picture.imageData || '');
      if (isRealPicture) {
        newLook.ownPictures[card.id] = picture;
      }
      const choice = savedLook[card.id];
      const isKnown = choice === 'own' ? isRealPicture : Object.hasOwn(card.choices, choice);
      if (isKnown) {
        newLook[card.id] = choice;
      }
    }
    for (const { id } of COLOR_BOXES) {
      if (isColor(savedLook[id])) {
        newLook[id] = savedLook[id];
      }
    }
    for (const { id } of NAME_BOXES) {
      if (typeof savedNames[id] === 'string') {
        newLook.customNames[id] = savedNames[id].slice(0, 18);
      }
    }

    // Forget the pictures that were ready before, then prepare the new ones.
    for (const id in ownPictureLibrary.readyPictures) {
      delete ownPictureLibrary.readyPictures[id];
    }
    settings.look = newLook;
    await ownPictureLibrary.prepareAllPictures();
    this.whenLookChanges();
    setupPageView.showSettings();
    lookCardsView.updateAllCards();
    getElement('backup-look-button').textContent = 'Look and settings loaded';
  }
}

/* ----- [U6] StreamToolsController: the buttons inside OBS ----- */

// They appear when the mouse moves over the game in OBS's Interact window,
// and hide after 12 seconds without the mouse.
class StreamToolsController {
  constructor() {
    this.toolBox = createElement('div', { id: 'stream-tools', hidden: true });
    this.message = createElement('span', { role: 'status' });
    this.hideTimer = null;
    this.lastMouseX = null;
    this.isShowingCode = false; // true while waiting for a sign-in
  }

  // Put the tools on the page and start watching the mouse.
  start() {
    this.showMainButtons();
    document.body.append(this.toolBox);
    addEventListener('mousemove', (event) => {
      const hasReallyMoved = this.lastMouseX !== null && event.clientX !== this.lastMouseX;
      if (hasReallyMoved) {
        this.wakeUp();
      }
      this.lastMouseX = event.clientX;
    });
    addEventListener('mousedown', () => this.wakeUp());
    addEventListener('keydown', () => {
      if (!this.toolBox.hidden) {
        this.wakeUp();
      }
    });
  }

  wakeUp() {
    if (this.toolBox.hidden) {
      this.showMainButtons();
      this.toolBox.hidden = false;
    }
    clearTimeout(this.hideTimer);
    this.hideTimer = setTimeout(() => {
      if (!this.isShowingCode) {
        this.toolBox.hidden = true;
      }
    }, 12000);
  }

  createButton(text, whenClicked) {
    return createElement('button', { type: 'button', onclick: whenClicked }, text);
  }

  // Replace everything in the tool box, and show a message at the end.
  showTools(messageText, ...tools) {
    this.message.textContent = messageText;
    this.toolBox.replaceChildren(...tools, this.message);
  }

  showMainButtons() {
    const refundCount = game.waitingLine.turnedAway.length;
    const twitchButtons = [];
    if (twitchAccount.isAvailable()) {
      const label = twitchAccount.isSignedIn ? 'Twitch' : 'Sign in to Twitch';
      twitchButtons.push(this.createButton(label, () => this.showTwitchTools()));
    }
    this.showTools(
      '',
      ...twitchButtons,
      this.createButton('Back up', () => this.saveBackupFile()),
      this.createButton('Copy backup', () => this.showBackupText()),
      this.createButton('Earlier copies', () => this.showEarlierCopies()),
      this.createButton(refundCount > 0 ? `Refunds (${refundCount})` : 'Refunds', () => this.showRefunds()),
      this.createButton('Close', () => {
        this.toolBox.hidden = true;
      }),
    );
  }

  createBackButton() {
    return this.createButton('Back', () => this.showMainButtons());
  }

  // Signed in already: show how it is going. Otherwise: explain and offer to sign in.
  showTwitchTools() {
    if (twitchAccount.isSignedIn) {
      const signOutButton = this.createButton('Sign out', async () => {
        await rewardController.stop();
        this.showMainButtons();
        this.message.textContent = 'Signed out. The game still reads chat.';
      });
      this.showTools(rewardController.statusText, signOutButton, this.createBackButton());
      return;
    }
    const explanation = 'The game can make your reward and refund viewers. Do this while you are not live.';
    const startButton = this.createButton('Get a code', () => this.signInToTwitch());
    this.showTools(rewardController.statusText || explanation, startButton, this.createBackButton());
  }

  async signInToTwitch() {
    const cancelButton = this.createButton('Cancel', () => {
      twitchAccount.cancelSignIn();
      this.isShowingCode = false;
      this.showMainButtons();
    });
    this.isShowingCode = true;
    this.showTools('Asking Twitch for a code...', cancelButton);
    try {
      const hasSignedIn = await twitchAccount.signIn((code) => {
        const text = `In your web browser, open twitch.tv/activate and type this code: ${code}`;
        this.showTools(text, cancelButton);
      });
      if (!hasSignedIn) {
        return; // the Cancel button already cleaned up
      }
      this.showTools('Signed in. Getting your reward ready...');
      await rewardController.beginWork();
      this.showTwitchTools();
    } catch (error) {
      if (twitchAccount.isSignedIn) {
        rewardController.start(); // signed in, but the reward isn't ready, so keep trying
      }
      this.showTools(error.message, this.createBackButton());
    }
    this.isShowingCode = false;
    this.wakeUp();
  }

  saveBackupFile() {
    const date = new Date().toLocaleDateString('en-CA'); // looks like 2026-12-29
    const fileName = `backseat-brigade-backup-${settings.channel.toLowerCase()}-${date}.json`;
    downloadFile(backupManager.createBackupText(true), fileName, 'application/json');
    this.message.textContent = 'Saving a backup file. No file? Use Copy backup.';
  }

  showBackupText() {
    const backupText = backupManager.createBackupText(false);
    const textBox = createElement('textarea', { readOnly: true, value: backupText });
    textBox.setAttribute('aria-label', 'Backup text');
    const copyButton = this.createButton('Copy', () => this.copyText(textBox));
    this.showTools('', textBox, copyButton, this.createBackButton());
    textBox.focus();
    textBox.select();
  }

  copyText(textBox) {
    textBox.focus();
    textBox.select();
    let worked = false;
    try {
      worked = document.execCommand('copy');
    } catch (error) {
      // Some versions of OBS don't allow this. The message below explains what to do.
    }
    this.message.textContent = worked
      ? 'Copied. Paste it into a text file and keep it safe.'
      : 'Press Ctrl+C, or Cmd+C on a Mac.';
  }

  showEarlierCopies() {
    const copies = saveManager.readSafetyCopies();
    const buttons = copies.map((copy) => {
      const label = describeTime(copy.time) + ', ' + describeHeroCount(copy.save);
      return this.createButton(label, () => this.askBeforeGoingBack(copy));
    });
    const messageText = copies.length > 0 ? '' : 'No earlier copies yet.';
    this.showTools(messageText, ...buttons, this.createBackButton());
  }

  askBeforeGoingBack(copy) {
    const confirmButton = this.createButton('Go back to ' + describeTime(copy.time), () => {
      const worked = saveManager.goBackToCopy(copy);
      this.showMainButtons();
      this.message.textContent = worked
        ? 'Done. The progress you had was kept as a copy.'
        : 'That copy could not be read.';
    });
    this.showTools(
      '',
      confirmButton,
      this.createButton('Cancel', () => this.showMainButtons()),
    );
  }

  showRefunds() {
    const viewers = game.waitingLine.turnedAway;
    if (viewers.length === 0) {
      this.showTools('Nobody is waiting for a refund.', this.createBackButton());
      return;
    }
    const names = viewers.slice(0, 15).map((viewer) => `${viewer.name}, ${describeTime(viewer.time)}`);
    let messageText = 'Refund in Twitch: ' + names.join(' · ');
    if (viewers.length > 15) {
      messageText += ` · and ${viewers.length - 15} more`;
    }
    const clearButton = this.createButton('Clear list', () => {
      game.waitingLine.turnedAway = [];
      saveManager.saveGame();
      this.showRefunds();
    });
    this.showTools(messageText, clearButton, this.createBackButton());
  }
}
