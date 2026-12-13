# reMiniMilitia • Delivery roadmap

**Current phase — Local playable prototype.** See [local instructions](README.md). Development approved. Public release pending.

The static build and invite refresh passed locally. Six separate Chromium sessions on one computer exchanged WebRTC data and entered the same match. A seventh join was refused. Network feasibility remains open for separate physical devices, multiple networks, voice and relay behavior. The prototype uses temporary local signaling, one reliable channel and simple shared snapshots. It does not yet implement all the design targets below.

## Review and service preparation

- [x] Record game rules, network design, interface, assets, milestones and working instructions.
- [x] Index 17 approved concept images, including voice and text.
- [x] Verified the Firebase Spark project, web registration, anonymous authentication and locked Singapore database. See [architecture](ARCHITECTURE.md).
- [x] Reviewed the plan and began development with the owner's approval.

## Playable milestones after approval

| Order | Build | Evidence to collect |
|---|---|---|
| 0 | TanStack Start SPA shell, TypeScript and Tailwind CSS via Vite | Verify static build, direct invite links, refresh, responsive styling and browser-only Phaser initialization |
| 1 | Network feasibility with temporary shapes | Six real browser sessions, two networks, direct and restricted paths, voice load, free quota estimate and a rejected seventh join |
| 2 | Menu, pilot selection and settings | Compare desktop, phone and tablet against mockups. Reload preserves preferences |
| 3 | Skyfall movement slice | Test thrust, refill, camera, platform drops, touch input and all six spawn routes |
| 4 | Complete local match rules | Verify pickups, scoring, protection, ties and rematch reset using controlled simulations |
| 5 | Private online rooms | Code, link and QR join, ready flow, removal and access rule tests |
| 6 | Real-time matches | Six pilots agree on scores, timer and winner after reconnect and host loss |
| 7 | Text and voice | Permission denied, push-to-talk, mute, quick replies and voice interruption without losing play |
| 8 | Art, audio, PWA and polish | Final roster, low-effects mode, installation, safe updates and measured frame times |
| 9 | Release candidate | Verify new Netlify Free site, quota behavior, HTTPS, cross-network invite and rollback before public launch |

## Verification matrix

Run two-player smoke tests and six-player 10-minute sessions. Include Chrome and Edge desktop, Android Chrome, iPhone Safari and a tablet. Check Wi-Fi, mobile data, 150 ms simulated delay, packet loss, background tabs and host departure. Measure frame time, round-trip latency, state corrections, reconnect time and transfer per service. Aim for smooth 60 FPS on target PCs and at least 30 FPS on lower-powered phones. Record actual results, including failures.

Stop release if room access leaks, audio transmits while muted, two hosts can score concurrently, or the plan requires billing. If relay-free connectivity is insufficient, report the tested limits and keep paid services disabled. Keep a known-good build for rollback.
