# Change log

Every edit records the exact text before and after, so it can be reverted by hand.

## 2026-11-30 — Depth number box and smart forward button

**Engine depth: dropdown → number box**
- `dist/index.html`: `<select id="depth"><option value="14">Depth 14</option><option value="18">Depth 18</option><option value="22">Depth 22</option></select>` → `<input id="depth" type="number" min="1" value="14">`
- `dist/style.css`: `.enginemeta select{width:95px;margin-left:auto;padding:6px;font-size:10px}` → `.enginemeta #depth{width:70px;margin-left:auto}` (it now looks like the game-count box)
- `dist/app.js`: `$('depth').onchange=requestAnalysis;` → a handler that rounds the value to a whole number of at least 1 (falling back to 14) and then restarts the analysis.

**Forward button (› and the → key)**
- When you've stepped back, forward still replays the moves you already played, so lines you edited on the board are kept.
- When you're at the end of your moves, forward plays the top move in the move list (whatever the current sort puts first). If only one past game reaches this position, that top move is the one that game played, so repeated presses follow that game.
- `dist/app.js` changes:
  - Added `topMove=null` to the main `let` declaration.
  - In `renderStats`, after sorting: `topMove=rows[0]?.uci||null;` plus updating whether `next` is disabled.
  - In `renderBoard`: `$('next').disabled=$('end').disabled=cursor===timeline.length;` → `$('end').disabled=cursor===timeline.length;$('next').disabled=$('end').disabled&&!topMove;`
  - Added `function forward()`. `$('next').onclick` and the ArrowRight key now call `forward` instead of `navigate(cursor+1)`.

## 2026-11-30 — Recent-games slider max and full-history scan

- `dist/app.js`, `findPlayer`: the slider max is no longer hard-coded to 1000. After the archive list loads, the app fetches `https://api.chess.com/pub/player/<u>/stats` and adds up win+loss+draw for daily, rapid, blitz and bullet. That total becomes `$('count').max`, the slider value is capped to it, and `#rangeinfo` reads "~N rated games on record…". If the stats request fails, the max falls back to 1000.
  - Removed: `$('count').max=1000;` and `$('rangeinfo').textContent='Exact maximum requires scanning the monthly archives.';`
  - Unrated games aren't in that record, so you can still type a larger number in the box. "Scan full history" still sets the exact max.
- Added `estimate=1000` to the main `let` declaration. In `countChange`, `Math.max(1000,v)` → `Math.max(estimate,v)`.
- `importGames`: `const u=await findPlayer();` → `const u=await findPlayer();if(full)countChange(+$('count').max);` so the slider jumps to its limit as soon as a full scan starts. The scan itself is unchanged and still reads every monthly archive.
- Forward button: no code change. In headless Chrome, a one-game database followed the game to its last move, the button disabled itself there, and replaying after going back still worked.

## 2026-11-30 — Lock onto the game when only one matches

- `dist/app.js`, `renderStats`: added right after the `summarize(...)` call:
  `if(s.matched===1&&cursor===timeline.length){const g=games.find(...same color/speed/path filter...);if(g&&g.moves.length>cursor){timeline=[...g.moves];renderBoard();}}`
  When you reach the end of your moves and exactly one game matches, the rest of that game is added to the move timeline, so ›, ›| and → step through it. It also appears in the move list under the board.
- Unlocking needs no extra code: playing any move from a position calls `play()`, which already cuts off the timeline after that point. If you play a different move, whether you're on the locked game or after going back, the rest of the game is dropped.
- To undo: delete that one `if(...)` block.

## 2026-11-30 — Position setup and "Other routes" (transpositions)

**History:** reverted once the same day after the page failed to load in your browser, then re-applied unchanged at your request. The two fixes found in testing are included: the palette strip uses the board's green square color, and the status reads "reached in N games" when only one move order exists.

Backup of `dist/` from just before this change: `/tmp/claude-1000/-home-pango322-Desktop-python-projects-prepboard/05bb6934-f963-4281-a12a-05e750948adb/scratchpad/dist-before-setup` (temporary, cleared on reboot).

**`dist/core.mjs`**: added at the end, with no other edits:
- `fenKey(fen)`: a number identifying a position. It uses piece placement and side to move only, ignoring castling rights, en passant and move counters.
- `positionKeys(moves)`: the key after each ply of a UCI move list. It updates its own small board, so it's fast (about 0.15 s for 7,201 games).

To undo: delete the last 5 lines, from `const PI=` to the end.

**`dist/index.html`**:
- Added `<button id="setup" class="wide">⚙ Set up position</button>` as the first child of `<aside class="analysiscolumn">`.
- Added `<div id="editor" hidden>…</div>` (palette, to-move buttons, Clear / Start position / Cancel / Done, hint) just before `<div class="navigation">`.
- Table header: added `<span>Other routes</span>` after `<span>Branches</span>`.

**`dist/style.css`**:
- `.tablehead,.movevalues` grid: `.65fr 1fr .85fr .8fr` → `.65fr 1fr .85fr .8fr .8fr`.
- New rules appended at the end of the file: from `#setup{` through `.otheronly .san{…}`.

**`dist/app.js`**:
- Import line now also imports `fenKey,positionKeys`.
- `let` line: added `startFen=null,editing=null,tool='P',editTurn='w'`.
- `boardHTML`: `last=timeline[cursor-1]` → `last=!editing&&timeline[cursor-1]`.
- `renderBoard`: draws `editing||chess`, the label reads "Set-up position" when `startFen` is set, and the history replays from `startFen`.
- `navigate`: `new Chess()` → `new Chess(startFen||undefined)`.
- Resets: `startFen=null;` was added before `timeline=[]` in `parse`, `demo` and the file import.
- Board pointerdown, square Enter key and the global arrow keys: when `editing` is set, clicks go to `editClick`, and arrow keys do nothing.
- `renderStats` was replaced by `otherRoutes()` + `follow()` + a new `renderStats`. The differences:
  - With a set-up start (`startFen`) the exact stats use no games.
  - Every move row gets an `Other routes` cell (`+N` and win %, blue).
  - Moves played only after other move orders become extra blue rows below.
  - Clicking a blue cell or row calls `follow()`, which switches the history to the most common move order and plays the move.
- New block before `demo();initEngine();`: `posIndex()` (built once per game set), plus the editor: `editRender`, `editClick`, `editStop`, `editDone`, the palette and button handlers.
  - `editDone` checks the position is legal (via chess.js, plus "side not to move is in check").
  - If imported games reached the position, it loads the most common move order. Otherwise it starts the board from that position (engine only).
  - Castling rights are inferred from kings and rooks standing on their starting squares.

**`tests/core.test.mjs`**: a new test checks position keys against chess.js through castling, en passant, promotion and a transposition.

**README.md / CLAUDE.md**: the "transpositions are not merged" lines now mention the separate Other routes column.

## 2026-11-30 — Setup editor visibility and impossible-position check

Backup of `dist/` from just before this change: `/tmp/claude-1000/-home-pango322-Desktop-python-projects-prepboard/05bb6934-f963-4281-a12a-05e750948adb/scratchpad/dist-before-setupfix` (temporary).

- **Problem 1:** clicking "Set up position" seemed to do nothing. The editor opened below the visible part of the window, and the board looked the same.
  - `dist/app.js`, `$('setup').onclick`: added `$('setup').textContent='✕ Close setup';` and, after `editRender();`, `$('editor').scrollIntoView({behavior:'smooth',block:'nearest'});`.
  - `dist/app.js`, `editStop`: added `$('setup').textContent='⚙ Set up position';` right after `editing=null;`.
  - `dist/style.css`: appended `.editing #board{outline:3px solid var(--green);outline-offset:2px}`, a green outline around the board while editing.
- **Problem 2:** Stockfish crashed ("Engine unavailable" until a reload) on positions with more than 32 pieces. chess.js doesn't check piece counts.
  - `dist/app.js`, `editDone`: after `new Chess(fen);`, a loop rejects more than 16 pieces or more than 8 pawns for either side, shown as "Illegal position: White has more than 16 pieces" (or "8 pawns").
- To undo: remove those snippets, or copy the backup folder over `dist/`.

## 2026-11-30 — Launch instructions

- `README.md`, "Run on EndeavourOS, macOS or Windows": steps 1–5 were rewritten to use `cd "/home/pango322/Desktop/python projects/prepboard" && python3 -m http.server 8780 --bind 127.0.0.1 --directory dist` and http://localhost:8780. They add the Ctrl+Shift+R tip and an "Address already in use" note. The old step 3 was cut off mid-command (`--directory ` with nothing after it).
- `myreadme.txt`: the old line `dist\`).python3 -m http.server 8765 --bind 127.0.0.1 --directory dist       and open port http://localhost:8765` was replaced with the same command, port 8780.

## 2026-11-30 — Saved version and launcher

- **Saved version:** `versions/2026-11-30-setup-and-other-routes/` is a full copy of `dist/`, `tests/`, README.md, CHANGES.md, CLAUDE.md, package.json and myreadme.txt as they were before the launcher was added. To roll back to it, copy its `dist/` over `dist/`.
- **New file `prepboard`** (executable bash script in the project root): `./prepboard [port] [-d]`.
  - It runs `python3 -m http.server <port> --bind 127.0.0.1 --directory dist` from the script's own folder.
  - The default port is 8780.
  - Without `-d` it stays in the terminal, and Ctrl+C stops it.
  - With `-d` it runs in the background and prints `kill <PID>`.
  - It refuses non-numeric arguments, and reports when the port is already taken.
  - To undo: delete the `prepboard` file.
- `README.md`: added a "Shortcut: …./prepboard 8780…" paragraph under the launch steps.

## 2026-12-01 — Blue moves: no wrong auto-follow, full stats

Backup of `dist/` from just before this change: `/tmp/claude-1000/-home-pango322-Desktop-python-projects-prepboard/05bb6934-f963-4281-a12a-05e750948adb/scratchpad/dist-before-bluefix` (temporary). The permanent copy from before this change is `versions/2026-11-30-setup-and-other-routes/`.

**Bug 1:** clicking a blue move, or reaching a position by an unusual move order, ran one game to its end. The app locked on whenever exactly one game matched *this exact move order*, even when other games reached the same position by different orders.
- `dist/app.js`, `renderStats`: `otherRoutes()` is now computed first, and the lock condition `s.matched===1&&cursor===timeline.length` became `s.matched===1&&!other.size&&cursor===timeline.length`. The app now only locks on when one game is the only game reaching this position by any move order.

**Bug 2:** blue rows showed "—" for likelihood, win rate and branches.
- `dist/app.js`, `otherRoutes`: each move now also collects `paths` (distinct continuations, respecting the branch-horizon setting), and the map carries `total` (the number of other-route games that continue from this position).
- `dist/app.js`, `renderStats`: blue rows are built as full rows (`blue:true`):
  - likelihood = that move's share of the other-route games
  - win rate = wins / games
  - branches = distinct continuations
- Blue rows now follow the selected sort order instead of always sorting by game count. The row tooltip explains the numbers. Class and click checks use `r.blue` instead of `!r.n`.

## 2026-12-01 — Games database, board colors, opponent names

Saved first: `versions/2026-12-01-blue-move-fixes/` (the full version before this change). Temporary backup of `dist/`: `/tmp/claude-1000/-home-pango322-Desktop-python-projects-prepboard/05bb6934-f963-4281-a12a-05e750948adb/scratchpad/dist-before-database`.

**New file `serve.py`** (Python standard library only). It replaces `python3 -m http.server`:
- It serves `dist/` with `Cache-Control: no-cache`, so browsers always check for updated files. There's no more stale-file mix-up, and Ctrl+Shift+R isn't needed after updates.
- `GET /api/player/<user>` returns `database/<user>.json`, or `{"months": {}}` if nothing is stored. It also updates the file time, which records the "last visited" time.
- `PUT /api/player/<user>` stores the player's months.
- The cap is 2 GB. When a save would go over it, other players are deleted, the one visited longest ago first. A player larger than the cap is refused (413) and any old copy of them is deleted.
- Usernames must match `[a-z0-9_-]{1,50}`, so no path tricks. `database/` is recreated if it's missing. It binds to 127.0.0.1 only.

**`dist/app.js`**:
- `getArchive` no longer uses IndexedDB `archive:<url>` entries. A new `store` holds the player's months:
  - `loadStore(u)` runs in `findPlayer`, right after `archiveUser=u;…allComplete=false;`.
  - A month is used from the store only if it's `final` (saved at least a day after it ended). Otherwise it's downloaded and saved as `{final, games}`.
  - `saveStore(archiveUser)` was added to `importGames`'s `finally`, so it also saves months downloaded before a cancel.
  - The result: requests that the database can cover make only 3 Chess.com requests (archive list, game total, current month). Bigger requests download only the missing months.
  - It also fixes an old flaw: a month cached while still in progress was never refreshed.
- Board colors: `(f+r)%2===0?'dark'` → `(f+r)%2===1?'dark'`. a1 and h8 are now dark, h1 and a8 light.

**`dist/core.mjs`**: `parseGame` also returns `opponent`, the opponent's Chess.com username. Usernames come with every game. Real names would need one extra request per opponent profile, so they're skipped. The UI doesn't show the opponent yet, but JSON exports include it.

**`prepboard`** (launcher): it runs `python3 serve.py "$port"` instead of `python3 -m http.server … --directory dist`. Its duplicate start-up message was removed, since `serve.py` prints one.

**`package.json`**: `start` → `python3 serve.py 8080`.

**README.md / CLAUDE.md / myreadme.txt**: the launch and storage notes were updated for `./prepboard` / `serve.py` and `database/`.

**To undo everything:** copy `versions/2026-12-01-blue-move-fixes/` back (dist, prepboard, docs), and delete `serve.py` and `database/`.

## 2026-12-01 — Multi-threaded engine, engine arrow, opponent name

Undo point: `versions/2026-12-01-database/`, the full version just before this change (dist, serve.py, prepboard, docs). Saved after: `versions/2026-12-01-multithread-arrow-opponent/`.

**Multi-threaded engine:**
- `dist/vendor/`: added `stockfish-19-lite.js` and `stockfish-19-lite.wasm`. They come from npm `stockfish@19.0.1`, the same release as the bundled single-threaded files (checked against the package-lock.json checksum; the bundled single files are byte-identical).
- `serve.py`, `end_headers`: added `Cross-Origin-Opener-Policy: same-origin` and `Cross-Origin-Embedder-Policy: credentialless`.
- `dist/app.js`, `initEngine`: `new Worker('./vendor/stockfish-19-lite-single.js')` → `new Worker(crossOriginIsolated?'./vendor/stockfish-19-lite.js':'./vendor/stockfish-19-lite-single.js')`. When isolated, it also sends `setoption name Threads value <navigator.hardwareConcurrency>` (28 here).
- Benchmark, depth 24 with MultiPV 3, 1 → 28 threads:
  - Ruy Lopez: 6.0 → 4.5 s
  - Najdorf: 7.7 → 7.9 s
  - QGD Carlsbad: 32.9 → 27.8 s
  - In every position the 28-thread search covered 15–19× more positions. The time to reach a given depth barely changes, but each depth is far more thorough.

**Engine arrow toggle:**
- `dist/index.html`: in the Engine analysis heading, `<button id="engineToggle">Pause</button>` → `<span><button id="arrowToggle" …>↗ Arrow</button> <button id="engineToggle">Pause</button></span>`.
- `dist/style.css`: appended `#arrowToggle.active{…}`.
- `dist/app.js`:
  - New state `showBest=false`.
  - `drawAnnotations` adds a green (`#8fc95a`) arrow for `engineLines[1].moves[0]` when the toggle is on, the analysis matches the board, and the board isn't in setup mode.
  - Added the `engine` arrowhead marker. The arrow color lookup is now an object instead of a ternary chain.
  - `renderLines` redraws the arrows when line 1 updates.
  - There's a new `$('arrowToggle').onclick`.

**Opponent name above the board:**
- `dist/app.js`, `renderStats`:
  - It builds `ms`, the games on the current exact move order (same color and time-control filters).
  - If they all have the same `opponent`, that username becomes `oppName`, and the board is redrawn if it changed.
  - The single-game lock now reuses `ms[0]` instead of a second `games.find`.
- `renderBoard`: `'Opponent'` → `oppName||'Opponent'`.
- Games imported before the `opponent` field existed have no name. Re-import to get names; the database makes that quick.

**Docs:** README (engine paragraph) and CLAUDE.md (vendor line) were updated.
