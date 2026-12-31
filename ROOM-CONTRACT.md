# Pass the Dumpling 传饺子 — game room module contract

How to add a mini game to the **room** version (one host screen + every player on their own phone).
All 8 games are built. The two simplest references: `games/mostlikely.js` (simultaneous secret votes) and
`games/forehead.js` (leader-driven timed round). Copy the one closest to your game.

Spec for each game's room flow: `/mnt/project-files/family-game/qa/game-bible.md` §5 (the "Room flow" table per game).

## Ground rules
- Plain browser JS, no modules, no build step. Wrap the file in `(function (root) { ... })(typeof window !== 'undefined' ? window : globalThis);`
- One file per game in `games/`, plus a `<script src="games/<id>.js">` line in `index.html` (after `games/forehead.js`, before `js/hostscreen.js`).
- **No DOM in game code.** Games return plain JSON views and HTML strings. The shell does all DOM work.
- **Host is authoritative.** All game state lives in `api.g` on the host. Phones only send small actions.
- **Secrets never leave the host except to their owner.** `hostView` is shown on the big screen (the leader can see it). `phoneView(api, pid)` goes to exactly one phone. Never put another player's vote, answer, fake, guess or a not-yet-revealed word in either until the reveal step.
- `api.g` must stay JSON-safe (it is saved for host-refresh recovery). Timers are end timestamps, set through `api.setTimer`.
- Every phone always shows one of: *your task*, *waiting on N*, *look up* (`R.lookUp`), or *done* (`R.locked`). Never a blank phone.
- One language per screen (Dec 31): every visible string, aria-label and placeholder goes through `PD.L('English', '中文')`
  (or `PD.t({en, zh})` for data items, `R.bi(item)` for a data block). Never write "English · 中文" pairs and never show pinyin.
  The laptop's EN | 中文 pill sets the big screen; each phone picks its own. The host builds `phoneView` and runs that phone's
  `act` in the phone's language, so text made there is fine; text made at other times (timers, `finish`) should be `{en, zh}`
  objects (results titles and lines accept them). Player names and typed answers are shown as typed. Player names always through `R.esc`.
- Buttons ≥ 56 px (use `.btn`, `.choice`, `.deck`), no sideways scroll at 360 px.

## Registering
```js
PDR.registerGame({
  id: 'guess',                                   // matches data/rules.js and data/room-rules.js keys
  name:  { en: 'Guess my answer', zh: '猜猜我', py: 'cāicai wǒ' },
  blurb: { en: '…', zh: '…' },                   // shown in the leader's game list
  color: '#7a4cc2',
  minPlayers: 3,
  hidePointNames: false,                         // optional: true = the host and other phones never see WHO got this game's
                                                 // points (header chips, results, scoreboard deltas), only how many people
                                                 // scored; each phone still sees its own. Most likely uses it.

  start(api) {},                                 // set up api.g, set timers
  act(api, pid, action, value) {},               // a phone tapped data-act="g:<action>" (value = data-v, or a form's text)
  onTimer(api, name) {},                         // a timer set with api.setTimer(name, ms) ran out
  onPlayers(api) {},                             // optional: someone in this game dropped or sat out. Re-check
                                                 // "everyone has answered" here (simultaneous-input steps).
  hostView(api) { return {/* public JSON */}; },
  phoneView(api, pid) { return {/* JSON for this one phone */}; },
  renderHost(view, R) { return '<div class="rg-guess host-game">…</div>'; },
  renderPhone(view, R) { return '<div class="rg-guess phone-game">…</div>'; },
  css: '.rg-guess .x{…}'                          // optional; prefix every selector with .rg-<id>; use theme.css variables only
});
```
The shell calls `start` once when the game begins (after the rules card), `act` for each phone action,
`onTimer` when a timer fires, and `hostView`/`phoneView` after every change. Your module calls
`api.finish(summary)` exactly once to end the turn.

`phoneView` is only called for players **in this game** (`api.players`). Watchers, late joiners waiting
for the next turn and players sitting out get a shell "look up" screen.

## The `api` object
| member | what it does |
| --- | --- |
| `api.g` | your state object (persisted). Mutate it freely. |
| `api.leader` | `{id, name}` of the player whose turn it is |
| `api.players` / `api.others` | `[{id, name}]` in this game (seat order) / minus the leader. Snapshot at game start. |
| `api.inGame(pid)` | true if pid is in this game |
| `api.isActive(pid)` / `api.activeIds()` | connected and not sitting out. Use for "everyone has answered → finish early" (disconnected players abstain). Run the same check from `onPlayers(api)` so a step ends the moment the last missing player drops. |
| `api.vipId()` / `api.isVip(pid)` | the VIP's id / whether pid is the VIP (e.g. let the VIP press Start for a stuck leader) |
| `api.name(pid)` / `api.player(pid)` | display name / `{id, name, outfit}` |
| `api.setTimer(name, ms)` → endAt | start a timer; returns its end timestamp. Re-setting a name replaces it. Timers pause automatically when the leader's phone drops or fewer than 3 are playing. |
| `api.clearTimer(name)` / `api.timerEnd(name)` | stop a timer / read its end timestamp (put this in views, render with `R.timer`) |
| `api.secs(base)` | base seconds × the room's timer setting (Normal 1×, Extended 1.5×). Use for writing/voting timers. |
| `api.now()` | host clock (ms) |
| `api.draw(list, key, n)` | n items not used earlier tonight under `key` (shared with the one-phone `PD.draw`). Decks use key `'deck:' + deckId`. |
| `api.decks` / `api.data` | word decks (`[{id, name, color, words}]`) / `PD.data` (`mostLikely`, `guess`, `reflect`, `songs`, `funny`, `facts`) |
| `api.settings` | `{laps, timers, foreheadSecs, locked, sound}` |
| `api.award(pid, pts)` | add points now (shown in the host's points chips and on the results screen) |
| `api.points()` | points awarded so far this game |
| `api.sfx(name)` | play a sound on the host screen: `tap`, `tick`, `good`, `skip`, `end`, `reveal`, `drum` |
| `api.finish({title, lines:[{text, pts}]})` | end the game → results screen. Points already awarded are kept. |

Host screen: a landscape laptop / TV browser. Size host text with the theme variables (`--host-title` 48–72 px,
`--host-body` 24–32 px, `--host-name`, `--host-word`) and keep each step's host view within 1280×720 below the header
(the shell shrinks a screen that runs over, down to 0.78, rather than scroll). A step that starts by itself should show
`R.readyClock(endAt)` (countdown + "Starting in a few seconds!" flash for the last 10 s).

Optional in a phone view: `buzz: 'someKey'` makes that phone vibrate once when the key first appears
(use it when the phone needs input: your turn to vote, your turn to write).

## Render helpers `R` (pure string helpers, same on host and phone)
| helper | output |
| --- | --- |
| `R.esc(s)`, `R.bi(item, 'm'|'l'|'xl')` | escaped text / one-language block (the `en` or `zh` side for this screen; `py` is never shown) |
| `R.name(pid)`, `R.player(pid)`, `R.leaderName()`, `R.me()` | names from the public player list; `R.me()` is this phone's id (null on host) |
| `R.av(pidOrPlayer, 's'|'m'|'l'|'xl'|px, {crown, bob})` | bobblehead avatar (selfie head if the player sent one) |
| `R.timer(endAt, {big, tick})` | live countdown badge (`tick` = host plays ticks in the last 5 s). Frozen automatically while paused. |
| `R.readyClock(endAt, {big, tick, warn, label})` | "Starts by itself in N" box that flashes "Starting in a few seconds!" for the last `warn` (10) seconds |
| `R.countIn(endAt)` | big 3-2-1 number that turns into "Go!" |
| `R.gbtn(label, action, value, cls)` | button that sends `g:<action>` to your `act` |
| `R.choiceGrid(ids, action, {none: 'Nobody · 没有人'})` | big name buttons with avatars (marks "(you)") |
| `R.deckGrid(decks, action)` | category tiles |
| `R.lookUp(text)`, `R.locked(title, sub)` | "Look up 👀" waiting screen / "Locked in ✓" confirmation |
| `R.wordList(list, buzzer)` | ✓/✗ recap list (`list = [{w:{en,zh,py}, ok}]`) |
| `R.ptsChips(points)`, `R.crown()`, `R.lantern()`, `R.mascot(mood)` | small pieces |

Typed input on a phone: render `<form data-form="g:write"><textarea name="v" data-keep="write" maxlength="60"></textarea><button type="submit" class="btn gold">Lock it in</button></form>`.
The shell sends the text as `act(api, pid, 'write', text)`, blocks obvious rude words first (`PDR.cleanText`),
and keeps half-typed text across re-renders (`data-keep`). Re-check length and `PDR.cleanText` on the host.

## Rules text
- `data/rules.js` has the one-phone rules card (`intro, steps, leader, others, dont, example, points, win, edge`).
- Add a room entry in `data/room-rules.js` (not in the game file): `steps`, `leader`, `others` (they replace the
  pass-the-phone lines), `short` (2–3 lines on the leader's phone: what to do, not just points) and
  `role.leader` / `role.others` (one line on phones while the host shows the card). Add `points`, `dont`, `win` or
  `edge` too whenever the one-phone line is wrong for the room (pass-the-phone wording, different counts or timers).
  A game file may keep a tiny guard entry for when the data file is missing; never the full card.
- Never hard-code timer seconds in rules text: write `{t:30}` (30 s on Normal, scaled ×1.5 on Extended with the
  same rounding as `api.secs`) or `{fh}` (the Phone on forehead round). The shell fills them in from the settings.
- The host card shows `steps` + `points` + `dont` + `win` ("How to win") + `edge` ("What if…"); repeat plays tonight
  show steps only. No line in any room section may tell people to pass a phone (`tests/fixes.js` checks this).
- A 3-2-1 countdown timer is exactly 3000 ms (`R.countIn` never shows more than 3).

## Shell flow around your game (you don't build this)
Lobby (code, QR, link; first phone = VIP) → intro → for each turn: leader spins or chooses on their phone
(after 75 s the wheel spins by itself, and opening the Choose list or tapping a game holds it for at least 60 s more; the VIP or host can Spin now) →
rules card on the host (25 s first time, 12 s repeats, or leader taps *I'm ready*) → **your game** →
results (+ points per phone) → scoreboard → (halfway: New Year reflection, ends by itself after 2½ min) → … → lantern wishes on every
phone → reveal from last place up → Dumpling King + podium → lantern wall → Play again / New lobby / End.
Reconnects resync the full view, a lost token shows "Are you one of these?", late joiners come in at the next
turn boundary, the leader dropping pauses timers (VIP: Wait / Skip turn / Lead later after 60 s), VIP or the
host gear can Skip this game at any time (points so far kept).

## Testing your game
`tests/` (copy of `/tmp/roomtest`) runs everything in node with a fake clock and the loopback transport:
```
node tests/all.js      # everything below, one line per file
node tests/run.js      # scripted full night: scores, secrecy, reconnects, late joiner, leader drop, host reload
node tests/fuzz.js     # 3–12 players tapping random rendered buttons; invariants + no secret fields
node tests/domsmoke.js # the real index.html scripts in fake-DOM contexts over the BroadcastChannel transport
node tests/fixes.js    # rules cards, transport, early finish, timeouts and the other QA fixes
node tests/game-<id>.js # per-game tests (charades, threeways, hum, hum-fuzz, guess, funny, fakefacts)
```
Add your game file to the list in `tests/harness.js`, add a scripted turn to `run.js` (copy the Most likely or
Forehead block) and a secrecy monitor in `env.onPhoneMsg` for your secret fields. `node --check` every file.
Then try it for real: open `index.html?host=1&local=1` in one tab and `index.html?room=CODE&local=1` in 3+ other tabs of the same browser.
