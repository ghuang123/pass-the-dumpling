# Pass the Dumpling 传饺子 — game room version

One shared **host screen** shows the room code, QR code, rules, timers, reveals and scores. **The host screen is a
laptop browser** (landscape, 1280–1920 px wide; plug it into a TV if you like), read from across the room. Phones are
the controllers. A tablet or a spare phone still works as the host in a pinch (the layout falls back to one column
and may scroll). **Every player uses their own phone** as a private controller: join with the
code, vote in secret, see the word, write a lantern wish. No sign-in, no app, no server to pay for.

Plain static files, no build step: host it on GitHub Pages (or any static host).

**All 8 mini games are built:** Who's most likely, Phone on forehead, Act it out, Three ways, Hum that song,
Guess my answer, Funniest answer, Fake or fact. Each one has a room rules card (own phones, never "pass the phone").

## Try it on one computer (no internet needed between tabs)
```
cd family-game-room
python3 -m http.server 8000        # or: npx serve
```
- Host screen: http://localhost:8000/?host=1&local=1
- Phones: open http://localhost:8000/?room=CODE&local=1 in 3+ more tabs (CODE is on the host screen).
`&local=1` swaps PeerJS for a same-browser BroadcastChannel link, so tabs talk to each other directly.

## Play for real (phones)
1. Put this folder in a GitHub repo → Settings → Pages → deploy from the branch. HTTPS matters: phones need it
   for screen wake lock and the selfie camera.
2. On the laptop open `https://<you>.github.io/<repo>/` → **Host a room**. Click **⛶ Full screen** (top right) so the
   browser bars go away; if the browser refuses, press F11 (Windows) or Ctrl+Cmd+F (Mac). Click once anywhere so sound
   can play. Turn off the laptop's sleep / screen saver for the night.
3. Everyone scans the QR code (or opens the site and types the 4-letter code), types a name, optionally takes a
   selfie, and joins. The first phone in is the **VIP** (Start, turn order, settings). The host screen has the
   same controls behind ⚙.
4. **Language:** tap **EN | 中文** (laptop top bar, phone header, join screen). Each screen shows one language only.
   The laptop's choice sets the big screen; each phone picks its own. Every device remembers its choice.

**How the connection works:** PeerJS 1.5.4 (loaded from unpkg, cdnjs fallback) uses its free public broker only
to introduce each phone to the host screen (peer id `ptd-<CODE>`); after that, data goes device to device over
WebRTC. The host screen's browser tab runs the whole game (host-authoritative). Once a phone is connected, a drop
of its link to the broker (common on mobile networks) no longer ends the game: the phone keeps its direct link and
reconnects to the broker in the background.

**The no-relay caveat, plainly:** this project runs **no relay (TURN) server of its own**, and nothing in the code
sets one. PeerJS's built-in defaults may try PeerJS's free public relay, but that is a best-effort shared service
we don't control, and it has **not been tested** here. So if a network blocks device-to-device traffic (guest or
office Wi-Fi with "client isolation", some hotel Wi-Fi, some carrier hotspots), phones may not be able to join, or
may drop. Before the party, test on the Wi-Fi you'll actually use with 2–3 real phones. A normal home Wi-Fi, with
every phone on it (not on cellular), is the safe setup. Fixing this for every network would need a paid or
self-hosted TURN server set in `config.iceServers` in `js/transport.js`.

**Privacy:** names and selfies only travel peer to peer during the session. Each phone keeps its own selfie
(IndexedDB) and a rejoin token (localStorage). The host keeps other players' photos in memory only; it saves the
game state (names, scores, no photos) in the tab's sessionStorage so a refresh doesn't lose the night, and clears
it when the room ends or the tab closes.

## Reliability built in
- Rejoin token per phone: refresh or relock and you land on the exact step you were on ("Vote locked ✓" if you voted).
- Lost token (new tab/browser): "Are you one of these?" lists disconnected players; tap to take your seat back.
- Heartbeat both ways: phones that go quiet for 12 s show as reconnecting; a quiet host makes phones show
  "Waiting for the host screen…" and retry (1, 2, 4, 8 s).
- Leader's phone drops: timers pause; after 60 s the VIP gets Wait / Skip turn / Lead later.
- Picking a game is not timed (owner's call, Dec 31): there is no auto-spin. If a leader is stuck, the VIP's phone
  ("Spin for NAME") or the big screen's Spin now button spins for them.
  The Phone on forehead / Act it out "get ready" step starts by itself after 30 s, with a countdown on the leader's
  phone and the big screen that flashes "Starting in a few seconds!" for the last 10 s (the VIP can Start for them).
  The halfway reflection moves on by itself after 2½ minutes.
- Who's most likely keeps its votes secret: the big screen and other phones never show who got its points (that would
  show who voted with the crowd), only "+1 each for N people". Each phone shows its own +1, and the scoreboard totals.
- "Everyone has answered" is re-checked the moment someone drops or sits out, so a vote or writing step never waits
  out its clock for a phone that's gone.
- Fewer than 3 active players: pause, VIP can end the night.
- Late joiners join at the next turn boundary at 0 points (their lead turn is added at the end); 13+ or a locked room = watchers.
- Screen wake lock on phones and the host (re-requested when the page becomes visible).

## Files
| path | what |
| --- | --- |
| `index.html` | loads everything; `?host=1` host screen, `?room=CODE` phone, nothing = start page |
| `css/theme.css` | **every design token**: Jade Garden palette, glass, radii, shadows, fonts, type scale, motion timings, big-type sizes |
| `js/theme.js` | the watercolor scenery behind every screen (background per screen, drifting art, celebration charms) |
| `art/` | the hand-painted watercolor art: backgrounds, mascot poses, figurine bodies, floating pieces |
| `css/room.css` | components, host layout (laptop / TV, landscape; fits 1280×720 with no scrolling) and phone layout (360 px+) |
| `js/core.js` | shared helpers from the one-phone build (one-language text helpers PD.L / PD.t, mascot, draw history, sound) + room registry |
| `js/avatar.js` | the one-phone bobblehead/selfie avatars, plus memory-only heads for other players |
| `js/qr.js` | built-in QR encoder (byte mode, v1–10, level M; verified module-for-module against a reference encoder) |
| `js/transport.js` | `peer` (PeerJS), `local` (BroadcastChannel), `loopback` (tests) behind one tiny connection interface |
| `js/engine.js` | the host-authoritative game engine (no DOM): lobby, turns, timers, reconnects, privacy filtering |
| `js/views.js` | render helpers `R` and the shell screens (pure view → HTML) |
| `js/hostscreen.js`, `js/phone.js`, `js/main.js` | the DOM glue for the host screen (incl. Full screen and fit-to-window), the phones and the start page |
| `games/*.js` | the 8 room mini games (see `ROOM-CONTRACT.md`): `mostlikely`, `forehead`, `charades`, `threeways`, `hum`, `guess`, `funny`, `fakefacts` |
| `data/*.js` | decks, prompts, songs, funny prompts, facts and rules copied from the one-phone build; `room-rules.js` has every game's room rules card (Act it out's is in `charades-room.js`), with timer seconds that follow the Extended / Forehead 90 s settings |
| `tests/` | node tests (below) |

## Look and feel: Jade Garden — Lucky Dumpling
- **80 / 20:** serene jade + ivory frosted glass for normal play; lucky red + gold only for celebrations (results, scoreboard top, final reveal, podium, crown, Play again). Danger buttons are ink on blush glass, never solid red.
- **Tokens:** all colours, glass, radii, shadows, fonts and motion timings are CSS variables in `css/theme.css`; `room.css` and the games only use the variables (the old names like `--red-btn` now point at jade).
- **Type:** Fredoka (headings), ZCOOL KuaiLe (Chinese headings and big prompts), Nunito (body), Noto Sans SC (Chinese body), from Google Fonts with system fallbacks offline. Prompts on the laptop are at least 56 px at 1280×720.
- **Backgrounds:** the shell (`hostscreen.js`, `phone.js`, `main.js`) calls `PD.theme.show(phase, gameId)`, which sets `body[data-bg]`, `body[data-phase]`, `body[data-celebrate]` and paints `art/bg-<screen>-laptop.png` (wide windows) or `-phone.png` (tall windows), cover-fit under a light ivory veil. Lobby / join → `lobby`; intro, turns, spin, results, scoreboard, reflection, wishes, finale → `home`; a game's rules card and play screens → that game's own art. Text always sits on a glass panel or chip, never straight on the art.
- **Mascot:** watercolor PNG poses via `PD.mascot(pose)`: happy (lobby, home), excited (your turn), thinking (Look up / waiting), shh (secret word, private vote, writing a secret), sleepy (paused, reconnecting), cheering (results, the end), crowned (Dumpling King).
- **Floating art:** blossom branch, koi + lotus and bamboo cloud drift slowly behind the glass (6 on a phone, 10 on a laptop); lucky charms + gold sparkles only on celebration screens. All of it, and the mascot bob, is off under reduced motion.
- **Laptop fit:** results and reveal lists scroll inside their own panel at 1280×720; the "tap for sound" / status toast sits in the top-left corner.
- Art files keep their names when the full-resolution versions arrive; sizes come from CSS, never the files.

## How to test
**Automated (node 18+, no install, no internet):**
```
cd family-game-room
node tests/all.js          # runs everything below and prints one line per file
```
or one at a time:
| file | what it checks |
| --- | --- |
| `tests/run.js` | scripted full night with 4–5 phones: scores, secrecy, reconnects, late joiner, lost token, leader drop, host reload |
| `tests/fuzz.js` | 3–12 phones tapping random rendered buttons; invariants and no secret fields |
| `tests/domsmoke.js` | the real `index.html` scripts in fake DOMs over the BroadcastChannel transport |
| `tests/qrcheck.js` | the QR encoder against reference output |
| `tests/game-*.js` | one per game (charades, threeways, hum + hum-fuzz, guess, funny, fakefacts): points against every rules-card edge case, secrecy monitors, drops, host reload |
| `tests/fixes-r3.js` | round-3 fixes: picking a game is not timed (no auto-spin), Most likely points never named on the host, 30 s ready countdown with a 10 s warning, contrast of own fake and the funny idea note, laptop type sizes, full screen, small text fixes |
| `tests/layout-browser.js` | optional, needs Playwright + Chromium (not run by `all.js`): opens the real host at 1280×720 and 1920×1080 with 4 and 12 phone tabs and checks that each main host screen fits without scrolling |
| `tests/fixes.js` | the QA fixes: room rules cards for all 8 games (no "pass the phone", seconds follow settings, How to win / What if… on the host), the phone link surviving PeerJS broker errors (fake PeerJS), forehead recap layout, Hum per-song reveal, early finish on drop, stalled-leader timeouts, Most likely anonymity, countdown, button sizes, contrast, lobby rename, Extended timers |

**By hand on one computer:** see "Try it on one computer" above (`?host=1&local=1` plus 3+ tabs with `?room=CODE&local=1`).
Things to try: each game from the leader's "Choose a game" list; the VIP ⚙ menu (Extended timers, Forehead 90 s,
lock, sit out); close a phone tab mid-vote (the vote should end at once if everyone else is in); reload the host tab.

**With real phones (needed before the party):** deploy to GitHub Pages, open the host on the TV/laptop and join
with 3+ real phones on the Wi-Fi you'll use. Check: joining by QR, a phone locking and coming back, an iPhone and
an Android, Chinese typing in Funniest answer / Fake or fact, sound on the host after one tap, and that phones stay
connected when one walks to another room. These can't be checked in node (see the QA notes in `qa-playability.md` §4).

## Not built yet
No-timer mode, audience voting for watchers, VIP "hide this answer" during reveals, a full profanity filter (only a
light English/Chinese block list today), a visual "your turn" flash for iPhones (they don't vibrate), Phone on forehead
tilt and video replay, and a relay server (see the caveat above).
