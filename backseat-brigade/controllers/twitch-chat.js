/* =====================================================================
   TWITCH CHAT                                     controllers/twitch-chat.js

   WHAT THIS FILE IS FOR
   Reading chat and turning messages into actions. The game reads chat the
   way a visitor who is not logged in does. It never sends messages and
   never needs a password.

   IN THIS FILE  (press Ctrl+F and search for a code, such as [K2])
     [K1]  ChatController: connecting to Twitch
     [K2]  ChatController: reading Twitch's message format
     [K3]  ChatController: understanding what viewers type
     [K4]  ChatController: commands for viewers
     [K5]  ChatController: commands for the streamer and moderators

   TO CHANGE THE WORDS OF A COMMAND
   Open content/game-settings.js and go to [G6].

   RELATED FILES
     content/game-settings.js   the words of every command
     models/game-rules.js       what happens when someone joins
     controllers/twitch-sign-in.js   makes the reward and gives refunds
   ===================================================================== */

/* ----- [K1] ChatController: connecting to Twitch ----- */

class ChatController {
  constructor() {
    this.connection = null;
    this.failedAttempts = 0;
    this.noAnswerTimer = null;
    this.tryAgainTimer = null;
  }

  connect() {
    clearTimeout(this.tryAgainTimer);
    clearTimeout(this.noAnswerTimer);
    if (this.connection) {
      // Close the old connection without starting a new one by accident.
      this.connection.onclose = null;
      this.connection.onmessage = null;
      this.connection.close();
      this.connection = null;
    }

    const channel = settings.channel.toLowerCase();
    if (!settings.hasChannelName()) {
      const isEmpty = channel === '';
      const message = isEmpty
        ? 'Type your channel name, then click Connect'
        : "That isn't a Twitch channel name. Check the spelling";
      setupPageView.showConnectionStatus(message, isEmpty ? '' : 'bad');
      return;
    }
    setupPageView.showConnectionStatus('Connecting to ' + settings.channel);

    let connection;
    try {
      connection = new WebSocket('wss://irc-ws.chat.twitch.tv:443');
    } catch (error) {
      setupPageView.showConnectionStatus(
        "This page can't reach Twitch. Open the file from your computer.",
        'bad',
      );
      return;
    }
    this.connection = connection;

    connection.onopen = () => {
      // Names that start with "justinfan" are visitors who can only read.
      const visitorNumber = Math.floor(randomBetween(10000, 90000));
      connection.send('CAP REQ :twitch.tv/tags twitch.tv/commands'); // ask for the extra facts
      connection.send('NICK justinfan' + visitorNumber);
      connection.send('JOIN #' + channel);
      this.noAnswerTimer = setTimeout(() => {
        setupPageView.showConnectionStatus('Twitch found no channel called ' + settings.channel, 'bad');
      }, 9000);
    };

    connection.onmessage = (event) => {
      // Several messages can arrive together, one on each line.
      for (const line of String(event.data).split('\r\n')) {
        if (line) {
          this.handleTwitchLine(line);
        }
      }
    };

    connection.onclose = () => {
      if (this.connection === connection) {
        this.whenChatCloses();
      }
    };
  }

  // Try again after 1 second, then 2, 4, 8 and so on, up to 30 seconds.
  whenChatCloses() {
    this.connection = null;
    clearTimeout(this.noAnswerTimer);
    const waitSeconds = Math.min(30, Math.pow(2, this.failedAttempts));
    this.failedAttempts++;
    setupPageView.showConnectionStatus(`Chat dropped. Trying again in ${waitSeconds}s`, 'bad');
    this.tryAgainTimer = setTimeout(() => this.connect(), waitSeconds * 1000);
  }

  /* ----- [K2] ChatController: reading Twitch's message format -----
     Twitch sends each message as one long line, for example:
       @color=#FF0000;mod=1 :anna!anna@anna.tmi.twitch.tv PRIVMSG #channel :!join
     The parts are: extra facts, who sent it, what kind it is, and the text. */

  splitTwitchLine(line) {
    const result = { facts: {}, sender: '', kind: '', text: '' };
    let rest = line;

    if (rest[0] === '@') {
      const end = rest.indexOf(' ');
      for (const fact of rest.slice(1, end).split(';')) {
        const equalsSign = fact.indexOf('=');
        result.facts[fact.slice(0, equalsSign)] = fact.slice(equalsSign + 1);
      }
      rest = rest.slice(end + 1);
    }
    if (rest[0] === ':') {
      const end = rest.indexOf(' ');
      result.sender = rest.slice(1, end).split('!')[0];
      rest = rest.slice(end + 1);
    }
    const textStart = rest.indexOf(' :');
    if (textStart >= 0) {
      result.text = rest.slice(textStart + 2);
      rest = rest.slice(0, textStart);
    }
    result.kind = rest.split(' ')[0];
    return result;
  }

  handleTwitchLine(line) {
    const { facts, sender, kind, text } = this.splitTwitchLine(line);

    // Twitch sometimes checks whether we are still here. Answer, or it hangs up.
    if (kind === 'PING') {
      if (this.connection) {
        this.connection.send('PONG :' + (text || 'tmi.twitch.tv'));
      }
      return;
    }
    if (kind === 'RECONNECT') {
      if (this.connection) {
        this.connection.close(); // "whenChatCloses" then connects again
      }
      return;
    }
    // This message means that we are inside the channel's chat.
    if (kind === 'ROOMSTATE') {
      clearTimeout(this.noAnswerTimer);
      this.failedAttempts = 0;
      setupPageView.showConnectionStatus('Connected to ' + settings.channel, 'good');
      return;
    }
    // PRIVMSG is Twitch's name for a normal chat message. Ignore everything else.
    if (kind !== 'PRIVMSG' || !sender) {
      return;
    }

    // Badges look like "subscriber/12,moderator/1". Only the words are needed.
    const badges = (facts.badges || '').split(',').map((badge) => badge.split('/')[0]);
    const hasValidColor = /^#[0-9a-f]{6}$/i.test(facts.color || '');
    this.handleChatMessage({
      id: sender,
      name: (facts['display-name'] || sender).slice(0, 14),
      color: hasValidColor ? lightenDarkColor(facts.color) : '',
      isSubscriber: badges.includes('subscriber') || badges.includes('founder'),
      isModerator: badges.includes('moderator') || facts.mod === '1',
      isStreamer: badges.includes('broadcaster'),
      rewardId: facts['custom-reward-id'] || '',
      text: text,
    });
  }

  /* ----- [K3] ChatController: understanding what viewers type ----- */

  // React to one chat message.
  handleChatMessage(message) {
    // Some chat programs add invisible letters, so remove those first.
    const invisibleLetters = /[\u{E0000}-\u{E007F}\u034f\u200b-\u200d\ufeff]/gu;
    const text = message.text.replace(invisibleLetters, '').trim().toLowerCase();

    // The viewer spent channel points.
    if (message.rewardId) {
      this.handleRewardMessage(message, text);
      return;
    }

    // Everything else must start with an exclamation mark.
    if (text[0] !== '!') {
      return;
    }
    // Split "!give 50" into the command "give" and the extra word "50".
    const words = text.slice(1).split(/\s+/);
    const command = this.findCommandMeaning(words[0]);
    const extraWord = words[1] || '';

    const isInCharge = message.isModerator || message.isStreamer;
    if (STREAMER_ONLY_COMMANDS.includes(command)) {
      if (isInCharge) {
        this.handleStreamerCommand(command, extraWord);
      }
      return;
    }

    if (command === 'join') {
      if (settings.joinMethod !== 'points') {
        game.join(message, this.findFightStyle(extraWord), false);
      }
      return;
    }

    const hero = game.findInParty(message.id);
    const record = game.heroRecords[message.id];
    const isFightStyle = Object.hasOwn(FIGHT_STYLES, command);
    if (command === 'showStats') {
      this.showViewerStats(message, record);
    } else if (command === 'give') {
      this.giveGold(message, record, hero, extraWord);
    } else if (command === 'buy') {
      this.buyUpgrade(record, hero, extraWord);
    } else if (hero && isFightStyle) {
      if (command !== hero.fightStyle) {
        hero.changeFightStyle(command);
      }
    } else if (hero && command === 'leave') {
      game.removeFromParty(hero, false);
    }
  }

  handleRewardMessage(message, text) {
    // When the streamer is signed in, RewardController lets viewers in and refunds them.
    if (rewardController.isActive()) {
      if (message.rewardId === rewardController.rewardId) {
        rewardController.noticeRedemption(message);
      }
      return;
    }
    // The first time someone redeems a reward and types a fitting word, remember
    // which reward it was. From then on, only that reward lets people join.
    const isAboutJoining = /\b(sword|bow|steal|join|blaster|crossbow)\b/.test(text);
    if (!settings.rewardId && isAboutJoining) {
      settings.rewardId = message.rewardId;
      browserStorage.write(saveManager.getRewardName(), message.rewardId);
      settings.remember();
      setupPageView.showRewardStatus();
    }
    if (message.rewardId === settings.rewardId && settings.joinMethod !== 'free') {
      game.join(message, this.findFightStyle(text), true);
    }
  }

  // Find a fighting style in a sentence, such as "I want the bow please".
  findFightStyle(text) {
    for (const fightStyle in FIGHT_STYLE_WORDS) {
      // This checks if any word in the text starts with one of the listed words.
      const anyOfTheWords = new RegExp('\\b(' + FIGHT_STYLE_WORDS[fightStyle].join('|') + ')');
      if (anyOfTheWords.test(text)) {
        return fightStyle;
      }
    }
    return null;
  }

  // Find what a typed command means, such as "showStats" for !me. No match gives null.
  findCommandMeaning(typedWord) {
    for (const meaning in CHAT_COMMANDS) {
      if (CHAT_COMMANDS[meaning].includes(typedWord)) {
        return meaning;
      }
    }
    return null;
  }

  /* ----- [K4] ChatController: commands for viewers ----- */

  // !me shows your level, gold and gear.
  showViewerStats(viewer, record) {
    if (!record) {
      return;
    }
    let gearText = '';
    for (const kind of ['weapon', 'armor', 'charm']) {
      if (record.gear[kind]) {
        gearText += ', ' + record.gear[kind].name;
      }
    }
    game.showBanner(
      `${viewer.name}: level ${record.level}, ${record.gold} gold${gearText}`,
      game.getNameColor(viewer),
    );
  }

  // !give 50 gives gold to the village.
  giveGold(viewer, record, hero, amountText) {
    if (!record) {
      return;
    }
    const askedAmount = amountText === 'all' ? record.gold : parseInt(amountText) || 0;
    const amount = Math.min(askedAmount, record.gold); // nobody can give more than they have
    if (amount <= 0) {
      if (hero) {
        hero.showText('No gold', COLORS.orange);
      }
      return;
    }
    record.gold -= amount;
    record.goldGiven += amount;
    game.village.receiveGold(amount);
    game.showBanner(`${viewer.name} gives ${amount} gold to the poor`, COLORS.lightGreen);
    if (hero) {
      const villagePanel = { xPosition: 40 };
      for (let count = 0; count < 6; count++) {
        game.flyingCoins.push({
          startX: hero.xPosition,
          startY: GROUND_Y - 20,
          target: villagePanel,
          progress: -count * 0.07,
        });
      }
    }
    soundPlayer.play('coin');
    saveManager.saveGame();
  }

  // !buy weapon, !buy armor or !buy charm makes that item better.
  buyUpgrade(record, hero, itemText) {
    let gearKind = null;
    if (/^(weapon|sword|bow|dagger)/.test(itemText)) {
      gearKind = 'weapon';
    } else if (/^(armor|armour)/.test(itemText)) {
      gearKind = 'armor';
    } else if (/^charm/.test(itemText)) {
      gearKind = 'charm';
    }
    if (!record || !gearKind) {
      return;
    }

    // Better items cost more to improve.
    const oldItem = record.gear[gearKind];
    const oldPower = oldItem ? oldItem.power : 0;
    const cost = UPGRADE_PRICE + Math.round(oldPower * UPGRADE_PRICE_PER_POWER);
    if (record.gold < cost) {
      if (hero) {
        hero.showText(`Needs ${cost} gold`, COLORS.orange);
      }
      return;
    }

    record.gold -= cost;
    const newPower = Math.round(Math.max(oldPower * 1.18 + 2, 4 + record.level));
    if (oldItem) {
      oldItem.power = newPower;
    } else {
      record.gear[gearKind] = {
        name: 'Plain ' + pickRandom(settings.getItemNames(gearKind, record.fightStyle)),
        rarity: 0,
        power: newPower,
        fightStyle: record.fightStyle,
      };
    }
    if (hero) {
      const messages = { weapon: 'Weapon up', armor: 'Armor up', charm: 'Charm up' };
      hero.updateStrength();
      hero.showText(messages[gearKind], COLORS.green);
    }
    soundPlayer.play('item');
    saveManager.saveGame();
  }

  /* ----- [K5] ChatController: commands for the streamer and moderators ----- */

  handleStreamerCommand(command, extraWord) {
    if (command === 'heal') {
      game.healParty();
    } else if (command === 'pause') {
      game.isPaused = true;
    } else if (command === 'resume') {
      game.isPaused = false;
    } else if (command === 'skip') {
      game.skipToNextStage();
    } else if (command === 'kick') {
      const name = extraWord.replace('@', '');
      const isThatViewer = (viewer) => viewer.id === name || viewer.name.toLowerCase() === name;
      const hero = game.getActiveViewers().find(isThatViewer);
      if (hero) {
        game.removeFromParty(hero, false);
      }
      game.waitingLine.viewers = game.waitingLine.viewers.filter((viewer) => !isThatViewer(viewer));
      saveManager.saveGame();
    }
  }
}
