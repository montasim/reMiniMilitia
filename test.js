import { test } from "node:test";
import assert from "node:assert/strict";
import { start, blank, tick, ledges, underside, W } from "./src/game.ts";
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
  assert.ok(p.y < -780);
  assert.ok(p.vy < 0);
  advance(s, { 0: { ...blank(), down: true } }, 400);
  assert.equal(p.y, 601);
  assert.equal(p.f, 100);
});
test("spawn shield, score and respawn", () => {
  const s = make(),
    [a, b] = s.players;
  a.magazine = 6;
  b.x = a.x + 80;
  advance(s, {}, 110);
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
test("jet steering slides along either slope without entering the island", () => {
  for (const dir of [-1, 1]) {
    const s = make(),
      p = s.players[0];
    p.x = dir === -1 ? 125 : W - 125;
    const island = ledges[dir === -1 ? 9 : 10];
    const input = { ...blank(), up: true };
    advance(s, { 0: input }, 90);
    const x = p.x;
    input.x = dir;
    for (let frame = 0; frame < 16; frame++) {
      tick(s, { 0: input }, 1 / 60);
      assert.ok(p.y - 24 >= underside(island, p.x, 14) - 0.001);
      assert.ok(p.jet);
    }
    assert.ok((p.x - x) * dir > 45);
    input.x = -dir;
    advance(s, { 0: input }, 30);
    assert.ok((p.x - x) * dir < 0);
  }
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
  s.players[0].magazine = 6;
  advance(s, { 0: { ...blank(), a: Math.PI / 2, fire: true } }, 1);
  assert.equal(s.shots.length, 0);
  assert.equal(s.effects.at(-1).kind, "rock");
});
test("flight paths agree with the aim ray in all octants", () => {
  for (let j = 0; j < 8; j++) {
    const s = make(),
      p = s.players[0];
    p.magazine = 6;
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
test("pickup, six shots, forced reload, depletion, and a fresh blaster", () => {
  const s = make(),
    p = s.players[0],
    fire = { 0: { ...blank(), fire: true } };
  advance(s, fire, 10);
  assert.equal(s.shots.length, 0);
  p.x = s.drops[0].x;
  advance(s, {}, 1);
  assert.equal(p.magazine, 6);
  assert.equal(p.reserve, 6);
  assert.equal(s.drops[0].wait, 15);
  p.model = "Pulse";
  advance(s, fire, 56);
  assert.equal(p.magazine, 0);
  assert.ok(p.reloading > 0);
  advance(s, fire, 50);
  assert.equal(p.magazine, 0);
  advance(s, {}, 30);
  assert.equal(p.magazine, 6);
  assert.equal(p.reserve, 0);
  advance(s, fire, 125);
  assert.equal(p.magazine, 0);
  assert.equal(p.reloading, 0);
  const ammo = s.drops.find((d) => d.kind === "ammo");
  p.x = ammo.x;
  p.y = ammo.y;
  advance(s, fire, 10);
  assert.equal(p.magazine, 0);
  assert.equal(p.reserve, 6);
  p.x = s.drops[1].x;
  p.y = s.drops[1].y;
  advance(s, {}, 1);
  assert.equal(p.magazine, 6);
  advance(s, {}, 640);
  assert.equal(s.drops[0].wait, 0);
});
test("partial reload transfers only missing rounds and blocks firing", () => {
  const s = make(),
    p = s.players[0];
  p.magazine = 4;
  p.reserve = 6;
  advance(s, { 0: { ...blank(), reload: true, fire: true } }, 1);
  advance(s, { 0: { ...blank(), fire: true } }, 60);
  assert.equal(p.magazine, 4);
  advance(s, {}, 18);
  assert.equal(p.magazine, 6);
  assert.equal(p.reserve, 4);
});
test("both shafts reach the tunnel, which has a solid roof and continuous lower route", () => {
  for (const x of [325, W - 325]) {
    const s = make(),
      p = s.players[0];
    p.x = x;
    p.y = 800;
    advance(s, {}, 100);
    assert.equal(p.y, 1296);
    advance(s, { 0: { ...blank(), x: x === 325 ? 1 : -1 } }, 1231);
    assert.ok(Math.abs(p.x - (W - x)) < 40);
    advance(s, { 0: { ...blank(), up: true } }, 115);
    assert.ok(p.y < 868);
  }
  const s = make(),
    p = s.players[0];
  p.x = 600;
  p.y = 1296;
  advance(s, { 0: { ...blank(), up: true } }, 90);
  assert.equal(p.y, 994);
  advance(s, { 0: { ...blank(), up: true, x: -1 } }, 84);
  assert.ok(p.y < 950);
});
test("seventeen drops with all three models, three ammo pads and solid footing", () => {
  for (let seed = 0; seed < 80; seed++) {
    const s = start([], 1, seed * 119991);
    assert.equal(s.drops.length, 17);
    assert.equal(s.drops.filter((d) => d.kind === "ammo").length, 3);
    assert.equal(new Set(s.drops.slice(0, 6).map((d) => d.model)).size, 3);
    for (const d of s.drops)
      assert.ok(
        ledges.some(([x, y, w]) => d.x > x && d.x < x + w && d.y === y - 24),
      );
  }
});
test("Echo rebounds once, Pulse fires sooner, Comet deals a heavier hit", () => {
  for (const model of ["Pulse", "Echo", "Comet"]) {
    const s = make(),
      [p, q] = s.players;
    p.model = model;
    p.magazine = 6;
    q.x = p.x + 130;
    q.safe = 0;
    advance(s, { 0: { ...blank(), fire: true } }, 1);
    advance(s, {}, 10);
    assert.equal(p.cd <= 0, model === "Pulse");
    advance(s, {}, 4);
    assert.equal(q.hp, model === "Comet" ? 65 : 75);
  }
  const s = make(),
    p = s.players[0];
  p.x = 125; // Align the rebound with the solid ledge over the original spawn.
  p.model = "Echo";
  p.magazine = 6;
  advance(s, { 0: { ...blank(), fire: true, a: Math.PI / 2 } }, 1);
  assert.ok(s.shots[0].bounced && s.shots[0].vy < 0);
  advance(s, {}, 40);
  assert.equal(s.shots.length, 0);
});
test("updraft lifts a grounded pilot for free and descent escapes it", () => {
  const s = make(),
    p = s.players[0];
  Object.assign(p, { x: 865, y: 605, f: 0 });
  advance(s, {}, 38);
  assert.ok(p.y < 470 && p.f > 0);
  advance(s, { 0: { ...blank(), down: true } }, 65);
  assert.equal(p.y, 605);
});
test("reach a high island from below the old ceiling and keep flying in open sky", () => {
  const s = make(),
    p = s.players[0];
  p.x = 165;
  advance(s, { 0: { ...blank(), up: true } }, 145);
  assert.ok(p.y < 0);
  const mid = p.y;
  advance(s, { 0: { ...blank(), up: true } }, 100);
  assert.ok(p.y < mid - 475);
  p.x = 1160;
  advance(s, {}, 150);
  assert.equal(p.y, -454);
});
test("a carried blaster changes only on explicit swap and cancels the previous reload", () => {
  const s = make(),
    p = s.players[0];
  p.x = s.drops[0].x;
  p.magazine = 3;
  p.reserve = 4;
  p.reloading = 0.9;
  s.drops[0].model = "Comet";
  advance(s, {}, 1);
  assert.equal(p.model, "Pulse");
  advance(s, { 0: { ...blank(), swap: true } }, 1);
  assert.equal(p.model, "Comet");
  assert.equal(p.reloading, 0);
  assert.equal(p.magazine, 6);
  assert.ok(s.drops[0].wait > 0);
});
test("shield and Starburst pickups, timed blast, and damage absorption", () => {
  const s = make(),
    [p, q] = s.players;
  Object.assign(q, { x: 500, y: 1296, safe: 0 });
  Object.assign(p, { x: 300, y: 1296, safe: 0 });
  s.drops = [
    { kind: "shield", x: q.x, y: q.y, wait: 0 },
    { kind: "orb", x: p.x, y: p.y, wait: 0 },
  ];
  advance(s, {}, 1);
  assert.equal(p.orbs, 2);
  assert.equal(q.shield, 50);
  advance(s, { 0: { ...blank(), toss: true } }, 1);
  assert.equal(s.orbs.length, 1);
  assert.equal(p.orbs, 1);
  advance(s, {}, 59);
  assert.equal(q.hp, 100);
  q.x = s.orbs[0].x;
  advance(s, {}, 9);
  assert.equal(s.orbs.length, 0);
  assert.equal(q.shield, 0);
  assert.equal(q.hp, 95);
  assert.ok(s.effects.some((e) => e.kind === "nova"));
});
test("a solid island separates an orb burst from a pilot", () => {
  const s = make(),
    p = s.players[0];
  p.safe = 0;
  s.orbs.push({ x: p.x, y: 705, vx: 0, vy: 0, life: 0.01, from: 1 });
  advance(s, {}, 1);
  assert.equal(p.hp, 100);
});
test("slower movement preserves quick braking and direction changes", () => {
  const s = make(),
    p = s.players[0];
  p.x = 1150;
  p.y = 1296;
  advance(s, { 0: { ...blank(), x: 1 } }, 60);
  assert.ok(p.vx <= 230 && p.x > 1360 && p.x <= 1380);
  advance(s, { 0: { ...blank(), x: -1 } }, 4);
  assert.ok(p.vx < 0);
  advance(s, {}, 12);
  assert.ok(Math.abs(p.vx) < 1);
  p.x = 160;
  p.y = 601;
  advance(s, { 0: { ...blank(), up: true } }, 60);
  assert.equal(p.vy, -290);
  advance(s, { 0: { ...blank(), down: true } }, 40);
  assert.equal(p.vy, 455);
});
