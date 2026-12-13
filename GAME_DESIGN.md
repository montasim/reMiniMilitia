# reMiniMilitia • Game design

This is the first-release plan. Start with [the roadmap](ROADMAP.md) for delivery order. Values below are playtest targets.

## One round

Two to six friends enter a private room, choose a nickname and pilot, and play Free For All. The host chooses Skyfall or Neon Harbor and selects 3, 5 or 10 minutes. The default is Skyfall for five minutes. Show all six seats even if only two play. Start when all connected guests are ready. Lock entry at countdown except for returning participants.

Every pilot starts with 100 HP, full fuel and the same equipment. Each opponent elimination earns one point. Count a death for a fall, with no point awarded for an unassisted fall. No score cap. Rank by most eliminations, then fewest deaths. If still tied for first, only tied pilots play sudden death. First uncontested elimination wins. Replay simultaneous ties. Other pilots spectate.

Respawn after three seconds at a safe point away from opponents. Give two seconds of protection, ending early on attack. Show a clear shield effect and countdown. The results screen offers Rematch with the same settings or Lobby for changes. Require fresh readiness before replay.

## Movement and map

- Use quick horizontal acceleration, momentum, gravity and independent 360° aim. Pilots pass through one another. No fall damage on landing.
- Movement caps are 230 world units per second sideways, 290 upward and 455 downward. Keyboard and touch use the same host simulation. The camera and pilots share interpolated display positions.
- Five seconds of continuous thrust drains a full tank. Refill in four grounded seconds. Try eight seconds for a full airborne refill with thrust released. Test recovery from empty fuel above the lowest ledge.
- Islands block movement from above, below and both sides. S accelerates descent only in open air. Follow the local pilot smoothly and keep the horizon stable.
- Build a wider arena than the viewport. Place six distributed spawns, upper islands, a central bridge, lower recovery routes and open flight lanes. Keep waterfalls and distant turbines decorative. Mark the lower world boundary clearly.
- Test every spawn with a full tank and every recovery route with partial fuel. Two players should be able to find each other without a long search. Six should have room to spread out.

## Equipment and customization

The current playtest starts each pilot unarmed, with an arcade blaster nearby. One active blaster holds six shots and comes with six spare rounds. Reload with R or tap Reload. Auto-reload takes 1.25 seconds. When the magazine and reserve are exhausted, find another blaster. Ammo packs add six reserve rounds up to 24. Red and green pickups restore 35 health or 55 fuel. The host seeds the layout and replenishes collected items after 15 seconds. There are 17 pickup zones for nine blasters, three ammo packs, two shields, two Starburst refills and one health or fuel pickup. E or the contextual Swap action replaces the active blaster. A blue shield absorbs up to 50 points. Each pilot starts with one Starburst and can hold three. G or the orb button throws one toward the current aim. Terrain blocks its area effect. Cyan Pulse fires quickly. Purple Echo can bounce once. Orange Comet travels more slowly and deals more damage. Each model appears twice among the opening spawn pads.

Skyfall spans 5360 × 1420 world units plus open sky above the former ceiling. Eight high islands offer new landing spots. Six shafts connect the upper islands to the underground river. Four ponds and the river respond visually to movement. Four cyan updrafts give a free lift unless the player holds descend. The background uses parallax, drifting clouds and rotating turbines.

[Neon Harbor](design/neon-harbor.md) uses mirrored cargo stacks, suspended girders and a central tower with routes above and below it. Two pairs of lettered gates move grounded pilots between opposite banks. Stay clear of a gate to pass over it. The host simulates movement and gate transfers, and sends the map ID with lobby and match updates. Map choice persists through practice and rematches.

Offer four human and four armored pilots. Eight outfit, scarf and helmet colors where applicable, plus six trail colors. All cosmetic, all available immediately. Use the same collision bounds and movement for everyone. Save nickname and appearance locally.

## Scope

Include desktop, landscape phone and tablet play, adjustable touch controls, fullscreen where supported, installable PWA, music, effects, optional vibration, [room voice and text](MULTIPLAYER.md). No teams, bots, purchases, ads, public rankings or account signup in this release.

## Live environments

Starbursts use two seconds of host simulation time from release, including travel and bounces. A ring appears for the last second and three ticks sound in the final half second. Reduced motion keeps the ring steady.

The host applies one activity setting to practice and multiplayer on both maps. Off disables enemies. Low begins with one and adds up to four at 30–60 second intervals. Normal starts with three and adds up to five at 15–30 second intervals. High starts with three and adds up to six at 8–16 second intervals. The first group appears three seconds into play. Positions are randomized away from pilots. Additional robots are more common in Neon Harbor. Rats favor lower platforms and cockroaches favor tunnels.

The host sends enemy state alongside pilots over WebRTC. A red warning lasts 0.32 seconds before each close attack. Cover, spawn protection and dodging can prevent damage. Only pilot encounters affect the kill and death tie-breaker. Each defeated enemy has a 25% chance of leaving health or fuel for 12 seconds. These bonuses are separate from map supply zones.
