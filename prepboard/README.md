# Prepboard
A portable chess preparation app with Chess.com imports, exact-path repertoire statistics, and local Stockfish 19.0.1 analysis.

## Run on EndeavourOS, macOS or Windows
Requires Python 3; all browser dependencies are already included in `dist/`.

1. From the `prepboard` folder, run:
   ```bash
   ./prepboard 8780
   ```
   This is the same as `python3 serve.py 8780`. From another folder, run `cd "/home/pango322/Desktop/python projects/prepboard" && ./prepboard 8780`. On Windows, run `py serve.py 8780`.
2. Leave the terminal open. It should say `Prepboard at http://localhost:8780`. Stop it with Ctrl+C. Add `-d` (`./prepboard 8780 -d`) to run it in the background instead: it prints a `kill <PID>` command to stop it. With no port it uses 8780.
3. Open http://localhost:8780 in Firefox or Chrome.

If the terminal says `Address already in use`, another server is already on that port: use another number, such as 8781.

`serve.py` keeps every imported player's Chess.com games in the `database/` folder, so later imports only download games that aren't stored yet. The folder is capped at 2 GB. When it's full, the player you opened longest ago is removed first. A player whose games alone exceed 2 GB isn't stored. If the folder is deleted, it's recreated empty. The plain `python3 -m http.server 8780 --directory dist` still runs the app, but without the database: every import downloads from Chess.com again.

No npm installation or build is needed to use the app. Do not open index.html directly: browser workers need an HTTP origin. The chess board and engine run locally. Live game imports require internet. Imported Chess.com games are kept in `database/` (see above). The last loaded game set is kept in browser IndexedDB, which is specific to the site's origin, so each port has its own. Export a Prepboard JSON file to move a database between the hosted and local version. PGN import requires the target username in the input, matching its White/Black headers.

## Use
Find a Chess.com username, choose a recent-game count, import. Full history reads all monthly archives sequentially and sets the exact slider maximum to standard chess records available through the API. No artificial career cap; memory, browser storage and the API's availability remain practical limits. Requests retry temporary failures and support cancellation. Completed monthly archives are read from `database/`. The current month, and any month saved while it was still in progress, is downloaded again. The API may lag behind the website.

The board supports click-click and drag-drop legal moves, castling, en passant, selectable promotions, flipping, move navigation, right-click square highlighting, right-drag arrows including knight L-shapes. Shift selects red; Alt selects blue. Left-click clears annotations.

The imported player is filtered by White/Black and time control. On that player's turn, the database shows their moves. On the opposite turn it shows opponent replies. Win rate ALWAYS belongs to the imported player. Engine scores ALWAYS belong to White. Stockfish has three PVs and configurable search depth. Under `./prepboard` (`serve.py`), the multi-threaded engine uses all CPU threads; under a plain static server it falls back to one thread. The ↗ Arrow toggle draws the engine's best move on the board. When every game on the current line was against the same opponent, the opponent's Chess.com username replaces "Opponent" above the board. Hover/focus a PV move to preview; click to play through it.

## Definitions
- Matching is by exact move sequence, not transposition-merged position. The "Other routes" column separately counts games that reached the same position (same pieces, same side to move) by a different move order. Clicking it switches the move history to the most common of those orders.
- Likelihood = games with that next move / matching games with any next move.
- Win rate = target-player wins / games with that next move. Draws are displayed separately.
- Branches = distinct suffix move sequences AFTER that move, ending at game end or an optional 8/16/24-ply horizon. Duplicate paths count once. Results do not affect path identity. A game ending on that move contributes an empty continuation, counted as one recorded path.
- Ended games are reported separately and excluded from the next-move denominator.
- Variants, non-standard starting positions, unfinished PGNs, and malformed games are excluded and reported.
- Sample data is synthetic and clearly labeled. It is never presented as a real player's games.

## Develop and test
ES modules; no build step. `npm test` runs statistics, parsing, and special-move tests. `node --check dist/app.js` checks app syntax. `core.mjs` handles statistics; `parser.js` runs PGN parsing in a worker. Stockfish uses a separate single-threaded WebAssembly worker (no cross-origin isolation requirement).

Browser QA: legal move interaction, engine output, Chess.com archives and sample imports, sorting, annotations, navigation. There is no native desktop wrapper yet. Browser-local architecture provides portability without a server or credentials.

## Licenses
Stockfish.js 19.0.1 is GPL-3.0. The binary and license are bundled under dist/vendor. Corresponding source and build instructions: https://github.com/nmrugg/stockfish.js/tree/v19.0.1 . chess.js is BSD-2-Clause, with its license bundled. This independent app is not affiliated with Chess.com. The board uses system chess glyphs and an independent palette.
