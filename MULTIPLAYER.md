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

## Moving off TURN

Both peers advertise migration support in the lobby handshake. If either browser reports a relay candidate on the selected ICE pair, the host tests a separate STUN-only connection after 30 seconds. Failed probes leave the existing connection in place. The next delays are 60 seconds, two minutes, then five minutes between attempts. Browser network change and online events can request an earlier check. Browser support for those signals varies.

The existing ordered data channel carries the offer, answer and handoff messages. Each probe has its own sequence number. The two peers exchange a check and response on the new route before switching. Each side sends its final marker on the old stream and holds any early direct packets until the marker arrives. This preserves the order of game deltas, chat and actions. The host releases the relay after acknowledgment. Voice uses the existing microphone and listener preferences with a new audio transceiver.

The relay must still work long enough to exchange the handoff messages. This procedure cannot recover a completely disconnected session. Old clients continue using their original route.

## Live match

The host simulates at 60 steps per second and normally sends about 21 updates per second to each guest. Protocol 1 uses MessagePack changes against each guest's last sent frame on the reliable, ordered room channel. It sends a full frame at match start, every 60 updates and at match end. Congested peers skip updates without advancing their baselines. Four-byte controls are sent on change, on one-shot actions and periodically while held. Peers without a matching protocol keep the JSON format.

Run `npm run bandwidth` to compare both formats on the same five-minute input traces. On Skyfall and Neon Harbor with six pilots and Normal enemies, payloads per guest dropped from 22.08–22.84 MB to 1.17–1.21 MB. The test compares every decoded frame with the earlier JSON precision. These measurements exclude signaling, transport overhead, retransmissions, chat and audio.

Try a 20-second reconnect window. Restore the latest authoritative state and discard queued stale input. For host loss, freeze the round, elect the first eligible connected slot using a transaction, advance the epoch and resume from the latest shared checkpoint. Reject old-host packets. If peers cannot agree on state, return to the lobby without declaring a winner. Test mobile background suspension as a disconnect.

## Room communication

- Relay text through the host to current members. Limit to 150 characters, render as plain text, rate-limit bursts and deduplicate IDs. Provide emojis, quick replies and local mute. Keep history in memory only and discard on room exit.
- Negotiate one audio transceiver on each host connection alongside the data channel. The host mixes incoming Web Audio sources for each opted-in guest, excluding their own input. The host can relay while local playback is off. This keeps six players at five connections and adds processing and upload load on the host. Never record voice.
- Join muted. Request microphone permission only on explicit activation. Keep listening and transmitting independent. Provide push-to-talk and a selectable open mic toggle on desktop and touch. Stop transmitting on blur, interruption or room exit. Avoid voice shortcuts while typing.
- If permission is denied, voice fails or relay capacity runs out, keep text and gameplay usable where connected. Show the affected feature and retry action. Never stream audio through Firebase.
- Test direct, relayed and unreachable connections. Log aggregate timing and byte counts only. No chat content, raw signaling payloads or microphone data in diagnostics.
