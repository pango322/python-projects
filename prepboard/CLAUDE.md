# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

Prepboard is a chess preparation app that runs in the browser. It imports a player's Chess.com games (or a PGN/JSON file), shows exact-path repertoire statistics for each position, and runs Stockfish 19 locally in a WebAssembly worker. It has no build step. `serve.py` (Python standard library only) serves `dist/` with `Cache-Control: no-cache`. It also stores imported games in `database/<user>.json` through `GET`/`PUT /api/player/<user>`. The database is capped at 2 GB: when full, the player visited longest ago (oldest file time) is evicted first, and a player bigger than the cap isn't stored. `dist/` still works under a plain static server; the database calls just fail quietly.

## Commands

- Run: `./prepboard [port] [-d]` (runs `python3 serve.py <port>`; default port 8780; `-d` runs it in the background). Serve it over HTTP. Opening `index.html` as a `file://` page breaks the module workers.
- Test: `npm test` runs `node --test tests/core.test.mjs`
- Run a single test: `node --test --test-name-pattern="PGN parser" tests/core.test.mjs`
- Syntax-check the UI: `node --check dist/app.js`

There is no linter or bundler.

## Architecture

`dist/` holds the source and is served as-is (ES modules). Don't treat it as build output. Its code is written as dense, minified-style one-liners: one function per line, with no formatting. Keep edits in that style unless asked to reformat.

- `core.mjs`: pure logic with no DOM, shared by the UI, the parser worker and the tests.
  - `parseGame(raw, username)` turns a Chess.com game object (or `{pgn}`) into `{color, outcome, speed, moves (UCI), sans, ...}`. It returns `null` for variants, unfinished games and games where the username isn't a player.
  - `summarize(games, path, color, speed, horizon)` produces the next-move rows (likelihood, win rate, branches).
- `parser.js`: a module Web Worker that runs `parseGame` over imported games and posts progress messages.
- `app.js`: all UI. It handles board rendering (HTML squares plus an SVG overlay for marks and arrows), move input, Chess.com API fetches with retry and abort, IndexedDB caching, the sample data, and the Stockfish worker.
- `aura/`: the self-contained Aura header button. The star always throws flares; clicking it toggles `body.solar` (the orange board theme, styled in `style.css`); hovering dims the page. `aura.css` holds its layout, `aura.js` the button, hover/toggle logic and the WebGL star shader, `flares.js` the procedural flare simulation (a "fire hose" nozzle fires plasma parcels with a ramping launch speed under gravity and magnetic bending; the line through the parcels in firing order forms the growing ring, drawn on the GPU as braided glowing ribbons), and `gl.js` a shader-compile helper. Tuning constants are `STAR` in `aura.js` and `FLARE_CFG` in `flares.js`. It is independent of `app.js`.
- `vendor/`: bundled `chess.js` and Stockfish 19.0.1 lite builds, copied from the npm packages. Nothing at runtime loads from `node_modules`. `app.js` loads the multi-threaded `stockfish-19-lite.{js,wasm}` with `Threads` = all CPU threads when `crossOriginIsolated` is true. `serve.py` makes the page isolated with `Cross-Origin-Opener-Policy: same-origin` and `Cross-Origin-Embedder-Policy: credentialless`; `credentialless` keeps the Google Fonts `@import` working. Otherwise it falls back to `stockfish-19-lite-single.{js,wasm}`.

Key state in `app.js`: `games` (parsed records), `timeline` (UCI moves played on the board), `cursor` (index into `timeline`), and `color` (the inspected player's side). `refresh()` re-renders the board, re-runs `summarize`, and requests engine analysis.

Data flow for an import:
1. Fetch the Chess.com monthly archive list, then read archives from newest to oldest.
2. `loadStore` gets the player's stored months from `serve.py`. `getArchive` uses a stored month only if it was `final`, meaning it was saved after the month ended. Anything else is fetched from Chess.com. `saveStore` writes the months back once the import finishes or is cancelled.
3. Remove duplicates by uuid or url, then send the games to the `parser.js` worker.
4. Save the parsed games in IndexedDB as `session`.

## Invariants (from README)

These define the app's behavior. Keep them intact when changing the code.
- Likelihood, win rate and branches use the exact move sequence; transpositions are never merged into them. Games that reached the same position by another move order appear only in the separate "Other routes" column. A position is identified by piece placement and side to move (`fenKey` / `positionKeys` in `core.mjs`).
- Likelihood = games with that next move / matching games that have any next move. Games that end at the current path are counted separately and excluded from that denominator.
- Win rate always belongs to the imported player. Draws are shown separately.
- Engine scores are always from White's point of view. Stockfish runs with MultiPV 3.
- Branches = distinct suffix move sequences after a move, up to game end or the optional 8/16/24-ply horizon. Identical paths count once, and a game ending on that move counts as one empty path.
- Sample data is synthetic and must always be labeled as a sample, never presented as a real player's games.

## Repo notes

- The git root is the parent directory (`python projects/`), not `prepboard/`.
- `prepboard-portable.zip` is a hand-made distributable of `dist/`. Nothing regenerates it automatically.
- Stockfish is GPL-3.0 and chess.js is BSD-2-Clause. Their license files live in `dist/vendor/` and are linked from `dist/licenses.html`.
