# LVT Game Hub — browser build

Rebuild of the Branding-approved **LVT Prizes** kiosk (v0.3.0 Mac app) as a plain website, so it runs in any
modern browser with no Mac in the loop. Stack: React 19 + TypeScript + Vite, wheel drawn with Konva.

## Run it

Node is installed locally in `../.tools/node` (portable, nothing system-wide).

```bash
export PATH="$PWD/../.tools/node/bin:$PATH"
npm run dev        # http://localhost:5173
npm run build      # outputs dist/ — static files, any web host works
```

`dist/` uses relative paths, so it can be served from any folder or sub-path.

## Prize wheel

- Tap the small LVT logo → passcode keypad → settings. Counts and win % are saved in the browser (localStorage).
- Settings can be exported/imported as JSON. Put an export at `config/prize-wheel.json` beside `index.html` and any
  browser with nothing saved starts from it.
- Visuals, motion, sounds and prize artwork come from the approved build; see `src/art/` and `public/`.
- Extras carried over from the previous version: add/remove/reorder prizes (2–12), per-prize colours and artwork,
  custom header/background/SPIN image, confetti (off by default), configurable passcode and win-screen time.

## Hub

- Game picker with the earlier hub's features: editable title/subtitle, per-game title/description/accent/card image,
  show/hide per game, background, idle screensaver, deep links (`index.html#prize-wheel`), home button, export/import.
- Tap the small LVT logo for settings (keypad). Shared setup: `config/hub.json` (newest wins over a browser's saved copy).
  The previous hub's saved settings in the browser are picked up automatically (same storage key).
- Prize Wheel, Plinko, Match & Win, Press Your Luck and Catch the Criminal are rebuilt in the approved style. The other two games are the earlier standalone pages in
  `public/legacy/`, opened full-screen in a frame until each is rebuilt. They have **not** been restyled.

## Plinko

- Physics ported unchanged (fixed 60 Hz, ~5 s drop). Tap the launch band to drop; logo → keypad → settings.
- Bins = prizes with stock; a bin leaves the board at 0. Plinko is physical luck: **it has no win-% control**, unlike the wheel.
- Prize counts are **shared** between the wheel, Plinko, Match & Win, Press Your Luck and Catch the Criminal, matched by prize id (stored under `lvt_inventory_v1`). A win in one game lowers the count in the other. A custom prize only shares if both games use the same id.
- First time a game joins the shared stock, counts merge: a prize only one game had stocked takes that count; both nonzero → the smaller; a 0 on either side yields to the other's number. After that, the shared number wins and stale per-game counts are ignored.
- Shared setup file: `config/plinko.json`.
- A browser that ran the earlier Plinko page has its saved prizes converted automatically.

### Match & Win
- Flip two cards; a match wins that prize (count −1, shared stock). One pair per 10 in stock (at least one per stocked prize), up to 25 pairs / 50 cards; the board reshuffles after each win. Settings: prizes and counts, card face/back, line under the logo, background, confetti, auto-close, passcode, export/import (`config/match-win.json`). An earlier page's saved setup (`matchWinConfig_v1`) is migrated on first load.

### Press Your Luck
- 18 squares around a 4×7 board, each a prize or a Whammy (tap a square in settings to change it). SPIN, then STOP: the board decelerates onto a square chosen up front. The Whammy slider (0–40%) is the total chance of any Whammy; the rest splits evenly across live prize squares. A prize with no stock shows SOLD OUT and can't be landed on.
- Styled to match the approved Prize Wheel: pixel background, header art + LVT logo, the approved SPIN button (becomes STOP while spinning), palette-coloured prize cards with crisp icons/labels, and the approved win screen. The earlier page's MKG board/tile artwork was removed on purpose. The Whammy screen (red, tilted "WHAMMY!", character, "spin again") is an extension of that look, not a Branding-approved asset: **needs Branding sign-off**.
- Settings: Whammy odds, 18-square board editor, prizes (label, count, win text, colour, card picture, win artwork), tagline, background image/colour, SPIN picture, Whammy icon/character/colour, confetti, auto-close, passcode, export/import. Whammy art lives in `public/pyl/`.
- Saved under `lvt_press_your_luck_v2`. Setups saved by the previous version of this rebuild (v1 key) are **not** carried over; the original page's setup (`lvt_press-your-luck_v1`: prizes, counts, layout, odds, tagline) still migrates. Shared setup file: `config/press-your-luck.json`.

### Catch the Criminal
- Night scene with a searchlight: tap to flash the spotlight; the nearest criminal inside it is caught, hands over the prize it carries (stock −1, shared) and the approved win screen follows. One criminal per 5 of a prize in stock (rounded up), up to a cap on screen; with stock over the cap every prize keeps one runner first.
- Criminals roam below the header art. Figure size, speed presets and the spotlight radius are in stage pixels as on the earlier page (figure 58 px). Settings: prizes and counts, speed, cap, spotlight, look (figure/pixel/emoji), figure and searchlight images (their flat backgrounds are removed in the browser), night image, beam colour, music, export (`config/catch-the-criminal.json`). The earlier page's saved setup (`lvt_catch-the-criminal_v1`) is migrated on first load.

## Presets

`public/config/presets/prize-wheel.previous-prizes.json` — the five prizes (and stock/odds) from the previous wheel,
using the approved artwork. To use it: import it in the wheel settings, or copy it to `config/prize-wheel.json`.

## Not done yet

Rebuilding Spotlight Shooter and Retro Jump in the approved style.
