import { start, blank, tick } from "../src/game.ts";
import { Frames, Inputs, unpack, unpackInput } from "../src/packets.ts";
import assert from "node:assert/strict";
const json = (x) =>
  JSON.stringify(x, (_, v) =>
    typeof v === "number" ? Math.round(v * 100) / 100 : v,
  );
const mb = (n) => (n / 1e6).toFixed(2);
for (const n of [2, 4, 6])
  for (const map of ["skyfall", "harbor"]) {
    const p = Array.from({ length: n }, (_, id) => ({
        id,
        name: "Pilot " + id,
        skin: id,
        ready: true,
      })),
      state = start(p, 5, 42, map, "Normal");
    let before = 0,
      after = 0,
      t = 0,
      received;
    const inputs = p.map(() => blank()),
      frames = new Frames(),
      controls = new Inputs();
    for (let i = 0; i < 18750; i++) {
      inputs.forEach((s, j) =>
        Object.assign(s, {
          x: Math.sign(Math.sin(i / 210 + j)),
          a: Math.sin(i / 52 + j) * 3,
          up: (i + j * 11) % 190 < 70,
          fire: i % 90 < 55,
          reload: i % 160 === 0,
          toss: i % 620 === 0,
        }),
      );
      while (t < Math.floor((i + 1) * 0.96)) {
        tick(state, inputs, 1 / 60);
        t++;
      }
      if (i % 3 === 2) {
        const legacy = json({ state }),
          packet = frames.pack(state);
        before += Buffer.byteLength(legacy);
        after += packet.byteLength;
        received = unpack(packet, received);
        assert.deepEqual(received, JSON.parse(legacy).state);
      }
      if (i % 2 === 1) {
        const packet = controls.next(inputs[1], i * 16);
        before += Buffer.byteLength(json({ input: inputs[1] }));
        if (packet) {
          after += packet.byteLength;
          assert.deepEqual(unpackInput(packet), JSON.parse(json(inputs[1])));
        }
      }
    }
    console.log(
      map,
      n,
      "players, MB per guest",
      mb(before),
      "to",
      mb(after),
      ((1 - after / before) * 100).toFixed(1) + "% saved",
    );
  }
