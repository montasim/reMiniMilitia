# reMiniMilitia • Local playtest

Use Node 24 or newer. Run `npm ci`, then `npm run dev`. Open the local URL printed by Vite.

1. Select Customize to pick a pilot. Create a room.
2. Choose Try controls to explore Skyfall for 60 seconds while waiting. A guest arriving returns you to the lobby.
3. Copy Invite and open it in another visible browser window on this computer. Pick a different name, join, then click Ready. Start the round from the host. Use up to six windows.
4. Tap or hold A/D or the arrow keys to move. W or Space lifts. S speeds up descent in open air. Fly around the sides of solid islands. Aim with the pointer and hold primary click to fire. Use Enter for text and Tab for scores. Touch devices use two sticks.

## Current limits

Vite provides temporary WebSocket signaling at /signal. Browsers exchange game state and text via WebRTC. This prototype assumes trusted local players. Keep the host visible to avoid browser throttling. Leaving as host ends the room. Public Firebase signaling, support for restrictive networks, host migration, voice and the full equipment system remain future work. The static build alone cannot host rooms. The live Firebase database remains locked.

## Checks

- `npm run check` checks TypeScript after route generation by dev or build.
- `npm test` runs the simulation tests.
- `npm run controls` checks tap and hold movement, chat focus and Web Audio output with Playwright Chromium. Set URL to the running server, default http://localhost:3017.
- `npm run smoke` exercises a six-player room with Playwright Chromium. Set URL to the running local server address if it differs from http://localhost:3000.
- `npm run build` generates the static app in dist/client.

See [roadmap](ROADMAP.md) and [art prompts](design/production-prompts.md).
