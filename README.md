# reMiniMilitia

Premium cartoon-style online free-for-all arena shooter for desktop, mobile and tablet browsers.

**Play online:** <https://reminimilitia.netlify.app/>

reMiniMilitia is a browser-based 2–6 player arena game inspired by classic jetpack shooters. Players explore Skyfall and Neon Harbor, collect weapons and supplies, fight wildlife enemies, use voice and room chat, and compete in free-for-all matches.

The game is hosted on Netlify. Firebase handles anonymous room setup and WebRTC signaling. Gameplay, chat and optional voice use direct browser-to-browser WebRTC, with a free TURN relay fallback for restrictive networks.

## Features

- Desktop keyboard and mouse controls
- Touch controls for phones and tablets
- Landscape PWA layout with installable app icons
- Free-for-all matches for 2–6 players
- Skyfall and Neon Harbor maps
- Weapon variants, ammunition, shields and Starburst throwables
- Robots, rats and cockroaches
- Room chat and optional push-to-talk voice chat
- Direct WebRTC gameplay with TURN fallback and automatic direct-route migration

## Quick start

Use Node 24 or newer. Run `npm ci`, then `npm run dev`. Open the local URL printed by Vite.

## Home Screen app

Open the HTTPS production build in Safari, choose Share → Add to Home Screen and enable Open as Web App if offered. An older shortcut may need to be removed and added again to refresh its icon or status bar settings. Check both orientations on an installed iPhone after deployment. On Join Room, focus the code field, dismiss the keyboard and check that all five boxes and the button are visible. The game fills the browser's drawing area. iOS controls the system status bar.

The production worker caches the menu, fonts and viewed menu artwork. Open Home once online before testing an offline launch. Rooms still require connectivity. Close all game windows to allow a waiting worker update to activate. Rebuild [icons](design/app-icon.md) with `node scripts/icons.mjs`.

High and Custom use up to twice the CSS pixel density, Ultra up to three times, Medium up to 1.5 and Low up to one. The resolution slider scales that result. Extra pixels are capped for large displays. Dense screens load higher-quality pilot and hangar images.

## Local multiplayer

1. Open Create room, pick a pilot and choose Skyfall or Neon Harbor. Set Enemies to Off, Low, Normal or High. Guests see both choices when they connect.
2. Choose Try controls to explore the selected map for 60 seconds while waiting. A guest arriving returns you to the lobby.
3. Open the invite link in another browser window, paste it into Room code or enter the five-character code. The game looks up the map, duration and enemy activity without taking a seat. Only Join room claims a seat. The lobby uses the host’s live settings. Pick a different name, join, then click Ready. Start the round from the host. Use up to six windows.
4. Tap or hold A/D or the arrow keys to move. W or Space lifts. S speeds up descent in open air. Fly around the sides of solid islands. Aim with the pointer and hold primary click to fire. Use Enter for text and Tab for scores. Touch devices use two sticks.

5. Follow the arrow to a blaster and move over it to collect it. Cyan Pulse fires quickly, purple Echo bounces once, and orange Comet hits harder. Each gives six shots plus six reserve rounds. Collect gold ammo for another six, up to 24 in reserve. Press R or tap Reload to top up. Empty magazines automatically reload in 1.25 seconds if you have reserves. When both counters reach zero, collect a fresh blaster. Spare ammo alone cannot equip you.
6. On Skyfall, follow the yellow tunnel markers or ride a cyan updraft. On Neon Harbor, walk into a glowing A or B gate to cross the port. Step clear of the exit before using it again. Both maps have 17 supply zones. Pickups return after 15 seconds.
7. Press E or tap Swap near a blaster to replace the current one. Press G or tap the purple orb to throw a Starburst. A blue shield absorbs 50 points. Pilots can fly above the original sky boundary while fuel lasts. Solid platforms still block thrust.

Starbursts explode two seconds after release, even if they bounce. Watch for a red countdown ring in the last second and three ticks in the last half second. Your own Starburst can deal 55 damage to you. Shields and cover work as usual. A self-elimination counts as a death and awards no KO.

Robots hover, rats patrol ledges and cockroaches can fly after you. When a red exclamation mark appears, move out of reach. A defeated enemy can leave a temporary health or fuel pickup. Encounters with enemies do not add kills or deaths to the standings.

## Current limits

When releasing code-only previews, deploy the tested Firebase database rules before publishing the client. Older clients can still create rooms without settings. Those rooms show their settings after joining.

Local development uses Vite WebSocket signaling at /signal. Production uses Firebase anonymous sign-in and Realtime Database for room setup. Game state and chat travel over WebRTC. Share the invite only with trusted players. Keep the host visible to avoid browser throttling. Leaving as host ends the room.

When joining, “Waiting for host” means a seat is reserved and the host browser needs to respond. “Connecting to host” means the host has answered. The first attempt uses Google and Cloudflare STUN for address discovery. A failed handshake retries once with Turnix relay candidates when available. The game retains the invite code on failure. If the retry fails, switch one device to another network. If the host leaves, create a fresh room and share its new code.

During a relayed session, compatible browsers check for a direct route after 30 seconds, then at increasing intervals up to five minutes. A network change can trigger an earlier check. Gameplay continues over TURN during failed checks. See [connection migration](MULTIPLAYER.md#moving-off-turn) for the handoff and limitations.

## Player settings

Phones and tablets use a landscape game layout throughout. Fullscreen requests a landscape lock on touch devices. If the screen stays in portrait, the game rotates clockwise inside the page. Turn the device counterclockwise to play. Native browser menus and the on-screen keyboard follow the device.

Open the gear from home, lobby or gameplay. Esc opens settings during play when other panels are closed. Matches continue while settings are open. Save applies changes on this browser and keeps the current tab open. Back or Esc closes settings and discards only unsaved edits. Reset restores one category, while General can restore all categories. Fullscreen changes immediately where supported. General can disable profile storage or switch the settings panel between English and বাংলা.

Audio includes game volume, effects, jet and ambience, plus independent voice volume. Enable Voice chat and save to listen. Everyone joins muted. Hold V or the mic button to talk. Open mic mode changes the same control to a toggle. A microphone prompt appears only when you first try speaking. Use HTTPS or localhost. Some browsers hide device names until permission is granted. Switching away or opening settings mutes the mic. Guests send audio to the host for mixing, even if the host has muted playback. The game does not record voice.

Controls supports letter and digit shortcuts. Assigning a used key swaps the two shortcuts. Arrow keys and Space remain available. Graphics controls only the local display. FPS measures rendered frames and latency measures guest round trips to the host. Reduce motion overrides shake, particles and animated scenery.

## Hosting

Run `npm run build` and deploy the static directory `dist/client` together with `netlify/functions` using the project configuration. The included redirect serves invite links. Firebase rules for the separate reminimilitia project are in database.rules.json. Test changes with `firebase emulators:exec --only database --project demo-reminimilitia "node rules.test.mjs"` before publishing. For local integration testing only, build with VITE_ROOM_EMULATOR=1 and run the Auth and Database emulators. Rebuild without that flag before deploying.

Set `TURNIX_API_TOKEN` in the site's production environment. Never prefix it with VITE_. Use the free plan with overages disabled. The relay function checks the caller's Firebase permission to read the occupied seat, then requests one-hour ICE credentials. At the quota limit or without configuration the retry still attempts a direct connection. Lobby and match sessions lasting beyond credential expiry may need a new invite.

With the emulator build, run `firebase emulators:exec --only database,auth --project demo-reminimilitia "node join-retry.mjs"` to simulate failed connections and exhausted quota in Chromium. This checks retry limits, code retention and binary gameplay. For an opt-in real relay test, supply TURNIX_API_TOKEN and TEST_TURN=1 to the test process. The test uses relay traffic and synthetic microphones. It blocks the first direct probe, triggers an online event, then checks both selected candidates, closure of the original connections, game traffic, chat and two-way audio. Real carrier network compatibility needs testing on separate devices.

## Artwork

The production build uses the WebP and AVIF files in `src/art`. Run `node scripts/encode-art.mjs` with FFmpeg, libwebp and libaom to regenerate them. The startup art uses `design/concepts-02/loading.png`. Other originals live in `design/production`. Pass asset names to update individual files, for example `node scripts/encode-art.mjs base supplies`. Hosting and normal development do not require FFmpeg.

## Checks

- `node maps.mjs` checks the host's map picker at three screen sizes, practice and a six-player Neon Harbor round. Set URL to the local server if it differs from http://localhost:3017.

- After `npm run build`, run `node opening.mjs` to check the home and invite downloads, repeat visits, delayed images, missing artwork, icon dimensions and offline relaunch against the local production build.

- `node landscape.mjs` checks simulated safe areas, high-density rendering, the rotated touch layout, dropdown spacing and joystick direction on the local server. Set ENGINE to webkit for the WebKit run. Set URL if it differs from http://localhost:3017.

- `npm run check` checks TypeScript after route generation by dev or build.
- `npm test` runs the simulation tests.
- `npm run controls` checks tap and hold movement, chat focus and Web Audio output with Playwright Chromium. Set URL to the running server, default http://localhost:3017.
- `npm run smoke` exercises a six-player room with Playwright Chromium. Set URL to the running local server address if it differs from http://localhost:3000.
- `node settings.mjs` checks preferences and guest voice forwarding with synthetic microphones on the local dev server. Set URL to its localhost address.
- `npm run build` generates the static app in dist/client.

See [roadmap](ROADMAP.md) and [art prompts](design/production-prompts.md).
- Run `node motion.mjs` with URL set to the local dev server to measure idle and moving render intervals in Chromium at 1280 × 720. The test measures main canvas frame starts during a solo tunnel run. It does not measure physical display refresh or network latency.
