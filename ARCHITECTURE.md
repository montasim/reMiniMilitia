# reMiniMilitia • Architecture

**Status** — Local prototype available. The target design below extends the [current implementation](README.md). The TypeScript simulation in src/game.ts supersedes the early root JavaScript experiments.

## Ownership

| Layer | Responsibility |
|---|---|
| TanStack Start + React + TypeScript | Application shell, typed routes, invite links and room session lifecycle |
| Tailwind CSS | Responsive menus, accessible controls, lobby, chat and HTML HUD overlays |
| Phaser 3 | Skyfall and Neon Harbor rendering, camera, animation and effects. The host runs collisions in the shared game simulation. |
| Shared TypeScript simulation | Fixed-step movement and deterministic rules, independent of rendering |
| Vite + Netlify Free | Build and serve a static HTTPS application on a new site |
| Firebase Spark | Anonymous identity, membership, presence and WebRTC signaling |
| Browser WebRTC | Match inputs, snapshots, chat and optional voice |

The creator's browser simulates the match. The project owner's PC can stay off. The host must keep the tab active until handoff. A trusted-friends host can manipulate results. Do not use these results for competitive public rankings.

Route keyboard, pointer and touch events into the same input format. The simulation consumes inputs and publishes snapshots. Renderers interpolate these snapshots. UI reads events and never writes opponent state. Tear down listeners, timers, media tracks and connections when leaving a room. Cache versioned static assets only. Delay PWA updates until outside a match.

## Application shell and routing

Use [TanStack Start SPA mode](https://tanstack.com/start/latest/docs/framework/react/guide/spa-mode) to publish a static shell. Configure Netlify to serve that shell for application routes while preserving static asset paths. Test a fresh visit and browser refresh at /join/K7M4X. Validate the code before pre-filling the join form. No runtime server functions are required for the core game.

Keep the root shell safe to prerender. Load Phaser dynamically after the game view mounts in the browser. Initialize WebRTC, media devices, Firebase sessions and local preferences only in the browser. Keep the room session mounted across lobby, match and results so switching views does not disconnect voice or peers.

Use the [Tailwind CSS Vite plugin](https://tailwindcss.com/docs/installation/using-vite) and import the shared stylesheet at the root. Keep frame-by-frame rendering in Phaser. React updates the overlay when displayed values change.

## Firebase setup record

Verified 13 December 2026 in the [reMiniMilitia console](https://console.firebase.google.com/project/reminimilitia/overview). Project ID **reminimilitia** uses Spark. The web app **reMiniMilitia Web** is registered. Anonymous sign-in is enabled. Analytics, Gemini integration and Firebase Hosting were left off during setup.

The locked database is https://reminimilitia-default-rtdb.asia-southeast1.firebasedatabase.app in Singapore. An unauthenticated GET to /rooms.json returned HTTP 401 with Permission denied. Both read and write rules are false. Gameplay access and SDK integration await room rule tests.

### Setup checklist for reference

1. Create a new reMiniMilitia project on Spark. Leave billing, Analytics and optional integrations off.
2. Register a web app without Firebase Hosting. Enable Anonymous sign-in only.
3. Create a [Realtime Database in Singapore](https://firebase.google.com/docs/database/locations) for proximity to Bangladesh. Start locked. Leave it locked until membership rules pass emulator tests.
4. During implementation, supply the web configuration through build settings. Never put admin credentials, account tokens or long-lived relay secrets in the client.
5. Verify the Spark badge, provider status and database location. Confirm an unauthenticated request cannot read rooms. See [Firebase rules](https://firebase.google.com/docs/database/security).

## Zero-cost boundary

Use no linked billing account, paid TURN, automatic upgrades or billable overages. [Spark quotas](https://firebase.google.com/docs/projects/billing/firebase-pricing-plans) can interrupt service. Check the [current allowances](https://firebase.google.com/pricing) and Netlify limits before launch. Measure database downloads, hosting transfer and relay bytes separately. Direct WebRTC consumes device bandwidth. Restricted networks may require a relay.

Default to direct connections. Enable a relay only after verifying a hard free cap, credential handling and a tested failure path. Evaluate a low-rate Firebase fallback separately. At unavailable capacity show a clear retry message. Never silently switch to a paid tier. See [network plan](MULTIPLAYER.md).
