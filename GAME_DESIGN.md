# reMiniMilitia • Game design

This is the first-release plan. Start with [the roadmap](ROADMAP.md) for delivery order. Values below are playtest targets.

## One round

Two to six friends enter a private room, choose a nickname and pilot, and play Free For All on Skyfall. The host selects 3, 5 or 10 minutes. Default to five. Show all six seats even if only two play. Start when all connected guests are ready. Lock entry at countdown except for returning participants.

Every pilot starts with 100 HP, full fuel and the same equipment. Each opponent elimination earns one point. Count a death for a fall, with no point awarded for an unassisted fall. No score cap. Rank by most eliminations, then fewest deaths. If still tied for first, only tied pilots play sudden death. First uncontested elimination wins. Replay simultaneous ties. Other pilots spectate.

Respawn after three seconds at a safe point away from opponents. Give two seconds of protection, ending early on attack. Show a clear shield effect and countdown. The results screen offers Rematch with the same settings or Lobby for changes. Require fresh readiness before replay.

## Movement and map

- Use quick horizontal acceleration, momentum, gravity and independent 360° aim. Pilots pass through one another. No fall damage on landing.
- Five seconds of continuous thrust drains a full tank. Refill in four grounded seconds. Try eight seconds for a full airborne refill with thrust released. Test recovery from empty fuel above the lowest ledge.
- Islands block movement from above, below and both sides. S accelerates descent only in open air. Follow the local pilot smoothly and keep the horizon stable.
- Build a wider arena than the viewport. Place six distributed spawns, upper islands, a central bridge, lower recovery routes and open flight lanes. Keep waterfalls and distant turbines decorative. Mark the lower world boundary clearly.
- Test every spawn with a full tank and every recovery route with partial fuel. Two players should be able to find each other without a long search. Six should have room to spread out.

## Equipment and customization

Two slots, equal starter equipment, fictional arcade pickups, health, fuel and ammunition. Randomize equipment among authored pickup pads using the host's round seed. Start testing with 15-second replenishment. Keep pickup state consistent for all players. Tune effects and replenishment after testing the arena.

Offer four human and four armored pilots. Eight outfit, scarf and helmet colors where applicable, plus six trail colors. All cosmetic, all available immediately. Use the same collision bounds and movement for everyone. Save nickname and appearance locally.

## Scope

Include desktop, landscape phone and tablet play, adjustable touch controls, fullscreen where supported, installable PWA, music, effects, optional vibration, [room voice and text](MULTIPLAYER.md). No teams, extra maps, bots, purchases, ads, public rankings or account signup in this release.
