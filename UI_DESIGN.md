# reMiniMilitia • Interface guide

## Approved concept library

| Round | Screens |
|---|---|
| Identity and PC | [logo](design/concepts-01/logo.png) · [menu](design/concepts-01/menu.png) · [customize](design/concepts-01/customize.png) · [skyfall](design/concepts-01/skyfall.png) |
| Match flow | [create](design/concepts-02/create.png) · [join](design/concepts-02/join.png) · [lobby](design/concepts-02/lobby.png) · [loading](design/concepts-02/loading.png) · [mobile](design/concepts-02/mobile.png) · [scoreboard](design/concepts-02/scoreboard.png) · [results](design/concepts-02/results.png) · [settings](design/concepts-02/settings.png) |
| Communication | [lobby chat](design/concepts-03/lobby-chat.png) · [pc chat](design/concepts-03/pc-chat.png) · [mobile live](design/concepts-03/mobile-live.png) · [mobile chat](design/concepts-03/mobile-chat.png) · [voice settings](design/concepts-03/voice-settings.png) |

Use the third round for communication, the second for base layout and the first for character identity. The concepts show examples. Use live names, code, time and scores. Reuse the same selected portrait throughout, especially Nova and Echo.

## Visual language

Use cel shading, strong silhouettes and golden light. Place ivory headings on deep navy #101827, cyan #22D3EE for focus, golden orange #FFAC32 for primary actions, mint #43E89B for ready and coral #FF5252 for muted or error states. Pair colors with icons and labels. Try Barlow Condensed Black Italic for headings and Barlow for messages. Keep the approved wordmark separate. Render controls as interactive elements over independent art layers.

## Tailwind CSS implementation

Define the palette, typography and spacing as shared Tailwind theme tokens. Reuse React components for buttons, panels, player rows and chat across TanStack Start routes. Size overlays for phone, tablet and desktop using both available height and width. Let pointer input pass through noninteractive overlays to the Phaser canvas. Capture touches only on active controls.

## Screen behavior

Home offers Create Room, Join Room, How to Play and Settings. Show connectivity only after a real connection check. Preserve the nickname on retry. Provide copy, share and QR invite options. Guests see Ready in place of Start Match. Show room-full, expired, offline and reconnect states inline with a way back.

Keep health and fuel upper left, timer centered, score and settings upper right. Keep the center free. Use the same roster for the lobby, score overlay and results. Highlight the local player. Show winner artwork only for the winner. Other players see their placement.

| Action | PC | Landscape touch |
|---|---|---|
| Run, thrust, descend faster | A/D, W or Space, S | Left stick |
| Aim and fire | Pointer and primary click | Right stick drag |
| Swap, reload, collect | Q or wheel, R, E | Swap, reload and contextual pickup |
| Scoreboard | Hold Tab during play | Tap trophy |
| Chat | Enter opens or sends, Esc dismisses | Bubble, quick replies or keyboard |
| Voice | Hold V or toggle in open mic mode | Hold mic or tap in open mic mode |
| Settings | Esc outside chat | Gear |

Keep keyboard focus inside open dialogs. Disable gameplay shortcuts while editing text. Display an active speaker and separate mic, incoming audio and individual mute indicators. Collapse mobile chat after sending to uncover the left platform. Keep unread counts visible. Menus do not pause online matches.

Test keyboard-only menu navigation, reduced motion, 44 CSS pixel touch targets, device safe areas and simultaneous touches. Offer handedness, size, opacity and sensitivity controls. Test phone and tablet layouts separately, including landscape keyboards and portrait rotation guidance.

## Implemented interface pass

The home screen uses the independent pilots in src/art/flight.webp above src/art/sunset.webp. Flight.tsx renders the jet trails and respects reduced motion. Room creation, joining, lobby and customization share src/art/hangar.webp. Join accepts a five-character code or a pasted invite link.

Keep original PNGs in design/production and WebP exports in src/art. Vite fingerprints these files so repeat visits can reuse cached artwork until it changes. The home page preloads the sunset, pilots and logo. Invite links preload the hangar, character picker and vista instead. The Skyfall loading screen stays visible until the screen's images and fonts settle, with a 15-second fallback for stalled requests.

The character picker keeps the original resolution. Match pilots use 256-pixel cells and pickups use 192-pixel cells. Platforms and pond art use 1152 × 384 textures. Low, Medium and reduced motion skip the animated pond texture. On connections without a browser data saver signal, the lobby begins loading the game module and match textures in preparation for play. Guests see their selected character during match loading.

The match loader follows Phaser asset progress. Health and fuel use the selected pilot portrait and separate angled gauges. The timer shows the mode. Ammo moves from the lower right on desktop to the upper right on touch layouts, with a separate reload button beside the right stick. The scoreboard and results use the same ranked roster. Portrait lobbies omit empty seats to keep actions visible. Audio, Controls, Graphics and General are accessible in a modal. Voice is opt-in and latency appears for guests who enable the readout. Individual mute and remote speaker indicators remain design goals.

Run npm run controls against the local server for browser checks of independent pilot motion, reduced motion, health and fuel values, and keyboard input. Run npm run smoke for multiplayer checks.

Both room forms show a full character preview, previous and next controls, and eight selectable portraits. Selecting a character preserves the pilot name and room code. Submitting the form saves the selected character on this browser for future rooms.
