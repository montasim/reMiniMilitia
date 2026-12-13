# reMiniMilitia project instructions

## Current scope

The owner approved development after the planning pass. The first local playtest uses TanStack Start, Tailwind CSS, Phaser and WebRTC. See README.md for local testing and current limitations. Preserve early experiments. Keep deployment separate from local development.

## Source of truth

- [Game design](GAME_DESIGN.md) defines the one-map, one-mode release.
- [Architecture](ARCHITECTURE.md) records service boundaries and setup status.
- [Multiplayer](MULTIPLAYER.md) covers rooms, WebRTC, voice and text.
- [UI guide](UI_DESIGN.md) links all 17 concepts. [Asset plan](ASSET_PLAN.md) covers original art and audio.
- [Roadmap](ROADMAP.md) gives milestone order and acceptance evidence.

## Working agreements

Use TanStack Start with React, TypeScript and Tailwind CSS through Vite. Plan for static SPA hosting on Netlify. Use Phaser 3 for the arena and React for interactive overlays.

Use the owner's latest decisions. Keep reMiniMilitia focused on 2–6 friends, Free For All, Skyfall, desktop and touch. Respect the zero-cost limit. Do not enable billing, paid relays or overages. Keep the neighboring Ludo project, credentials and hosting untouched. Use separate Firebase and Netlify resources.

Do not commit private credentials, browser tokens or lobby messages. Keep Firebase closed until tested rules exist. Microphones start muted. Do not record voice. Preserve approved mockups and save revisions separately.

After implementation approval, inspect the actual package scripts and early JavaScript before reuse. Validate networking early. Report test evidence and unverified cases separately. Update relevant documents when decisions change. Never describe mockups, estimates or planned milestones as working features.
