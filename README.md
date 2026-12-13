# reMiniMilitia • Local playtest

Use Node 24 or newer. Run `npm ci`, then `npm run dev`. Open the local URL printed by Vite.

1. Select Customize to pick a pilot. Create a room.
2. Choose Try controls to explore Skyfall for 60 seconds while waiting. A guest arriving returns you to the lobby.
3. Copy Invite and open it in another visible browser window on this computer. Pick a different name, join, then click Ready. Start the round from the host. Use up to six windows.
4. Tap or hold A/D or the arrow keys to move. W or Space lifts. S speeds up descent in open air. Fly around the sides of solid islands. Aim with the pointer and hold primary click to fire. Use Enter for text and Tab for scores. Touch devices use two sticks.

5. Follow the arrow to a blaster and move over it to collect it. Cyan Pulse fires quickly, purple Echo bounces once, and orange Comet hits harder. Each gives six shots plus six reserve rounds. Collect gold ammo for another six, up to 24 in reserve. Press R or tap Reload to top up. Empty magazines automatically reload in 1.25 seconds if you have reserves. When both counters reach zero, collect a fresh blaster. Spare ammo alone cannot equip you.
6. Look for the six yellow tunnel markers. The underground river connects the shafts. Cyan updrafts lift you for free. Hold S to descend through one. Red crosses restore health and green bolts restore fuel. Seventeen supply locations are active at most. Pickups return after 15 seconds.
7. Press E or tap Swap near a blaster to replace the current one. Press G or tap the purple orb to throw a Starburst. A blue shield absorbs 50 points. Pilots can fly above the original sky boundary while fuel lasts. Solid platforms still block thrust.

## Current limits

Local development uses Vite WebSocket signaling at /signal. Production uses Firebase anonymous sign-in and Realtime Database for room setup. Game state and chat travel directly over WebRTC. Share the invite only with trusted players. Keep the host visible to avoid browser throttling. Leaving as host ends the room. Some networks block direct connections. There is no paid relay or host migration.

## Player settings

Phones and tablets use a landscape game layout throughout. Fullscreen requests a landscape lock on touch devices. If the screen stays in portrait, the game rotates clockwise inside the page. Turn the device counterclockwise to play. Native browser menus and the on-screen keyboard follow the device.

Open the gear from home, lobby or gameplay. Esc opens settings during play when other panels are closed. Matches continue while settings are open. Save applies changes on this browser and keeps the current tab open. Back or Esc closes settings and discards only unsaved edits. Reset restores one category, while General can restore all categories. Fullscreen changes immediately where supported. General can disable profile storage or switch the settings panel between English and বাংলা.

Audio includes game volume, effects, jet and ambience, plus independent voice volume. Enable Voice chat and save to listen. Everyone joins muted. Hold V or the mic button to talk. Open mic mode changes the same control to a toggle. A microphone prompt appears only when you first try speaking. Use HTTPS or localhost. Some browsers hide device names until permission is granted. Switching away or opening settings mutes the mic. Guests send audio to the host for mixing, even if the host has muted playback. The game does not record voice.

Controls supports letter and digit shortcuts. Assigning a used key swaps the two shortcuts. Arrow keys and Space remain available. Graphics controls only the local display. FPS measures rendered frames and latency measures guest round trips to the host. Reduce motion overrides shake, particles and animated scenery.

## Hosting

Run `npm run build` and publish only `dist/client` to Netlify. The included redirect serves invite links. Firebase rules for the separate reminimilitia project are in database.rules.json. Test changes with `firebase emulators:exec --only database --project demo-reminimilitia "node rules.test.mjs"` before publishing. For local integration testing only, build with VITE_ROOM_EMULATOR=1 and run the Auth and Database emulators. Rebuild without that flag before deploying.

## Artwork

The production build uses the WebP and AVIF files in `src/art`. Run `node scripts/encode-art.mjs` with FFmpeg, libwebp and libaom to regenerate them. The startup art uses `design/concepts-02/loading.png`. Other originals live in `design/production`. Pass asset names to update individual files, for example `node scripts/encode-art.mjs base supplies`. Hosting and normal development do not require FFmpeg.

## Checks

- After `npm run build`, run `node opening.mjs` to check the home and invite downloads, repeat visits, delayed images and missing artwork against the local production build.

- `node landscape.mjs` checks the rotated touch layout, dropdown spacing and joystick direction on the local server. Set URL if it differs from http://localhost:3017.

- `npm run check` checks TypeScript after route generation by dev or build.
- `npm test` runs the simulation tests.
- `npm run controls` checks tap and hold movement, chat focus and Web Audio output with Playwright Chromium. Set URL to the running server, default http://localhost:3017.
- `npm run smoke` exercises a six-player room with Playwright Chromium. Set URL to the running local server address if it differs from http://localhost:3000.
- `node settings.mjs` checks preferences and guest voice forwarding with synthetic microphones on the local dev server. Set URL to its localhost address.
- `npm run build` generates the static app in dist/client.

See [roadmap](ROADMAP.md) and [art prompts](design/production-prompts.md).
- Run `node motion.mjs` with URL set to the local dev server to measure idle and moving render intervals in Chromium at 1280 × 720. The test measures main canvas frame starts during a solo tunnel run. It does not measure physical display refresh or network latency.
