import type { Player, State } from "./game.ts";
import { W } from "./maps.ts";
import { random } from "./loot.ts";

export const activity = {
  Off: { cap: 0, interval: 0 },
  Low: { cap: 4, interval: 30 },
  Normal: { cap: 5, interval: 15 },
  High: { cap: 6, interval: 8 },
};
export type Activity = keyof typeof activity;
export const creatures = {
  Robot: { hp: 50, speed: 97, damage: 14, radius: 18 },
  Rat: { hp: 25, speed: 163, damage: 8, radius: 12 },
  Roach: { hp: 25, speed: 122, damage: 7, radius: 12 },
};
export type Enemy = {
  id: number;
  kind: keyof typeof creatures;
  x: number;
  y: number;
  dir: number;
  hp: number;
  age: number;
  ledge: number;
  attack: number;
  cooldown: number;
  flying: boolean;
  moving: boolean;
  hover: number;
};
export function population(mode: Activity, seed: number) {
  return {
    mode,
    seed: (seed ^ 0xa94c7) >>> 0,
    next: 3,
    serial: 0,
    enemies: [] as Enemy[],
  };
}
type Point = { x: number; y: number };
type Solid = (x: number, y: number) => boolean;
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
const nearest = (p: Point, players: Player[]) =>
  Math.min(...players.map((q) => distance(p, q)));

function spawn(
  s: State,
  platforms: number[][],
  solid: Solid,
  players: Player[],
) {
  const w = s.wildlife;
  const kinds = Object.keys(creatures) as Enemy["kind"][];
  // Start with a mix, then favor security bots around the docks.
  const kind =
    kinds.find((k) => !w.enemies.some((e) => e.kind === k)) ??
    (s.map === "harbor" && random(w) < 0.35
      ? "Robot"
      : kinds[Math.floor(random(w) * 3)]);
  const { radius, hp } = creatures[kind];
  let best = Infinity;
  let candidate: Enemy | undefined;
  for (let pass = 0; pass < 2; pass++)
    for (const [ledge, [left, top, width]] of platforms.entries()) {
      const hover = kind === "Robot" && pass === 1 ? 112 : 0;
      const x = left + 25 + random(w) * (width - 50),
        y = top - radius - hover;
      const point = { x, y };
      const d = nearest(point, players);
      if (d < 190 || w.enemies.some((e) => distance(point, e) < 175)) continue;
      if (
        [-radius, 0, radius].some(
          (dx) => solid(x + dx, y) || solid(x + dx, y - radius),
        )
      )
        continue;
      const favored =
        kind === "Robot"
          ? top < 950
          : kind === "Rat"
            ? top >= 790
            : top >= 1000;
      const open =
        kind === "Robot" &&
        players.some(
          (p) => distance(p, point) < 355 && clearPath(point, p, solid),
        );
      const score =
        Math.abs(d - 310) +
        random(w) * 260 -
        (favored ? 205 : 0) -
        (open ? 250 : 0);
      if (score >= best) continue;
      best = score;
      candidate = {
        id: w.serial + 1,
        kind,
        x,
        y,
        dir: random(w) < 0.5 ? -1 : 1,
        hp,
        ledge,
        age: 0,
        attack: 0,
        cooldown: 0,
        flying: !!hover,
        moving: false,
        hover,
      };
    }
  if (candidate) {
    w.serial++;
    w.enemies.push(candidate);
  }
}

export function clearPath(a: Point, b: Point, solid: Solid) {
  const steps = Math.ceil(distance(a, b) / 6);
  for (let i = 1; i < steps; i++)
    if (solid(a.x + ((b.x - a.x) * i) / steps, a.y + ((b.y - a.y) * i) / steps))
      return false;
  return true;
}

export function updateWildlife(
  s: State,
  dt: number,
  platforms: number[][],
  solid: Solid,
  bite: (p: Player, enemy: Enemy, damage: number) => void,
) {
  const w = s.wildlife;
  const { cap, interval } = activity[w.mode];
  if (!cap) return;
  const players = s.players.filter((p) => !p.wait);
  w.enemies = w.enemies.filter(
    (e) => e.hp > 0 && !(e.age > 35 && nearest(e, players) > 950),
  );
  if (players.length && (w.next -= dt) <= 0) {
    const count = w.serial === 0 && w.mode !== "Low" ? 3 : 1;
    for (let i = 0; i < count && w.enemies.length < cap; i++)
      spawn(s, platforms, solid, players);
    w.next = interval * (1 + random(w));
  }
  for (const e of w.enemies) {
    const { speed, radius: r, damage } = creatures[e.kind];
    const [left, top, width] = platforms[e.ledge];
    e.age += dt;
    e.cooldown = Math.max(0, e.cooldown - dt);
    e.moving = false;
    if (e.age < 0.65) continue;
    let target: Player | undefined,
      range = e.kind === "Rat" ? 270 : 355;
    for (const p of players) {
      const d = distance(e, p);
      if (p.safe || p.wait || d >= range || !clearPath(e, p, solid)) continue;
      if (e.kind === "Rat" && Math.abs(p.y - e.y) > 45) continue;
      target = p;
      range = d;
    }
    // A visible wind-up gives pilots a chance to dodge.
    if (e.attack > 0) {
      e.attack = Math.max(0, e.attack - dt);
      if (!e.attack) {
        if (target && range < r + 35) bite(target, e, damage);
        e.cooldown = 1.4;
      }
      continue;
    }
    if (target && range < r + 25) {
      if (!e.cooldown) e.attack = 0.32;
      continue;
    }
    const flight =
      target &&
      (e.kind === "Robot" ||
        (e.kind === "Roach" &&
          (Math.abs(target.y - e.y) > 24 ||
            target.x < left ||
            target.x > left + width)));
    const patrolY = top - r - e.hover;
    const airborne =
      e.y !== patrolY || e.x < left + r || e.x > left + width - r;
    const step = speed * dt * (target ? 1 : 0.38);
    let dx = e.dir * step,
      dy = 0;
    if (flight || airborne) {
      const goal = target ?? { x: left + width / 2, y: patrolY };
      const scale = Math.min(1, step / Math.max(0.01, distance(e, goal)));
      dx = (goal.x - e.x) * scale;
      dy = (goal.y - e.y) * scale;
      if (Math.abs(goal.y - e.y) <= step) dy = goal.y - e.y;
    } else {
      if (target) dx = Math.sign(target.x - e.x) * step;
      if (e.x + dx < left + r || e.x + dx > left + width - r)
        dx = target ? 0 : -dx;
    }
    const free = (x: number, y: number) =>
      x >= r &&
      x <= W - r &&
      !solid(x - r, y - r + 1) &&
      !solid(x + r, y - r + 1) &&
      !solid(x - r, y + r - 1) &&
      !solid(x + r, y + r - 1);
    if (dx) e.dir = Math.sign(dx);
    if (dx && free(e.x + dx, e.y)) {
      e.x += dx;
      e.moving = true;
    } else if (!target) e.dir *= -1;
    if (dy && free(e.x, e.y + dy)) {
      e.y += dy;
      e.moving = true;
    }
    e.flying = e.kind !== "Rat" && (e.y !== top - r || !!flight);
  }
}
