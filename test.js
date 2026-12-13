import { test } from "node:test";
import assert from "node:assert/strict";
import { start, blank, tick } from "./src/game.ts";
const make = () =>
  start(
    [0, 1].map((id) => ({ id, name: "Pilot" + id, skin: id, ready: true })),
    5,
  );
function advance(s, i, frames) {
  for (let n = 0; n < frames; n++) tick(s, i, 1 / 60);
}
test("fuel lasts five seconds, recovers on landing, and the island catches a fast descent", () => {
  const s = make(),
    p = s.players[0];
  p.x = 165;
  advance(s, { 0: { ...blank(), up: true } }, 300);
  assert.ok(p.f < 0.01);
  assert.equal(p.y, 27);
  advance(s, { 0: { ...blank(), down: true } }, 400);
  assert.equal(p.y, 601);
  assert.equal(p.f, 100);
});
test("spawn shield, score and respawn", () => {
  const s = make(),
    [a, b] = s.players;
  b.x = a.x + 80;
  advance(s, { 0: { ...blank(), fire: true } }, 110);
  assert.equal(b.hp, 100);
  advance(s, { 0: { ...blank(), fire: true } }, 60);
  assert.equal(a.k, 1);
  assert.equal(b.d, 1);
  assert.ok(b.wait > 0);
  advance(s, {}, 182);
  assert.equal(b.hp, 100);
  assert.ok(b.safe > 0);
});
test("ties extend play, a lead ends the match", () => {
  const s = make();
  s.time = 0.01;
  advance(s, {}, 1);
  assert.equal(s.overtime, true);
  s.players[0].k++;
  advance(s, {}, 1);
  assert.equal(s.over, true);
});
test("thrust stops at the center of an island underside", () => {
  const s = make(),
    p = s.players[0];
  p.x = 65;
  advance(s, { 0: { ...blank(), up: true } }, 90);
  assert.equal(p.y, 215 + 130 * 0.24 + 24);
  assert.equal(p.vy, 0);
});
test("both walls block sideways movement", () => {
  for (const dir of [-1, 1]) {
    const s = make(),
      p = s.players[0];
    Object.assign(p, { x: dir === 1 ? 189 : 521, y: 428, vx: dir * 315 });
    advance(s, { 0: { ...blank(), x: dir } }, 2);
    assert.equal(p.x, dir === 1 ? 191 : 519);
    assert.equal(p.vx, 0);
  }
});
test("a downward shot cannot pass through the ground at point blank range", () => {
  const s = make();
  advance(s, { 0: { ...blank(), a: Math.PI / 2, fire: true } }, 1);
  assert.equal(s.shots.length, 0);
  assert.equal(s.effects.at(-1).kind, "rock");
});
test("flight paths agree with the aim ray in all octants", () => {
  for (let j = 0; j < 8; j++) {
    const s = make(),
      p = s.players[0];
    p.y = 360;
    const a = (j * Math.PI) / 4;
    advance(s, { 0: { ...blank(), a, fire: true } }, 1);
    const b = s.shots[0];
    assert.ok(Math.abs(Math.cos(a) - b.vx / 850) < 1e-6);
    assert.ok(Math.abs(Math.sin(a) - b.vy / 850) < 1e-6);
    assert.ok(
      Math.abs((b.x - p.x) * Math.sin(a) - (b.y - p.y - 5) * Math.cos(a)) <
        1e-6,
    );
  }
});
