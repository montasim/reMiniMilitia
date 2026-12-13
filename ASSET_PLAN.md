# reMiniMilitia • Asset production plan

Use [approved concepts](UI_DESIGN.md) for composition. Build original layered assets. Preserve all three reference folders. Do not import another game's sprites, maps, sound or branding.

| Priority | Deliverable | Acceptance |
|---|---|---|
| First slice | One human pilot and one armored pilot with portraits | Consistent facing, scale, anchor and silhouette in lobby and arena |
| Skyfall | Separate sky, clouds, mountains, turbines, islands, waterfalls, bridge and foreground | Distant layers have softer contrast. Every landing surface matches collision geometry |
| Motion | Idle, run, thrust, drift, crouch, land, hit, knockout and respawn | Smooth transitions, independent aim and readable shield state |
| Gameplay | Equipment, trails, impacts, pickups, icons, health and fuel | Readable at phone size and distinguishable without color |
| Interface | Wordmark, hangar, panels, state icons, voice waveform, roster badges and trophy | No baked-in player data or captions. Include pressed, disabled and focus states |
| Full roster | Four human and four armored designs, tint masks and six trail colors | Shared hitbox and consistent portraits in every screen |
| Audio | Menu loop, match loop, movement, jetpack, pickup, hit, countdown, chat and result cues | Separate music, effects and voice levels. Avoid masking speech |

## Export and review

Keep editable masters outside published assets. Export transparent sprite atlases with named frames, consistent pivots and padding. Prefer compressed backgrounds, scalable icons and locally licensed fonts. Provide a reduced-effects preset for low-power devices. Load only the current screen's assets, then preload the arena in the lobby.

Track source, author, license, usage permission and export version for every production file. Preserve the image-generation prompts with the concepts. Verify redistribution rights and review name availability before public release. Test audio after user interaction, muted mode, unsupported vibration and reconnects. Check contrast in a six-pilot scene before producing additional variants.
