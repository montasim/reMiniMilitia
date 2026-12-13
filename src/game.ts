import {
  capacity,
  models,
  type Model,
  reloadTime,
  reserveLimit,
  supplies,
  replenish,
  skyZones,
  random,
} from "./loot.ts";
import {
  population,
  updateWildlife,
  clearPath,
  creatures,
  type Activity,
  type Enemy,
} from "./wildlife.ts";
import { W, H, harbor, gates, type MapId } from "./maps.ts";
export { W, H };
export const movement = {
  horizontal: 230,
  rise: 290,
  fall: 455,
  thrust: 860,
  gravity: 790,
  dive: 1350,
  lift: 1090,
} as const;
export const waters = [
  [445, 720, 868, 22],
  [1960, 2235, 868, 22],
  [3190, 3530, 868, 25],
  [4470, 4810, 868, 25],
  [0, W, 1320, 19],
];
export const vents = [
  [865, 629],
  [1815, 629],
  [3140, 552],
  [4350, 655],
];
export const deck = 868,
  ceiling = 970;
export const bridges = [
  [0, deck, 250],
  [420, deck, 830],
  [1430, deck, 830],
  [2430, deck, 465],
  [3080, deck, 830],
  [4110, deck, 830],
  [5110, deck, 250],
];
export const ledges = [
  [0, 1320, W],
  [0, 625, 285],
  [2395, 625, 285],
  [395, 730, 230],
  [2055, 730, 230],
  [1170, 555, 340],
  [205, 425, 300],
  [2175, 425, 300],
  [530, 265, 215],
  [1935, 265, 215],
  [0, 215, 130],
  [5230, 215, 130],
  [765, 340, 245],
  [1670, 340, 245],
  [1190, 180, 300],
  [760, 629, 225],
  [1695, 629, 225],
  [2590, 192, 180],
  [2820, 422, 220],
  [3030, 552, 236],
  [3250, 295, 230],
  [3375, 705, 196],
  [3550, 485, 250],
  [3790, 190, 310],
  [3870, 648, 275],
  [4140, 365, 236],
  [4250, 655, 230],
  [4520, 180, 255],
  [4610, 505, 278],
  [4820, 730, 180],
  [5075, 625, 285],
  [5010, 315, 174],
  [392, -205, 220],
  [1045, -430, 310],
  [1580, -125, 224],
  [2150, -360, 280],
  [2750, -560, 308],
  [3350, -245, 202],
  [4060, -510, 250],
  [4850, -180, 271],
  ...bridges,
  [0, 1140, 238],
  [2442, 1140, 238],
  [1186, 1110, 308],
  [3120, 1130, 310],
  [3700, 1100, 205],
  [4390, 1165, 296],
  [5110, 1130, 250],
];
// Use a tapered lower hull matching the island's rocky silhouette.
export function underside(
  [left, top, width, depth]: number[],
  x: number,
  radius = 0,
) {
  const inset = Math.min(x - left, left + width - x);
  if (inset <= -radius + 1e-6) return -Infinity;
  if (depth !== undefined) return top + depth;
  if (width === W) return H;
  if (top === deck) return ceiling;
  return top + width * 0.04 + Math.min(width * 0.5, inset + radius) * 0.4;
}
export function solid(x: number, y: number, platforms = ledges) {
  return platforms.some((l) => y >= l[1] && y <= underside(l, x));
}
export const reach = 33,
  shoulder = 5;
export function aim(x: number, y: number, a: number) {
  const dx = Math.cos(a),
    dy = Math.sin(a);
  return { x: x + reach * dx, y: y + shoulder + reach * dy, dx, dy };
}
export type Pilot = { id: number; name: string; skin: number; ready: boolean };
export const blank = () => ({
  x: 0,
  a: 0,
  up: false,
  down: false,
  fire: false,
  reload: false,
  swap: false,
  toss: false,
});
export type Input = ReturnType<typeof blank>;
const spawn = [
  [160, 601],
  [5200, 601],
  [834, 316],
  [4290, 341],
  [2220, 706],
  [4950, 706],
];
const skyfall = { spawn, ledges, vents, zones: skyZones };
export const terrain = { skyfall, harbor };
function fresh(n: number, map: MapId) {
  const [x, y] = terrain[map].spawn[n];
  return {
    x,
    y,
    vx: 0,
    vy: 0,
    a: x > W / 2 ? Math.PI : 0,
    hp: 100,
    shield: 0,
    orbs: 1,
    f: 100,
    jet: false,
    g: true,
    wait: 0,
    safe: 2,
    inGate: false,
    cd: 0,
    model: "Pulse" as Model,
    magazine: 0,
    reserve: 0,
    reloading: 0,
  };
}
export type Player = Pilot &
  ReturnType<typeof fresh> & { k: number; d: number };
type Shot = {
  from: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  first: boolean;
  model: Model;
  bounced: boolean;
};
export function start(
  roster: Pilot[],
  minutes: number,
  seed = Math.floor(Math.random() * 4294967296),
  map: MapId = "skyfall",
  mode: Activity = "Normal",
) {
  return {
    map,
    wildlife: population(mode, seed),
    ...supplies(seed, terrain[map].zones),
    players: roster.map((p) => ({ ...p, ...fresh(p.id, map), k: 0, d: 0 })),
    shots: [] as Shot[],
    orbs: [] as {
      x: number;
      y: number;
      vx: number;
      vy: number;
      from: number;
      life: number;
    }[],
    effects: [] as {
      id: number;
      x: number;
      y: number;
      kind:
        | "rock"
        | "hit"
        | "burst"
        | "fire"
        | "collect"
        | "reload"
        | "nova"
        | "tick"
        | "zap"
        | "bite"
        | "poof";
      source: number;
      age: number;
    }[],
    serial: 0,
    time: minutes * 60,
    over: false,
    overtime: false,
    feed: "",
  };
}
export type State = ReturnType<typeof start>;
type Point = { x: number; y: number };
const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));
export function nearbyBlaster(s: State, p: Player) {
  return s.drops.find(
    (d) => d.kind === "blaster" && d.wait <= 0 && dist(d, p) <= 63,
  );
}
export const rank = (a: Player, b: Player) => b.k - a.k || a.d - b.d;
export function tick(s: State, inputs: Record<number, Input>, dt: number) {
  if (s.over) return;
  const { spawn, ledges, vents, zones } = terrain[s.map];
  const terrainAt = (x: number, y: number) => solid(x, y, ledges);
  s.effects = s.effects.filter(
    (e) => (e.age += dt) < (e.kind === "nova" ? 0.46 : 0.18),
  );
  function effect(
    kind: State["effects"][number]["kind"],
    x: number,
    y: number,
    source: number,
  ) {
    s.effects.push({ id: ++s.serial, x, y, kind, source, age: 0 });
  }
  function hit(q: Player, amount: number, from: number, x: number, y: number) {
    if (q.safe || q.wait) return;
    const absorb = Math.min(q.shield, amount);
    q.shield -= absorb;
    q.hp = Math.max(0, q.hp - amount + absorb);
    effect(q.hp ? "hit" : "burst", x, y, from);
    if (!q.hp) {
      if (from >= 0) q.d++;
      q.wait = 3;
      q.jet = false;
      const owner = s.players.find((p) => p.id === from);
      if (owner && owner !== q) {
        owner.k++;
        s.feed = owner.name + "  ›  " + q.name;
      } else if (owner === q) {
        s.feed = q.name + " was caught in their own Starburst";
      }
    }
  }
  function damageEnemy(e: Enemy, amount: number, from: number) {
    e.hp = Math.max(0, e.hp - amount);
    effect(e.hp ? "rock" : "poof", e.x, e.y, from);
    if (!e.hp && random(s.wildlife) < 0.25) {
      s.drops.push({
        kind: random(s.wildlife) < 0.5 ? "health" : "fuel",
        x: e.x,
        y: e.y,
        wait: 0,
        expires: 12,
      });
    }
  }
  replenish(s, dt, zones);
  s.time = Math.max(0, s.time - dt);
  for (let p of s.players) {
    if (p.wait) {
      p.wait = Math.max(0, p.wait - dt);
      if (!p.wait)
        Object.assign(
          p,
          fresh(
            spawn
              .map(([x, y], n) => [
                n,
                Math.min(
                  ...s.players
                    .filter((q) => q !== p)
                    .map((q) => dist(q, { x, y })),
                ),
              ])
              .sort((a, b) => b[1] - a[1])[0][0],
            s.map,
          ),
        );
      continue;
    }
    const i = inputs[p.id] || blank();
    p.a = i.a;
    const lifting =
      !i.down &&
      vents.some(
        ([x, y]) => Math.abs(p.x - x) < 44 && p.y <= y - 23 && p.y > y - 236,
      );
    p.jet = !lifting && i.up && p.f > 0;
    const steering = !i.x ? 23 : p.g || p.jet ? 18 : 13;
    p.vx +=
      (clamp(i.x, -1, 1) * movement.horizontal - p.vx) *
      Math.min(1, dt * steering);
    p.f = clamp(p.f + dt * (p.jet ? -20 : i.up ? 0 : p.g ? 25 : 12.5), 0, 100);

    p.vy = clamp(
      p.vy +
        (lifting
          ? -movement.lift
          : p.jet
            ? -movement.thrust
            : i.down
              ? movement.dive
              : movement.gravity) *
          dt,
      -movement.rise,
      movement.fall,
    );
    // Resolve horizontal contact first. S only accelerates descent in open air.
    const half = 14,
      height = 24;
    let x = clamp(p.x + p.vx * dt, 18, W - 18);
    for (const l of ledges) {
      const [left, top, width] = l;
      if (p.y + height <= top || p.y - height >= underside(l, x, half) - 0.001)
        continue;
      // Follow a sloped ceiling when thrust holds the pilot against it.
      // Entering from the side still hits the island's vertical wall.
      const previousBottom = underside(l, p.x, half);
      if (
        (p.jet || lifting) &&
        Number.isFinite(previousBottom) &&
        p.y - height >= previousBottom - 0.001
      ) {
        p.y = underside(l, x, half) + height;
        continue;
      }
      const inset =
        top === deck || l.length === 4
          ? 0
          : Math.max(0, (p.y - height - top - width * 0.04) / 0.4);
      x = p.vx > 0 ? left + inset - half : left + width - inset + half;
      p.vx = 0;
    }
    p.x = x;
    let y = p.y + p.vy * dt;
    p.g = false;
    for (const l of ledges) {
      const bottom = underside(l, x, half);
      if (bottom === -Infinity) continue;
      if (p.y + height <= l[1] && y + height >= l[1]) {
        y = l[1] - height;
        p.vy = 0;
        p.g = true;
      } else if (p.y - height >= bottom - 0.001 && y - height < bottom) {
        y = bottom + height;
        p.vy = 0;
      }
    }
    p.y = y;
    if (s.map === "harbor") {
      const pair = gates.find((ends) =>
        ends.some(
          ([gx, gy]) =>
            Math.abs(p.x - gx) < 24 && Math.abs(p.y + height - gy) < 5,
        ),
      );
      if (pair && p.g && !p.inGate) {
        const [gx, gy] = pair.find(([gx]) => Math.abs(p.x - gx) > 24)!;
        p.x = gx;
        p.y = gy - height;
        p.inGate = true;
        effect("collect", p.x, p.y, p.id);
      } else if (!pair) p.inGate = false;
    }
    p.safe = Math.max(0, p.safe - dt);
    p.cd -= dt;
    const swap = i.swap ? nearbyBlaster(s, p) : undefined;
    if (i.toss && p.orbs > 0) {
      p.orbs--;
      p.safe = 0;
      s.orbs.push({
        x: p.x,
        y: p.y,
        vx: Math.cos(p.a) * 375,
        vy: Math.sin(p.a) * 375 - 145,
        from: p.id,
        life: 2,
      });
    }
    for (const d of s.drops) {
      if (d.wait > 0 || (d !== swap && dist(d, p) > 33)) continue;
      if (d.kind === "blaster") {
        if ((p.magazine || p.reloading) && d !== swap) continue;
        p.reloading = 0;
        p.model = d.model ?? "Pulse";
        p.magazine = capacity;
        p.reserve = Math.min(reserveLimit, p.reserve + capacity);
      } else if (d.kind === "shield") {
        if (p.shield >= 50) continue;
        p.shield = 50;
      } else if (d.kind === "orb") {
        if (p.orbs >= 3) continue;
        p.orbs++;
      } else if (d.kind === "ammo") {
        if (p.reserve >= reserveLimit) continue;
        p.reserve = Math.min(reserveLimit, p.reserve + capacity);
      } else if (d.kind === "health") {
        if (p.hp === 100) continue;
        p.hp = Math.min(100, p.hp + 35);
      } else {
        if (p.f > 85) continue;
        p.f = Math.min(100, p.f + 55);
      }
      effect("collect", d.x, d.y, p.id);
      d.wait = 15;
    }
    if (p.reloading) {
      p.reloading = Math.max(0, p.reloading - dt);
      if (!p.reloading) {
        const count = Math.min(capacity - p.magazine, p.reserve);
        p.magazine += count;
        p.reserve -= count;
        effect("reload", p.x, p.y, p.id);
      }
    }
    if (
      i.reload &&
      p.magazine > 0 &&
      p.magazine < capacity &&
      p.reserve &&
      !p.reloading
    )
      p.reloading = reloadTime;
    if (i.fire && p.cd <= 0 && p.magazine && !p.reloading) {
      p.magazine--;
      if (!p.magazine && p.reserve) p.reloading = reloadTime;
      p.safe = 0;
      const model = models[p.model];
      p.cd = model.delay;
      const ray = aim(p.x, p.y, p.a);
      effect("fire", ray.x, ray.y, p.id);
      s.shots.push({
        from: p.id,
        x: p.x,
        y: p.y + shoulder,
        model: p.model,
        bounced: false,
        vx: ray.dx * model.speed,
        vy: ray.dy * model.speed,
        first: true,
        life: 1.95,
      });
    }
  }
  updateWildlife(s, dt, ledges, terrainAt, (p, e, amount) => {
    effect(e.kind === "Robot" ? "zap" : "bite", e.x, e.y, -1);
    hit(p, amount, -1, p.x, p.y);
    if (p.wait) s.feed = e.kind + "  ›  " + p.name;
  });
  s.orbs = s.orbs.filter((o) => {
    const before = o.life;
    o.life -= dt;
    for (const cue of [0.5, 0.3, 0.15]) {
      if (before > cue + 1e-8 && o.life <= cue + 1e-8)
        effect("tick", o.x, o.y, o.from);
    }
    o.vy += 680 * dt;
    const x = o.x + o.vx * dt,
      y = o.y + o.vy * dt;
    if (x < 5 || x > W - 5 || terrainAt(x, o.y)) o.vx *= -0.55;
    else o.x = x;
    if (terrainAt(o.x, y)) {
      o.vy *= -0.48;
      o.vx *= 0.81;
    } else o.y = y;
    if (o.life > 1e-8) return true;
    effect("nova", o.x, o.y, o.from);
    for (const enemy of s.wildlife.enemies)
      if (enemy.hp && dist(o, enemy) <= 122 && clearPath(o, enemy, terrainAt))
        damageEnemy(enemy, 55, o.from);
    for (const q of s.players) {
      if (dist(o, q) > 122) continue;
      let blocked = false;
      for (let j = 1; j < 32; j++)
        if (
          terrainAt(o.x + ((q.x - o.x) * j) / 32, o.y + ((q.y - o.y) * j) / 32)
        ) {
          blocked = true;
          break;
        }
      if (!blocked) hit(q, 55, o.from, q.x, q.y);
    }
    return false;
  });
  s.shots = s.shots.filter((b) => {
    // Include the first segment between shoulder and tip when checking terrain.
    b.life -= dt;
    if (b.life <= 0) return false;
    const { speed, damage } = models[b.model];
    const duration = dt + (b.first ? reach / speed : 0);
    b.first = false;
    const steps = Math.ceil((duration * speed) / 3);
    let q: Player | undefined;
    for (let j = 0; j < steps; j++) {
      const prevX = b.x,
        prevY = b.y;
      b.x += (b.vx * duration) / steps;
      b.y += (b.vy * duration) / steps;
      if (b.x < 0 || b.x > W || b.y > H) return false;
      if (terrainAt(b.x, b.y)) {
        effect("rock", b.x, b.y, b.from);
        if (b.model === "Echo" && !b.bounced && !terrainAt(prevX, prevY)) {
          b.bounced = true;
          if (terrainAt(b.x, prevY)) b.vx *= -1;
          else b.vy *= -1;
          b.x = prevX;
          b.y = prevY;
          continue;
        }
        return false;
      }
      q = s.players.find(
        (p) => p.id !== b.from && !p.safe && !p.wait && dist(p, b) < 23,
      );
      if (q) break;
      const enemy = s.wildlife.enemies.find(
        (e) => e.hp && dist(e, b) <= creatures[e.kind].radius + 3,
      );
      if (enemy) {
        damageEnemy(enemy, damage, b.from);
        return false;
      }
    }
    if (!q) return true;
    hit(q, damage, b.from, b.x, b.y);
    return false;
  });
  s.wildlife.enemies = s.wildlife.enemies.filter((e) => e.hp > 0);
  if (!s.time) {
    const [first, second] = [...s.players].sort(rank);
    s.over = !second || rank(first, second) !== 0;
    s.overtime = !s.over;
  }
}
