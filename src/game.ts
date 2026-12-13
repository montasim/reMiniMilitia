export const W = 1720,
  H = 930;
export const ledges = [
  [0, 868, W],
  [0, 625, 285],
  [1435, 625, 285],
  [350, 730, 275],
  [1095, 730, 275],
  [690, 555, 340],
  [205, 425, 300],
  [1215, 425, 300],
  [530, 265, 215],
  [975, 265, 215],
  [0, 215, 130],
  [1590, 215, 130],
];
// Use a tapered lower hull matching the island's rocky silhouette.
export function underside([left, top, width]: number[], x: number, radius = 0) {
  const inset = Math.min(x - left, left + width - x);
  if (inset <= -radius + 1e-6) return -Infinity;
  if (width === W) return H;
  return top + width * 0.04 + Math.min(width * 0.5, inset + radius) * 0.4;
}
export function solid(x: number, y: number) {
  return ledges.some((l) => y >= l[1] && y <= underside(l, x));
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
});
export type Input = ReturnType<typeof blank>;
const spawn = [
  [125, 601],
  [1595, 601],
  [610, 241],
  [1110, 241],
  [460, 706],
  [1260, 706],
];
function fresh(n: number) {
  const [x, y] = spawn[n];
  return {
    x,
    y,
    vx: 0,
    vy: 0,
    a: x > 860 ? Math.PI : 0,
    hp: 100,
    f: 100,
    jet: false,
    g: true,
    wait: 0,
    safe: 2,
    cd: 0,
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
};
export function start(roster: Pilot[], minutes: number) {
  return {
    players: roster.map((p) => ({ ...p, ...fresh(p.id), k: 0, d: 0 })),
    shots: [] as Shot[],
    effects: [] as {
      id: number;
      x: number;
      y: number;
      kind: "rock" | "hit" | "burst" | "fire";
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
export const rank = (a: Player, b: Player) => b.k - a.k || a.d - b.d;
export function tick(s: State, inputs: Record<number, Input>, dt: number) {
  if (s.over) return;
  s.effects = s.effects.filter((e) => (e.age += dt) < 0.18);
  function effect(
    kind: State["effects"][number]["kind"],
    x: number,
    y: number,
    source: number,
  ) {
    s.effects.push({ id: ++s.serial, x, y, kind, source, age: 0 });
  }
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
          ),
        );
      continue;
    }
    const i = inputs[p.id] || blank();
    p.a = i.a;
    p.vx +=
      (clamp(i.x, -1, 1) * 315 - p.vx) * Math.min(1, dt * (p.g ? 21 : 12));
    p.jet = i.up && p.f > 0;
    p.f = clamp(p.f + dt * (p.jet ? -20 : i.up ? 0 : p.g ? 25 : 12.5), 0, 100);
    p.vy = clamp(p.vy + (p.jet ? -1160 : i.down ? 1900 : 930) * dt, -380, 610);
    // Resolve horizontal contact first. S only accelerates descent in open air.
    const half = 14,
      height = 24;
    let x = clamp(p.x + p.vx * dt, 18, W - 18);
    for (const l of ledges) {
      const [left, top, width] = l;
      if (p.y + height <= top || p.y - height >= underside(l, x, half) - 0.001)
        continue;
      const inset = Math.max(0, (p.y - height - top - width * 0.04) / 0.4);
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
    if (y < 27) p.vy = 0;
    p.y = Math.max(27, y);
    p.safe = Math.max(0, p.safe - dt);
    p.cd -= dt;
    if (i.fire && p.cd <= 0) {
      p.safe = 0;
      p.cd = 0.16;
      const ray = aim(p.x, p.y, p.a);
      effect("fire", ray.x, ray.y, p.id);
      s.shots.push({
        from: p.id,
        x: p.x,
        y: p.y + shoulder,
        vx: ray.dx * 850,
        vy: ray.dy * 850,
        first: true,
        life: 1.95,
      });
    }
  }
  s.shots = s.shots.filter((b) => {
    // Include the first segment between shoulder and tip when checking terrain.
    b.life -= dt;
    if (b.life <= 0) return false;
    const duration = dt + (b.first ? reach / 850 : 0);
    b.first = false;
    const steps = Math.ceil((duration * 850) / 3);
    let q: Player | undefined;
    for (let j = 0; j < steps; j++) {
      b.x += (b.vx * duration) / steps;
      b.y += (b.vy * duration) / steps;
      if (b.x < 0 || b.x > W || b.y < 0 || b.y > H) return false;
      if (solid(b.x, b.y)) {
        effect("rock", b.x, b.y, b.from);
        return false;
      }
      q = s.players.find(
        (p) => p.id !== b.from && !p.safe && !p.wait && dist(p, b) < 23,
      );
      if (q) break;
    }
    if (!q) return true;
    q.hp -= 25;
    effect(q.hp ? "hit" : "burst", b.x, b.y, b.from);
    if (q.hp <= 0) {
      q.d++;
      q.wait = 3;
      q.jet = false;
      let p = s.players.find((p) => p.id === b.from);
      if (p) {
        p.k++;
        s.feed = p.name + "  ›  " + q.name;
      }
    }
    return false;
  });
  if (!s.time) {
    const [first, second] = [...s.players].sort(rank);
    s.over = !second || rank(first, second) !== 0;
    s.overtime = !s.over;
  }
}
