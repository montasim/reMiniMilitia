export const capacity = 6,
  reloadTime = 1.25,
  reserveLimit = 24;
export const models = {
  Pulse: { color: "#4cfaff", delay: 0.16, speed: 850, damage: 25 },
  Echo: { color: "#f3a3ff", delay: 0.22, speed: 760, damage: 25 },
  Comet: { color: "#ff9560", delay: 0.32, speed: 620, damage: 35 },
};
export type Model = keyof typeof models;
export type Item = "blaster" | "ammo" | "health" | "fuel" | "shield" | "orb";
export type Drop = {
  x: number;
  y: number;
  kind: Item;
  wait: number;
  expires?: number;
  model?: Model;
};
// Choose a single pad in each zone. Six opening pads match the six spawns.
export const skyZones = [
  [[246, 625, 12]],
  [[5114, 625, 12]],
  [[933, 340, 28]],
  [[4195, 365, 20]],
  [[2128, 730, 22]],
  [[4862, 730, 12]],
  [
    [1340, 1110, 65],
    [135, 1140, 48],
    [2545, 1140, 48],
  ],
  [
    [1090, 868, 60],
    [1340, 180, 60],
    [1580, 868, 60],
  ],
  [
    [505, 1320, 115],
    [2175, 1320, 115],
    [1340, 1320, 80],
  ],
  [
    [356, 425, 55],
    [2324, 425, 55],
    [1340, 555, 80],
    [671, 265, 32],
    [2009, 265, 32],
  ],
  [
    [552, 730, 30],
    [578, 730, 12],
  ],
  [
    [3170, 1130, 24],
    [4005, 648, 52],
    [4720, 505, 32],
  ],
  [
    [3310, 295, 29],
    [3780, 1100, 32],
    [4650, 180, 37],
  ],
  [
    [3120, 552, 30],
    [3980, 190, 30],
    [4530, 1165, 65],
  ],
  [
    [1190, -430, 10],
    [2370, -360, 22],
    [865, 629, 35],
  ],
  [
    [3550, 868, 30],
    [4790, 1320, 60],
  ],
  [
    [4270, -510, 18],
    [2900, -560, 50],
    [3640, 485, 28],
  ],
];
export function random(s: { seed: number }) {
  return (
    (s.seed = (Math.imul(s.seed, 1664525) + 1013904223) >>> 0) / 4294967296
  );
}
function roll(
  s: { seed: number },
  i: number,
  offset: number,
  zones: number[][][],
): Drop {
  const pads = zones[i],
    [x, y, r] = pads[Math.floor(random(s) * pads.length)];
  const kind: Item =
    i < 7 || i === 10 || i === 11
      ? "blaster"
      : i < 9 || i === 15
        ? "ammo"
        : i === 12 || i === 14
          ? "shield"
          : i === 13 || i === 16
            ? "orb"
            : random(s) < 0.5
              ? "health"
              : "fuel";
  const names: Model[] = ["Pulse", "Echo", "Comet"];
  return {
    x: Math.round(x + (2 * random(s) - 1) * r),
    y: y - 24,
    kind,
    model: kind === "blaster" ? names[(i + offset) % 3] : undefined,
    wait: 0,
  };
}
export function supplies(seed: number, zones = skyZones) {
  const state = { seed },
    offset = Math.floor(random(state) * 3);
  const drops = zones.map((_, i) => roll(state, i, offset, zones));
  return { drops, seed: state.seed };
}
export function replenish(
  s: ReturnType<typeof supplies>,
  dt: number,
  zones = skyZones,
) {
  s.drops.forEach((d, i) => {
    if (d.expires !== undefined) {
      d.expires -= dt;
      return;
    }
    if (d.wait > 0 && (d.wait -= dt) <= 0)
      s.drops[i] = roll(s, i, Math.floor(random(s) * 3), zones);
  });
  s.drops = s.drops.filter(
    (d) => d.expires === undefined || (d.expires > 0 && !d.wait),
  );
}
