/* =====================================================================
   TWITCH SIGN-IN                                  controllers/twitch-sign-in.js

   WHAT THIS FILE IS FOR
   An extra that streamers can turn on. After signing in, the game makes the
   channel point reward by itself and refunds viewers when there is no room.
   Without it, the game still works by only reading chat.

   IN THIS FILE  (press Ctrl+F and search for a code, such as [N2])
     [N1]  TwitchAccount: signing in and out
     [N2]  TwitchAccount: staying signed in
     [N3]  TwitchAccount: asking Twitch for things
     [N4]  RewardController: starting and stopping
     [N5]  RewardController: making the reward
     [N6]  RewardController: letting viewers in and refunding

   HOW SIGNING IN WORKS
   Smart TVs do it the same way. The game shows a short code, and the streamer
   types it on Twitch's own website. The game never sees a password. Twitch
   then gives the game a "token", which works like a visitor's pass.

   KEEP IT SAFE
   The tokens stay in the memory of the browser inside OBS. Never put them in
   the settings, the OBS file or a backup, because people may share those.

   RELATED FILES
     content/game-settings.js            the Client ID, in section [G11]
     controllers/setup-page-buttons.js   the buttons shown inside OBS
   ===================================================================== */

const TWITCH_SIGN_IN_ADDRESS = 'https://id.twitch.tv/oauth2/';
const TWITCH_REWARDS_ADDRESS = 'https://api.twitch.tv/helix/channel_points/custom_rewards';

// What the game may do: see and manage channel point rewards, and nothing else.
const TWITCH_PERMISSION = 'channel:manage:redemptions';

const MILLISECONDS_PER_MINUTE = 60 * 1000;

/* ----- [N1] TwitchAccount: signing in and out ----- */

class TwitchAccount {
  constructor() {
    this.tokens = null; // { accessToken, refreshToken, expiresAt }
    this.userId = '';
    this.isSignedIn = false;
    this.signInNumber = 0; // goes up when a sign-in starts or is canceled
    this.runningRefresh = null;
  }

  // Without a Client ID, Twitch doesn't know the game, so signing in is turned off.
  isAvailable() {
    return TWITCH_CLIENT_ID !== '';
  }

  getStorageName() {
    return 'backseat.twitch.' + settings.channel.toLowerCase();
  }

  // Sign in. "showCode" is called with the code that the streamer has to type.
  // Gives back true, or false if it was canceled. Problems stop with a clear message.
  async signIn(showCode) {
    this.signInNumber++;
    const thisSignIn = this.signInNumber;
    const start = await this.sendForm('device', { scopes: TWITCH_PERMISSION });
    if (!start.isOkay) {
      throw new Error('Twitch did not accept the sign-in. Check the Client ID.');
    }
    if (thisSignIn !== this.signInNumber) {
      return false;
    }
    showCode(start.data.user_code);

    // Ask every few seconds whether the streamer has typed the code yet.
    let secondsToWait = start.data.interval || 5;
    const endTime = Date.now() + (start.data.expires_in || 1800) * 1000;
    while (Date.now() < endTime) {
      await this.wait(secondsToWait);
      if (thisSignIn !== this.signInNumber) {
        return false;
      }
      const answer = await this.sendForm('token', {
        scopes: TWITCH_PERMISSION,
        device_code: start.data.device_code,
        grant_type: 'urn:ietf:params:oauth:grant-type:device_code',
      });
      if (answer.isOkay) {
        return this.finishSignIn(answer.data, thisSignIn);
      }
      const reason = String(answer.data.message);
      if (reason === 'slow_down') {
        secondsToWait += 5;
      } else if (reason !== 'authorization_pending' && answer.status < 500) {
        throw new Error('The sign-in was not finished. Try again.');
      }
    }
    throw new Error('The code is too old. Try again.');
  }

  // Someone typed the code. Make sure it was the owner of this channel.
  async finishSignIn(data, thisSignIn) {
    const newTokens = this.readTokens(data);
    const owner = await this.findOwner(newTokens.accessToken);
    const wasCanceled = thisSignIn !== this.signInNumber;
    const isRightChannel = owner !== null && owner.login === settings.channel.toLowerCase();
    if (wasCanceled || !isRightChannel) {
      await this.sendForm('revoke', { token: newTokens.accessToken }); // give the pass back
      if (wasCanceled) {
        return false;
      }
      const name = owner ? owner.login : 'an unknown account';
      throw new Error(`That was ${name}, but this game is set to ${settings.channel}.`);
    }
    this.keepTokens(newTokens);
    this.userId = owner.user_id;
    this.isSignedIn = true;
    return true;
  }

  cancelSignIn() {
    this.signInNumber++;
  }

  async signOut() {
    const oldTokens = this.tokens;
    this.forgetTokens();
    if (oldTokens) {
      try {
        await this.sendForm('revoke', { token: oldTokens.accessToken });
      } catch (error) {
        // No internet. The pass stops working by itself within 4 hours.
      }
    }
  }

  /* ----- [N2] TwitchAccount: staying signed in ----- */

  // Turn Twitch's answer into the names used here.
  readTokens(data) {
    return {
      accessToken: data.access_token,
      refreshToken: data.refresh_token,
      expiresAt: Date.now() + (data.expires_in || 0) * 1000,
    };
  }

  keepTokens(tokens) {
    this.tokens = tokens;
    browserStorage.write(this.getStorageName(), tokens);
  }

  forgetTokens() {
    this.tokens = null;
    this.userId = '';
    this.isSignedIn = false;
    browserStorage.write(this.getStorageName(), null);
  }

  // Use the sign-in from last time. Twitch also wants this check once every hour.
  // Gives back true if the streamer is still signed in.
  async checkSignIn() {
    if (!this.tokens) {
      this.tokens = browserStorage.read(this.getStorageName());
    }
    if (!this.tokens) {
      return false;
    }
    if (this.tokens.expiresAt < Date.now() + 5 * MILLISECONDS_PER_MINUTE) {
      await this.refreshTokens();
    }
    let owner = this.tokens ? await this.findOwner(this.tokens.accessToken) : null;
    if (!owner && this.tokens) {
      await this.refreshTokens();
      owner = this.tokens ? await this.findOwner(this.tokens.accessToken) : null;
    }
    if (!owner || owner.login !== settings.channel.toLowerCase()) {
      this.forgetTokens();
      return false;
    }
    this.userId = owner.user_id;
    this.isSignedIn = true;
    return true;
  }

  // Ask Twitch who a token belongs to. Gives back null if the token doesn't work.
  async findOwner(accessToken) {
    const answer = await this.send(TWITCH_SIGN_IN_ADDRESS + 'validate', {
      headers: { Authorization: 'OAuth ' + accessToken },
    });
    if (answer.status >= 500) {
      throw new Error('Twitch is having trouble. Try again later.');
    }
    return answer.isOkay ? answer.data : null;
  }

  // A pass works for about 4 hours, and can be swapped for a new one. Each swap
  // works only once, so never start two at the same time.
  refreshTokens() {
    if (!this.runningRefresh) {
      this.runningRefresh = this.swapTokens().finally(() => {
        this.runningRefresh = null;
      });
    }
    return this.runningRefresh;
  }

  async swapTokens() {
    const oldTokens = this.tokens;
    const answer = await this.sendForm('token', {
      grant_type: 'refresh_token',
      refresh_token: oldTokens.refreshToken,
    });
    if (this.tokens !== oldTokens) {
      return; // the streamer signed out while we were waiting
    }
    if (answer.isOkay) {
      this.keepTokens(this.readTokens(answer.data));
    } else if (answer.status === 400 || answer.status === 401) {
      this.forgetTokens(); // Twitch says no, so the streamer has to sign in again
    } else {
      throw new Error('Twitch is having trouble. Try again later.');
    }
  }

  /* ----- [N3] TwitchAccount: asking Twitch for things ----- */

  wait(seconds) {
    return new Promise((whenDone) => {
      setTimeout(whenDone, seconds * 1000);
    });
  }

  // Send a request and read the answer. Gives up after 15 seconds.
  async send(address, details) {
    const stopper = new AbortController();
    const timer = setTimeout(() => stopper.abort(), 15000);
    try {
      const response = await fetch(address, { ...details, signal: stopper.signal });
      const text = await response.text();
      let data = {};
      try {
        data = JSON.parse(text) || {};
      } catch (error) {
        // Some answers are empty, and that is fine.
      }
      return { isOkay: response.ok, status: response.status, data: data };
    } catch (error) {
      throw new Error("The game can't reach Twitch's sign-in right now.");
    } finally {
      clearTimeout(timer);
    }
  }

  // "action" is 'device', 'token' or 'revoke'.
  sendForm(action, facts) {
    const form = new URLSearchParams({ client_id: TWITCH_CLIENT_ID, ...facts });
    return this.send(TWITCH_SIGN_IN_ADDRESS + action, { method: 'POST', body: form });
  }

  // Ask about rewards, using the streamer's pass.
  //   method:  'GET' to read, 'POST' to make something new, 'PATCH' to change it
  //   path:    '' for rewards, or '/redemptions' for the times a reward was used
  //   search:  a list of pairs, such as [['id', '123']]
  async askAboutRewards(method, path, search, contents) {
    const address = `${TWITCH_REWARDS_ADDRESS}${path}?${new URLSearchParams([
      ['broadcaster_id', this.userId],
      ...search,
    ])}`;
    const sendOnce = () =>
      this.send(address, {
        method: method,
        headers: {
          Authorization: 'Bearer ' + this.tokens.accessToken,
          'Client-Id': TWITCH_CLIENT_ID,
          'Content-Type': 'application/json',
        },
        body: contents ? JSON.stringify(contents) : undefined,
      });

    if (!this.tokens) {
      throw new Error('Not signed in.');
    }
    let answer = await sendOnce();
    if (answer.status === 401 && this.tokens) {
      await this.refreshTokens(); // the pass ran out, so get a new one and try again
      if (this.tokens) {
        answer = await sendOnce();
      }
    }
    return answer;
  }
}

/* ----- [N4] RewardController: starting and stopping ----- */

class RewardController {
  constructor() {
    this.rewardId = ''; // empty until the reward is ready
    this.statusText = '';
    this.answers = new Map(); // what we decided about each redemption, by its id
    this.recentViewers = {}; // what chat told us about viewers who just redeemed
    this.isChecking = false;
    this.shouldCheckAgain = false;
    this.checkTimer = null;
    this.hourlyTimer = null;
    this.tryAgainTimer = null;
  }

  // Is this file taking care of the reward? If not, the game only reads chat.
  isActive() {
    return twitchAccount.isSignedIn && this.rewardId !== '';
  }

  // Called when the game starts inside OBS.
  async start() {
    if (!twitchAccount.isAvailable()) {
      return;
    }
    clearTimeout(this.tryAgainTimer);
    const wasSignedIn = browserStorage.read(twitchAccount.getStorageName()) !== null;
    try {
      if (await twitchAccount.checkSignIn()) {
        await this.beginWork();
      } else if (wasSignedIn) {
        this.handleLostSignIn();
      }
    } catch (error) {
      // Probably no internet yet. The game reads chat meanwhile.
      this.statusText = error.message;
      this.tryAgainTimer = setTimeout(() => this.start(), MILLISECONDS_PER_MINUTE);
    }
  }

  // The streamer is signed in, so get the reward ready and start watching it.
  async beginWork() {
    await this.prepareReward();
    this.stopTimers();
    if (this.rewardId) {
      this.checkTimer = setInterval(() => this.checkRedemptions(), 15000);
    }
    this.hourlyTimer = setInterval(() => this.checkEveryHour(), 60 * MILLISECONDS_PER_MINUTE);
    await this.checkRedemptions();
  }

  async checkEveryHour() {
    try {
      if (!(await twitchAccount.checkSignIn())) {
        this.handleLostSignIn();
      }
    } catch (error) {
      // No internet. The next check comes in an hour.
    }
  }

  handleLostSignIn() {
    this.stopTimers();
    this.rewardId = '';
    this.statusText = 'Your sign-in ended. Please sign in again.';
    game.addNews('Twitch sign-in ended');
  }

  stopTimers() {
    clearInterval(this.checkTimer);
    clearInterval(this.hourlyTimer);
    clearTimeout(this.tryAgainTimer);
  }

  async stop() {
    this.stopTimers();
    this.rewardId = '';
    this.statusText = '';
    await twitchAccount.signOut();
  }

  /* ----- [N5] RewardController: making the reward ----- */

  // Find the reward that the game made earlier, or make a new one.
  async prepareReward() {
    this.rewardId = '';
    const isWanted = settings.joinMethod !== 'free';
    const list = await twitchAccount.askAboutRewards('GET', '', [['only_manageable_rewards', 'true']]);
    if (list.status === 403) {
      this.statusText = 'Channel points need a Twitch Affiliate or Partner channel.';
      return;
    }
    if (!list.isOkay) {
      throw new Error('Twitch could not show your rewards. Try again later.');
    }

    const wantedFacts = {
      cost: limitNumber(Number(settings.pointCost) || 1, 1, 1000000000),
      is_enabled: isWanted,
      is_user_input_required: true, // so viewers can type sword, bow or steal
      should_redemptions_skip_request_queue: false, // or refunds are impossible
    };
    let reward = (list.data.data || [])[0];
    if (reward) {
      await this.updateReward(reward, wantedFacts);
    } else if (isWanted) {
      reward = await this.createReward(wantedFacts);
    }

    if (!isWanted) {
      this.statusText = 'Joining is free, so the reward is turned off.';
    } else if (reward) {
      this.useReward(reward);
    }
  }

  // Change the reward only if something is different, such as a new price.
  async updateReward(reward, wantedFacts) {
    const isDifferent = Object.keys(wantedFacts).some((name) => reward[name] !== wantedFacts[name]);
    if (isDifferent) {
      const answer = await twitchAccount.askAboutRewards('PATCH', '', [['id', reward.id]], wantedFacts);
      if (!answer.isOkay) {
        throw new Error('Twitch could not update the reward. Try again later.');
      }
    }
  }

  // Every reward needs its own title, so try another one if the first is taken.
  async createReward(wantedFacts) {
    let answer;
    for (const title of REWARD_TITLES) {
      const facts = { title: title, prompt: REWARD_PROMPT, ...wantedFacts };
      answer = await twitchAccount.askAboutRewards('POST', '', [], facts);
      if (answer.isOkay) {
        return answer.data.data[0];
      }
    }
    const reason = answer.data.message ? ' ' + answer.data.message : '';
    this.statusText = 'Twitch could not make the reward.' + reason;
    return null;
  }

  useReward(reward) {
    this.rewardId = reward.id;
    settings.rewardId = reward.id; // so it also works if the sign-in ends later
    browserStorage.write(saveManager.getRewardName(), reward.id);
    this.statusText = `Signed in. Your reward is "${reward.title}".`;
    if (reward.title !== REWARD_TITLES[0]) {
      this.statusText += ` Please delete your old reward "${REWARD_TITLES[0]}" in Twitch.`;
    }
  }

  /* ----- [N6] RewardController: letting viewers in and refunding ----- */

  // Chat told us that someone just redeemed the reward, so look right away.
  noticeRedemption(message) {
    this.recentViewers[message.id] = message;
    this.checkRedemptions();
    setTimeout(() => this.checkRedemptions(), 2500); // Twitch's list can be a little late
  }

  // Only one check runs at a time, so nobody is let in twice.
  async checkRedemptions() {
    if (!this.isActive()) {
      return;
    }
    if (this.isChecking) {
      this.shouldCheckAgain = true;
      return;
    }
    this.isChecking = true;
    try {
      do {
        this.shouldCheckAgain = false;
        await this.handleWaitingRedemptions();
      } while (this.shouldCheckAgain && this.isActive());
    } catch (error) {
      // No internet for a moment. The next check will catch up.
    } finally {
      this.isChecking = false;
    }
    if (!twitchAccount.isSignedIn && this.rewardId) {
      this.handleLostSignIn();
    }
  }

  // Get everyone who redeemed and has no answer yet, the longest wait first.
  async handleWaitingRedemptions() {
    const rewardId = this.rewardId;
    const list = await twitchAccount.askAboutRewards('GET', '/redemptions', [
      ['reward_id', rewardId],
      ['status', 'UNFULFILLED'],
      ['first', '50'],
    ]);
    if (list.status === 404) {
      this.rewardId = '';
      this.statusText = 'Your reward was deleted. Refresh the game in OBS to make a new one.';
      return;
    }
    if (!list.isOkay || !this.isActive()) {
      return;
    }

    const accepted = [];
    const refunded = [];
    for (const redemption of list.data.data || []) {
      if (!this.answers.has(redemption.id)) {
        this.answers.set(redemption.id, this.letViewerIn(redemption));
      }
      const group = this.answers.get(redemption.id) ? accepted : refunded;
      group.push(redemption.id);
    }
    // If one of these fails, the same viewers are on the next list, and the
    // answer we already gave is simply sent again.
    await this.sendAnswer(rewardId, accepted, 'FULFILLED');
    await this.sendAnswer(rewardId, refunded, 'CANCELED'); // Twitch gives the points back
  }

  // Gives back true if the viewer got what they paid for.
  letViewerIn(redemption) {
    // Someone who redeemed long ago, while the game was closed, has probably left.
    const age = Date.now() - Date.parse(redemption.redeemed_at);
    if (age > KEEP_PARTY_HOURS * MILLISECONDS_PER_HOUR) {
      return false;
    }
    const id = redemption.user_login;
    const viewer = this.recentViewers[id] || {
      id: id,
      name: String(redemption.user_name || id).slice(0, 14),
      color: '',
      isSubscriber: false,
    };
    delete this.recentViewers[id];
    const fightStyle = chatController.findFightStyle(String(redemption.user_input).toLowerCase());
    return game.join(viewer, fightStyle, true, true);
  }

  async sendAnswer(rewardId, redemptionIds, status) {
    if (redemptionIds.length === 0) {
      return;
    }
    const search = [['reward_id', rewardId], ...redemptionIds.map((id) => ['id', id])];
    await twitchAccount.askAboutRewards('PATCH', '/redemptions', search, { status: status });
  }
}
