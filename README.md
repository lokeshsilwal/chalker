# Chalker

A darts scorer that installs on your phone and works without a connection.

- 301, 501 and 701 (straight or double in, double or any out), with suggested finishes from 170 down
- Cricket: standard, cut-throat or no points
- Around the clock, with an optional skip-ahead rule
- 1 to 8 players, matches up to first to 5 legs
- Saved player names, with wins, averages, best finish and 180s
- Rules for every game, also available in the middle of one
- Tap a dartboard or use number keys, and undo as many darts as you like

## Put it on GitHub

1. Create a new **public** repository at https://github.com/new, for example `chalker`.
2. Choose **uploading an existing file** and add every file from this folder. `index.html` must be at the top level, not inside a subfolder.
3. Press **Commit changes**.
4. Go to **Settings > Pages**. Under **Branch** pick `main` and `/ (root)`, then press **Save**.
5. After a minute or two your app is at `https://YOUR-USERNAME.github.io/chalker/`.

## Install it on your phone

Open that address on your phone, then:

- **iPhone or iPad:** in Safari, tap Share, then Add to Home Screen. Do this before adding names, because the installed app keeps its own list.
- **Android:** in Chrome, tap Install at the bottom of the Play screen, or open the menu and choose Install app or Add to home screen.

Names and games are stored only on that phone. Clearing the browser's site data, or removing the app, can delete them.

## Change it

There is nothing to build. Edit a file on GitHub and commit. Phones pick up the change in the background, so it can take a couple of openings to appear.

| File | What it does |
| --- | --- |
| `engine.js` | Scoring and finishes |
| `rules.js` | Text of the Rules section |
| `app.js`, `style.css` | Screens and looks |
| `sw.js` | Offline use |
| `engine.test.js` | Scoring tests: `node engine.test.js` |

The font is Sofia Sans, under the SIL Open Font License (`FONT-LICENSE.txt`).
