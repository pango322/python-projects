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

## 2026-12-01 — Brown board toggle and Aura button (effect only)

Undo point: `versions/2026-12-01-multithread-arrow-opponent/` (just before this change). Saved after: `versions/2026-12-01-brown-board-aura/`.

**Brown board:**
- `dist/index.html`, header: added `<button id="theme">Brown board</button>` before Guide.
- `dist/app.js`: added `$('theme').onclick=…` after the Guide handler. It toggles `body.brown` and swaps the label between "Brown board" and "Green board".
- `dist/style.css`: appended the `.brown …` rules:
  - squares `#f0d9b5` / `#b58863`, plus their hover and last-move colors
  - coordinates
  - the setup palette
- The square pattern is unchanged (a1 dark). Green stays the default whenever the app is opened.

**Aura button (hover effect only; clicking toggles `.on` / `aria-pressed` and does nothing else yet):**
- `dist/index.html`:
  - `<button id="aura" …>` centered in the header.
  - `<script type="module" src="aura.js">` after app.js.
- New file `dist/aura.js`:
  - The tuning values are in `CFG` at the top.
  - While hovered: the screen dims (`#auraShade`), a pulsing noisy corona appears, and flares are generated procedurally. Flares are curved plasma strands, either loops that return to the surface or outward eruptions; they wobble with noise and throw off sparks.
  - Each flare casts a radial light. It's drawn on `#auraCanvas` with `mix-blend-mode:screen`, so it brightens the page beneath.
  - After the mouse leaves, it fades out and the animation loop stops completely.
- `dist/style.css`: appended `header{position:relative}`, `#aura`, `#aura.on`, `#auraShade` and `#auraCanvas`.
- To undo the aura: delete `dist/aura.js`, the `#aura` button and script tag, and the four CSS rules.

## 2026-12-01 — Aura redesigned: GPU star with a modern core

Undo point: `versions/2026-12-01-brown-board-aura/` (the first, 2D-canvas aura). Saved after: `versions/2026-12-01-aura-gpu-star/`.

- `dist/aura.js` was rewritten.
  - The star is now drawn on the GPU by a WebGL fragment shader:
    - churning surface plasma (domain-warped noise) with limb darkening
    - a corona with soft streamers
    - up to 8 prominences: thick plasma arches rooted on the surface, with noisy filament texture, a halo, and light cast on the page
  - JavaScript only updates the hover level and a few numbers per prominence each frame.
  - The star animates all the time.
  - On hover:
    - the star grows 15% over about 0.7 s, and the screen dims
    - only then do prominences start: slowly (0.6 per second), long-lived (4–7 s), and close to the surface
  - After the mouse leaves, prominences finish 2.5× faster.
  - The tuning values are in `CFG` at the top of the file.
  - Without WebGL, the button shows a static CSS star (`.nogl`).
- `dist/style.css`: replaced the `#aura`, `#aura.on` and `#auraCanvas` rules with:
  - an 84 px hover/click area (`margin:0` overrides the header's button margin)
  - a 50 px modern glass core (`#aura::before`) with a ✦ icon (`#aura::after`) and a green ring when toggled on
  - the `.nogl` fallback
  - a 320 px canvas centered on the button with `mix-blend-mode:screen`
- `#auraShade` (the dimming) is unchanged.

## 2026-12-01 — Quiet server, Aura rebuilt as an isolated element with simulated flares

Undo point: `versions/2026-12-01-aura-gpu-star/`. Saved after: `versions/2026-12-01-aura-simulated-flares/`.

- `serve.py`: added `log_message` that does nothing, so the terminal no longer prints a line per request. Only "Prepboard at http://localhost:PORT (Ctrl+C to stop)" remains.
- **The Aura element moved into its own folder, `dist/aura/`:**
  - `aura.css`: the button and canvas layout. It moved out of `style.css`, so these rules were removed from there: `header{position:relative}`, `#aura{…}`, `#aura::before`, `#aura::after`, `#aura.on::before`, `#aura.nogl`, `#auraShade`, `#auraCanvas`.
  - `aura.js`: the button and the star shader.
    - The black core is gone: the whole button is the star.
    - Hover grows the star 12% and dims the screen.
    - Click toggles the flares; the flares themselves are the "on" signal.
    - The surface now slowly rotates, flows faster, and brightens where flares touch it (footpoints).
  - `flares.js`: the procedural flare simulation, now real moving plasma instead of fixed shader arches.
    - Loops: plasma streams up both legs, then flows over the top or rains back, with gravity along the arch.
    - Eruptions: an arch rises, breaks away, accelerates outward and sprays plasma.
    - Jets: sprays that fall back under the star's gravity.
    - Drawing: thousands of particles drawn by the GPU as additive glowing points with trails. Tuning is in `FLARE_CFG`.
  - `gl.js`: a shared shader-compile helper.
  - `dist/index.html`: loads `aura/aura.css` and `aura/aura.js` instead of `aura.js`. `dist/aura.js` was deleted.
- CLAUDE.md: describes the `aura/` folder.

## 2026-12-01 — Aura flares as shooting plasma strands; star sits lower

Undo point: `versions/2026-12-01-aura-simulated-flares/`. Saved after: `versions/2026-12-01-aura-plasma-strands/`.

- `dist/aura/flares.js` was rewritten. Flares are now continuous strands instead of loose particles:
  - Each strand's tip is launched from the surface and moves under the star's gravity plus a magnetic-style bending force that drifts over time.
  - The strand is the trail the tip leaves, so its shape comes from the physics. The kinds are mixed by `FLARE_CFG.mix`:
    - loops: arc over, then are guided down to a second footpoint
    - hooks and spirals: strong bending
    - surges: up and back down
    - eruptions: faster than escape speed; they stretch away and break off
  - Landed strands linger with plasma flowing along them, slowly lift, then fade.
  - Strands come in bundles of 1–3 neighbouring threads. Each is drawn as 3 braided filaments: glowing ribbons with a white-hot core, flowing brightness texture and a soft glow that lights the page.
  - Physics runs in star radii with fixed sub-steps (1/240 s).
  - Launch speeds are capped so loops top out near 2 star radii. Strand width tapers at the surface and the tip.
- `dist/aura/aura.js`:
  - The star sits `STAR.drop` (14 px) below the header's centre and sinks `STAR.hoverDrop` (12 px) more on hover. The canvas moves with it.
  - `flares.update(dt, on)` no longer takes R.
  - The footpoint brightening is softer and limited to the rim (`footGlow` 1.2 → 0.6, rim band 0.82–1 R), which removed the white wedges.

## 2026-12-01 — Fire-hose flares that form growing rings; 3D rotating sun

Undo point: `versions/2026-12-01-aura-plasma-strands/`. Saved after: `versions/2026-12-01-aura-firehose-3d/`.

- `dist/aura/flares.js` was rewritten around the fire-hose model:
  - A nozzle on the surface fires plasma parcels (`rate` 70/s) for `hoseTime` (1.8–3.2 s).
  - The launch speed ramps from `startSpeed` (60%) of the peak up to the peak, then cuts off.
  - Each parcel flies on its own under gravity plus magnetic bending.
  - The strand is drawn through the flying parcels in firing order. Early parcels fall while later, faster ones rise, so the strand forms a ring anchored at the nozzle that grows outward. After the cutoff it detaches and collapses unevenly.
  - Landing parcels make the surface glow (merged into patches, fading over `landGlow`). The firing nozzle glows too.
  - Kinds:
    - `ring`: tilted 0.6–0.75 rad, with bending that curves back over the launch direction. It grows from ~0.2 to ~1 star radius and lands 0.4–0.9 rad away.
    - `surge`: nearly straight up and down.
    - `erupt`: above escape speed; it stretches away and breaks off.
  - The ring numbers were checked with a separate numerical simulation before tuning.
  - Drawing: each strand is resampled at even 1.5 px spacing and smoothed (fixes starburst spikes where slow parcels bunch up). Ribbon width is capped by how tightly the strand bends.
- `dist/aura/aura.js`:
  - The surface is now a 3D sphere: each pixel maps to a point on the sphere, which spins about a slightly tilted axis, and 3D noise (`n3`/`fbm3`) textures it. Features travel across the face and foreshorten at the limb.
  - The landing glow is unchanged.
- CLAUDE.md: the `flares.js` description was updated.

## 2026-12-01 — Flares wind down instead of cutting off at full speed

Undo point (the version with the growing rings): `versions/2026-12-01-aura-firehose-3d/`. Saved after: `versions/2026-12-01-aura-hose-winddown/`.

- `dist/aura/flares.js`, `fire()`:
  - The hose builds to its peak at `peakAt` (70% of its firing time).
  - It then winds down: launch speed drops to `endSpeed` (30% of peak) with the shape set by `windDown`, and the firing rate drops to `endRate` (30%), before it stops.
  - The last material is slow and arcs low near the nozzle instead of leaving at full speed.
  - `hoseTime` went from 1.8–3.2 s to 2.4–4.0 s, so the build-up phase lasts about as long as before.
  - New `FLARE_CFG` entries: `peakAt`, `endSpeed`, `windDown`, `endRate`.
  - Checked with a numerical simulation: the ring still grows to about 1 star radius.
- `ribbon()`:
  - Strand ends taper to 5% width instead of 25%, to soften flat ends.
  - Pieces that would join across a hairpin fold are skipped.
  - Both only partly removed the artifacts: faint streaks can still show at hairpin tips, and some straight strands still end flat.

## 2026-12-01 — Gentler, more varied ring growth and fade

Undo point: `versions/2026-12-01-aura-hose-winddown/`. Saved after: `versions/2026-12-01-aura-varied-flow/`.

- `dist/aura/flares.js`, kept deliberately small:
  - Per-flare variety: each flare picks its own `ramp` (0.85–1.25), `peakAt` (0.58–0.7), `endSpeed` (0.32–0.42) and `windDown` (0.9–1.3) from ranges in `FLARE_CFG`, where these used to be fixed values. That gives a longer, gentler wind-down on average than before (peakAt 0.7, endSpeed 0.3, windDown 1.3), so rings shrink more slowly.
  - Flow randomness while firing:
    - `pulse`: the launch speed surges by ±6%, following a smooth irregular wave with a per-flare frequency of 0.6–1.4 Hz.
    - `ratePulse`: the firing rate varies by ±15%.
    - `scatter`: each parcel's speed differs by ±3%.

## 2026-12-01 — Always-on flares; the sun switches to a new solar board theme

Undo point: `versions/2026-12-01-aura-varied-flow/`. Saved after: `versions/2026-12-01-solar-board/`.

- `dist/aura/flares.js`: removed the per-parcel `scatter` (±3% speed per parcel). Neighbouring parcels ended up on different paths, so the line through them zigzagged and the ribbon spiked into starbursts. The smooth per-flare variety and the `pulse` / `ratePulse` remain.
- `dist/aura/aura.js`:
  - Flares are always on: `flares.update(dt, true)`, and the corona is at its active level.
  - Clicking the sun toggles `body.solar` (and `aria-pressed`). It no longer toggles flares.
  - Hover still grows, sinks and dims.
- `dist/style.css`: the new solar board theme is appended.
  - Squares: neon orange `#ffa64d` and ember `#9a3a12`, plus hover, last-move, coordinate and setup-palette colors.
  - Lava-lamp border: `#board` gets a 5 px transparent border filled by two conic gradients that rotate at different speeds and in opposite directions (`@property --lava/--lava2`, 7 s and 11 s), plus a pulsing orange glow (`lavaglow`, 3.5 s).
  - In solar mode, `#board` uses `box-sizing:border-box` so it stays square.
- The Brown board button stays at the top right. Solar rules come later in the stylesheet, so the solar theme wins while it's on.
- CLAUDE.md: the `aura/` description now mentions the click behaviour.

## 2026-12-01 — Strands stop reconnecting; flare heights; full neon orange site theme

Undo point: `versions/2026-12-01-solar-board/`. Saved after: `versions/2026-12-01-neon-theme/`.

**`dist/aura/flares.js`:**
- **Bug fix (strands reconnecting):** `update()` used to delete landed parcels from the middle of a strand once a neighbour landed too, and the pieces on either side then snapped back together. That filter is gone: landed parcels stay as gaps until the whole flare is finished. A strand that splits stays split; the motion is unchanged.
- Peak launch speeds lowered slightly at the top, with minimums unchanged:
  - `ring` [0.72, 0.76] → [0.72, 0.745]
  - `surge` [0.6, 0.72] → [0.6, 0.69]
- `mix`: `{ ring: 0.65, surge: 0.15, erupt: 0.2 }` → `{ ring: 0.8, surge: 0.17, erupt: 0.03 }`. At 0.55 flares/s, that's about one very long eruption a minute.

**`dist/style.css`, solar theme (on while the sun is toggled):**
- `.solar` redefines the theme variables:
  - background `#120601`, panels `#1d0a02`, lines `#5c2208`
  - muted text `#ffb27a`, accent `--green` → hot orange `#ff6a00`, text `#fff3e8`
  - `--control` / `--control-hover` set the button and input background
- The base `button,input,select` and `button:hover` rules now read `var(--control,#2a3029)` and `var(--control-hover,#3a4435)`. The defaults are identical, so the green theme is unchanged.
- Overrides for: `.primary` (orange with glow), labels, segmented control, avatars, eval bar, active history move, engine score badges (orange with glow), explorer row hover, the preview popup, and panels (orange edge glow). Neon text glow on the eyebrow, move names, brand, h1 and slider value.
- Board squares are vibrant hot orange: `#ffa22e` / `#ff5f00`, with hover, last-move, coordinate and palette variants.
- The lava border is unchanged.

## 2026-12-01 — Solar theme: pastel coral instead of hot neon orange

Undo point: `versions/2026-12-01-neon-theme/` (the hot orange version). Saved after: `versions/2026-12-01-pastel-coral-theme/`.

- `dist/style.css`: all `.solar …` rules and `@keyframes lavaglow` were rewritten around a pastel coral / terracotta palette (accent `#d97757`):
  - page `#1a0f0b`, panels `#24150f`, lines `#5a3326`
  - muted text `#e8b59f`, text `#fbeee8`, controls `#2f1b14` / `#3f251b`
  - board `#f2c4ae` (peach) / `#d97757` (coral)
  - buttons, score badges, avatars, eval bar, history, preview, panel glow and text glow use the same family, all softer
  - lava border light: `#d97757`, `#f5c2a8`, `#e08a6c`, `#c4603f`, `#f2b393`, with the glow in coral
- Structure, animations and the green default are unchanged.

## 2026-12-01 — Strands always rooted in the surface; smaller average ring

Undo point: `versions/2026-12-01-pastel-coral-theme/`. Saved after: `versions/2026-12-01-rooted-rings/`.

- `dist/aura/flares.js`:
  - Landed parcels are now marked `landed` and pinned exactly onto the surface (r = 1).
  - When the runs are built in `draw()`, a run that sits next to a landed parcel, before or after it, now ends on that parcel's landing spot. Strands therefore always connect to the surface where their last plasma came down, and no longer hang in mid-air after the oldest parcels are removed. Escaped parcels (eruptions) still leave a free end.
  - The `ring` peak range went from [0.72, 0.745] to [0.70, 0.735], so the average ring is a little smaller.

## 2026-12-01 — Sun theme colors picked by the user

Undo point: `versions/2026-12-01-rooted-rings/`. Saved after: `versions/2026-12-01-custom-sun-colors/`.

- `dist/style.css`: the `.solar` block (lines 29–55) now uses the user's picks:
  - background `#190e0b`, panels `#24160f`, accent `#ff7e33`, text `#fcefe9`
  - board `#f3d4b0` (light) / `#ffa024` (dark)
  - matching shades worked out from those six: lines `#5c3420`, muted `#f2c09f`, controls `#301d13` / `#42281a`, hover and last-move squares, and the lava border and glow in `#ff7e33` / `#ffa024` / `#ffc78f` / `#e0601a`
- The color picker was a temporary chat widget only; no files were added for it.

## 2026-12-01 — Import no longer fails when the parser worker can't start

Undo point: `versions/2026-12-01-custom-sun-colors/`. Saved after: `versions/2026-12-01-parser-fallback/`.

- Problem: in the user's browser every import and full scan stopped with "Could not parse the game database". The failed import left the previous games loaded, so the explorer counts never changed after importing a smaller number.
- `dist/app.js`:
  - `parse()`: if the `parser.js` worker fails to start or crashes, the games are now parsed on the page instead (same rules as `parser.js`, using `parseGame` from `core.mjs`, with the same progress messages), and the browser's reason is logged to the console as "Parser worker failed…". The finishing step is shared by both paths as `finish()`.
  - `parseGame` added to the `core.mjs` import.
  - Cancel also stops an import being parsed on the page.
- Tested: normal worker import (1 game), forced worker failure (200 games, and a full scan of 1,043), and Cancel during a scan.
