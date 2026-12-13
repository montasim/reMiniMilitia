# reMiniMilitia • Rooms and communication

## Session lifecycle

1. Sign in anonymously. Create a random five-character uppercase code without ambiguous characters. Reserve atomically and retry collisions. Never treat a code as proof of player identity.
2. Invitation links prefill the code. Confirm nickname before joining. Atomically claim one of six slots for a unique UID. Reject full, expired or active rooms with distinct messages. Only the returning UID can reclaim a reserved slot.
3. Register disconnect cleanup before marking presence. Display connecting, ready and offline separately. Allow the host to remove a participant. A guest can only change their own readiness.
4. Exchange WebRTC offers, answers and ICE candidates for each peer pair. Use one initiator per pair based on stable slot order. Discard stale messages by session generation. Confirm gameplay connectivity before countdown. Voice is optional.
5. Lock the round roster and publish a match ID, host epoch, seed and start time. Use host elapsed time for score and countdown. Finish once for each match ID. Clear readiness for replay.

## Database boundaries to test

The current host writes `rooms/{code}/settings` with the map, minutes and enemy mode at room creation. A signed-in guest with the exact code can subscribe to just these settings while the join form is open. The preview is read-only and consumes no player seat. Leaving the form or changing the code stops the subscription. The settings disappear when the room is deleted. Old invite parameters are ignored.

| Path under rooms/{code} | Access plan |
|---|---|
| settings | Map, duration and enemy activity. Written once at creation and readable by exact room code |
| members/{uid} | Room members read roster. Validate own claim, name, appearance and ready flag. Enforce six slots atomically |
| presence/{uid} | Owner writes connection state. Members read |
| signals/{recipient}/{sender} | Only the named active sender writes and recipient reads. Bound size and lifetime |
| host | Compare-and-swap election with increasing epoch and current membership checks |

Deny root and whole-room reads. Firebase grants cascade, so scope rules to child paths. Keep transient signaling separate from replicated gameplay. Test unauthorized reads, forged IDs, duplicate slots, simultaneous joins, removed users and invalid host transitions in the emulator. Expire stale claims on access and clean up when the last player leaves. Do not rely on a departing browser to complete cleanup.

## Live match

Use a star with the host at the center. Begin testing at 60 simulation steps per second and 15 snapshots per second. Sequence inputs and snapshot acknowledgements. Use unordered time-sensitive messages for movement, reliable ordered messages for round transitions and scoring, and a separate reliable channel for chat. Discard stale updates. Predict locally, reconcile against host state and interpolate opponents. Bound message queues. Reduce snapshot frequency under congestion.

Try a 20-second reconnect window. Restore the latest authoritative state and discard queued stale input. For host loss, freeze the round, elect the first eligible connected slot using a transaction, advance the epoch and resume from the latest shared checkpoint. Reject old-host packets. If peers cannot agree on state, return to the lobby without declaring a winner. Test mobile background suspension as a disconnect.

## Room communication

- Relay text through the host to current members. Limit to 150 characters, render as plain text, rate-limit bursts and deduplicate IDs. Provide emojis, quick replies and local mute. Keep history in memory only and discard on room exit.
- Negotiate one audio transceiver on each host connection alongside the data channel. The host mixes incoming Web Audio sources for each opted-in guest, excluding their own input. The host can relay while local playback is off. This keeps six players at five connections and adds processing and upload load on the host. Never record voice.
- Join muted. Request microphone permission only on explicit activation. Keep listening and transmitting independent. Provide push-to-talk and a selectable open mic toggle on desktop and touch. Stop transmitting on blur, interruption or room exit. Avoid voice shortcuts while typing.
- If permission is denied, voice fails or relay capacity runs out, keep text and gameplay usable where connected. Show the affected feature and retry action. Never stream audio through Firebase.
- Test direct, relayed and unreachable connections. Log aggregate timing and byte counts only. No chat content, raw signaling payloads or microphone data in diagnostics.
