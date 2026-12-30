# Backseat Bottom Bar Brigade

A tiny pixel-art adventure that runs along the bottom of a Twitch stream. Viewers join the party with channel points, then travel, fight and share the treasure together.

- [I just want to use it on my stream](#use-it-on-your-stream)
- [What am I allowed to do with it?](#license)

## Use it on your stream

You only need one file: **`backseat-brigade-setup.html`**.

1. Download `backseat-brigade-setup.html` and open it in your browser.
2. Follow the steps on the page.
3. Click **Save my OBS file**.
4. In OBS, add a **Browser** source. Tick **Local file** and choose the file you saved. Set the width to 1920 and the height to 210, and place it at the bottom of your screen.

### Get a newer version

1. Download the new `backseat-brigade-setup.html` over your old one, in the same folder, and open it. Your settings are still there.
2. Click **Save my OBS file**, and save it over your old OBS file, with the same name in the same place.
3. In OBS, select the source and click **Refresh**.

Your viewers' heroes, gold and gear stay. If you want to be extra safe, make a backup first: right-click the source in OBS, choose **Interact**, move the mouse over the game, and click **Back up**.

### Which file do I need?

Every file starts with a list of what is inside it. Each section has a code, such as [H2]. Press Ctrl+F (Cmd+F on a Mac) and search for that code to jump there.

**Things you can easily change or add: the `content` folder**

| File | What is inside |
| --- | --- |
| `content/game-settings.js` | [G1] Version number<br>[G2] The party and saving<br>[G3] Fighting styles<br>[G4] Difficulty and enemies<br>[G5] Gold, prices and items<br>[G6] Words that viewers can type in chat<br>[G7] The three ready-made parties<br>[G8] Settings for someone who opens the game for the first time<br>[G9] Colors for messages<br>[G10] Test viewers<br>[G11] Twitch sign-in |
| `content/heroes.js` | [H1] Colors for skin, hair and clothes<br>[H2] Main characters<br>[H3] Teams that viewers join, and the names of their items<br>[H4] Heads<br>[H5] Bodies |
| `content/enemies.js` | [E1] How strong each kind of enemy is<br>[E2] Enemy groups<br>[E3] Heads |
| `content/pets-and-treasure.js` | [P1] List of pets<br>[P2] Animal colors and legs<br>[P3] Animal patterns<br>[P4] List of treasure |
| `content/scenery.js` | [S1] How scenery works<br>[S2] Tools for painting, such as trees and roads<br>[S3] Forest, hills and castle (Ranger party)<br>[S4] Meadow, graveyard and hall (Medieval party)<br>[S5] Moon, city and starship (Sci-fi party)<br>[S6] Building a place |

**Facts and rules: the `models` folder**

| File | What is inside |
| --- | --- |
| `models/fighters.js` | [F1] Numbers about fighting<br>[F2] Fighter: walking, attacking and getting hurt<br>[F3] Hero: levels, gear and gold<br>[F4] StreamerHero: kneels instead of leaving<br>[F5] Enemy |
| `models/game-rules.js` | [R1] Village: grows when viewers give gold<br>[R2] WaitingLine: viewers who are waiting for a place<br>[R3] Game: facts about what is happening right now<br>[R4] Game: questions about the party<br>[R5] Game: joining and leaving<br>[R6] Game: stages, waves and treasure<br>[R7] Game: where everyone stands, and healing<br>[R8] Game: messages<br>[R9] Game: starting again from a save |
| `models/streamer-settings.js` | [M1] The 13 cards of the "Your look" section<br>[M2] Reading and remembering settings<br>[M3] Names shown in the game<br>[M4] Questions about the chosen look |
| `models/saves-and-backups.js` | [B1] SaveManager: names used in the browser's memory<br>[B2] SaveManager: saving and loading the game<br>[B3] SaveManager: safety copies<br>[B4] BackupManager: making and reading backups<br>[B5] DataCleaner: making sure data is safe to use<br>[B6] OldVersionReader: data from versions 1.0 to 1.5 |

**What you see: the `views` folder**

| File | What is inside |
| --- | --- |
| `views/pixel-art-tools.js` | [A1] Sizes<br>[A2] Mixing colors<br>[A3] PixelPicture: a sheet to draw on<br>[A4] Colors and stances of a character<br>[A5] CharacterArtist: draws heroes and enemies<br>[A6] PetArtist: draws pets<br>[A7] TreasureArtist: draws treasure |
| `views/own-pictures.js` | [O1] How pictures are stored<br>[O2] OwnPictureLibrary: finding and preparing pictures<br>[O3] OwnPictureLibrary: cutting, resizing and coloring<br>[O4] OwnPictureLibrary: reading a file<br>[O5] Lists of weapons and poses<br>[O6] PictureAnimator: making all 20 poses<br>[O7] PictureAnimator: finding legs and hands<br>[O8] PictureAnimator: drawing one pose<br>[O9] PictureAnimator: weapons and effects |
| `views/game-world.js` | [W1] ArtworkLibrary: gets all drawings ready<br>[W2] GameWorldView: small drawing helpers<br>[W3] GameWorldView: the whole world, in order<br>[W4] GameWorldView: scenery<br>[W5] GameWorldView: heroes and enemies<br>[W6] GameWorldView: the streamer's own pictures<br>[W7] GameWorldView: treasure and pet<br>[W8] GameWorldView: things that fly |
| `views/text-and-panels.js` | [X1] PanelView: small drawing helpers<br>[X2] PanelView: the whole screen, in order<br>[X3] PanelView: names and floating numbers<br>[X4] PanelView: the left and right panels<br>[X5] PanelView: the message at the top |
| `views/setup-page.js` | [V1] SetupPageView: settings and messages<br>[V2] LookCardsView: the three ready-made parties<br>[V3] LookCardsView: the 13 cards<br>[V4] LookCardsView: extra choices for own pictures<br>[V5] LookCardsView: names and colors<br>[V6] LookCardsView: the moving pictures on the cards |

**Reacting to chat, clicks and time: the `controllers` folder**

| File | What is inside |
| --- | --- |
| `controllers/twitch-chat.js` | [K1] ChatController: connecting to Twitch<br>[K2] ChatController: reading Twitch's message format<br>[K3] ChatController: understanding what viewers type<br>[K4] ChatController: commands for viewers<br>[K5] ChatController: commands for the streamer and moderators |
| `controllers/twitch-sign-in.js` | [N1] TwitchAccount: signing in and out<br>[N2] TwitchAccount: staying signed in<br>[N3] TwitchAccount: asking Twitch for things<br>[N4] RewardController: starting and stopping<br>[N5] RewardController: making the reward<br>[N6] RewardController: letting viewers in and refunding |
| `controllers/setup-page-buttons.js` | [U1] SetupPageController: connecting every box and button<br>[U2] SetupPageController: the channel and testing<br>[U3] SetupPageController: making the OBS file<br>[U4] SetupPageController: changing the look<br>[U5] SetupPageController: restoring a backup<br>[U6] StreamToolsController: the buttons inside OBS |
| `controllers/game-clock-and-sound.js` | [C1] SoundPlayer: plays sounds<br>[C2] The list of sounds<br>[C3] GameController: one frame at a time<br>[C4] GameController: traveling, fighting and resting<br>[C5] GameController: things that fly, the pet and messages<br>[C6] GameController: test viewers<br>[C7] GameController: starting<br>[C8] Making every object |

**The main folder**

| File | What is inside |
| --- | --- |
| `index.html` | [I1] Your channel<br>[I2] Your channel point reward<br>[I3] Your look<br>[I4] Put it on stream<br>[I5] Back up and restore<br>[I6] Try it<br>[I7] Lists of commands<br>[I8] Licenses and version<br>[I9] The game<br>[I10] The list of code files |
| `styles.css` | [Y1] The lettering and the colors<br>[Y2] The columns, headings and text<br>[Y3] Boxes, menus, buttons and messages<br>[Y4] The "Your look" section<br>[Y5] The game strip, and how it looks inside OBS<br>[Y6] Phones and other narrow screens |
| `shared-tools.js` | [T1] Numbers and lists<br>[T2] Checking what kind of thing something is<br>[T3] Dates and words<br>[T4] Making pieces of the page<br>[T5] Canvases and pictures<br>[T6] The browser's memory<br>[T7] Joining the project's files into one |
| `join-files.html` | [J1] The page<br>[J2] ProjectChecker: looks for mistakes<br>[J3] JoinPage: what the buttons do |
| `LICENSE.txt` | What people may do with the game. The same text is in `index.html`, so change both |
| `backseat-brigade-setup.html` | The finished single file. It is made by the joining page, so don't edit it by hand. |

### How the files work together

The files are sorted in a common way called **MVC**, which stands for Model, View, Controller. **Content** is an extra group for the parts you are most likely to change.

| Folder | What it does | Like in a board game |
| --- | --- | --- |
| `content` | Lists of characters, places and settings | The cards |
| `models` | Knows the facts and the rules | The rule book |
| `views` | Draws what you see | The board and pieces |
| `controllers` | Reacts to chat, clicks and time | The players taking turns |

Here is what happens when a viewer types `!bow`:

1. `controllers/twitch-chat.js` receives the message and sees that it means "bow".
2. `models/game-rules.js` finds the viewer's hero and changes how they fight.
3. `views/game-world.js` draws the hero with a bow.

### Words you will see in the code

| Word | What it means |
| --- | --- |
| `const` | A name for something that is not replaced later |
| `let` | A name for something that can change, like a score |
| `function` | A list of steps with a name, so it can be used again |
| `class` | A plan for making things of one kind, such as `Hero` |
| object | One thing made from that plan, such as Anna's hero |
| `this` | "Me": the object that is doing something |
| `extends` | "Is a special kind of". A `Hero` is a special kind of `Fighter` |
| `// text` | A note for people. The computer skips it |

Counting starts at 0 in code, so the first thing in a list is number 0.

## Turn on Twitch sign-in

Sign-in lets the game make the channel point reward and refund viewers by itself. It stays off until the game has a Client ID.

Each streamer signs in once, inside OBS. Their sign-in stays on their computer. It is never written into the OBS file or a backup.

## License

Copyright 2026 RangerElite1620. All rights reserved.

You may use the game for free on your own streams and in your own videos, including ones that earn money. You may not sell it, share copies of it, or release something based on its code or artwork without written permission. To share the game, share a link to this page. The full text is in `LICENSE.txt`.

## Font

The lettering is [Jersey 15](https://github.com/scfried/soft-type-jersey), used under the SIL Open Font License. The license is in `fonts/font-license.txt` and must stay with every copy of the game.
