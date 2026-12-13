import { encode, decode } from "@msgpack/msgpack";
import type { Input, State } from "./game.ts";

// The reliable ordered room channel carries either a keyframe or changes since
// the last frame sent to this particular guest. Bump the version for schema changes.
export const protocol = 1;
const columns = [
  "map seed serial time over overtime feed",
  "mode seed next serial",
  "id name skin ready x y vx vy a hp shield orbs f jet g wait safe inGate cd model magazine reserve reloading k d",
  "id kind x y dir hp age ledge attack cooldown flying moving hover",
  "x y kind wait expires model",
  "from x y vx vy life first model bounced",
  "x y vx vy from life",
  "id x y kind source age",
].map((s) => s.split(" "));
type Value = string | number | boolean | null;
type Rows = Record<string, unknown>[];
type Snapshot = Value[][][];

function snapshot(s: State): Snapshot {
  const groups: Rows[] = [
    [s],
    [s.wildlife],
    s.players,
    s.wildlife.enemies,
    s.drops,
    s.shots,
    s.orbs,
    s.effects,
  ];
  return groups.map((rows, g) =>
    rows.map((row) =>
      columns[g].map((key) => {
        const v = row[key] as Value | undefined;
        return typeof v === "number" ? Math.round(v * 100) : (v ?? null);
      }),
    ),
  );
}

export class Frames {
  private last?: Snapshot;
  private count = 0;
  pack(state: State) {
    const current = snapshot(state);
    const full = this.count++ % 60 === 0 || state.over;
    const changes = current.map((group, g) => {
      const prior = full ? undefined : this.last?.[g];
      const patch: Value[] = [group.length];
      group.forEach((row, i) => {
        const old = prior?.[i];
        let mask = 0;
        const start = patch.length;
        row.forEach((value, k) => {
          if (value === old?.[k]) return;
          if (!mask) patch.push(i, 0);
          mask |= 1 << k;
          patch.push(
            typeof value === "number" ? value - Number(old?.[k] ?? 0) : value,
          );
        });
        if (mask) patch[start + 1] = mask;
      });
      return patch.length === 1 && prior?.length === group.length
        ? null
        : patch;
    });
    this.last = current;
    return encode([full, ...changes]).slice().buffer;
  }
}
export function unpack(data: ArrayBuffer, previous?: State): State {
  if (data.byteLength > 65536) throw Error("Oversized frame");
  const [full, ...patches] = decode(data, {
    maxArrayLength: 8192,
    maxMapLength: 0,
    maxStrLength: 2048,
  }) as [boolean, ...(Value[] | null)[]];
  if (patches.length !== columns.length || (!full && !previous))
    throw Error("Invalid frame");
  const s = full ? undefined : previous;
  const groups: Rows[] = s
    ? [
        [s],
        [s.wildlife],
        s.players,
        s.wildlife.enemies,
        s.drops,
        s.shots,
        s.orbs,
        s.effects,
      ]
    : [];
  const [header, wildlife, players, enemies, drops, shots, orbs, effects] =
    patches.map((patch, g) => {
      const rows = groups[g]?.slice() ?? [];
      if (!patch) return rows;
      const length = Number(patch[0]);
      if (length > 512) throw Error("Invalid row count");
      rows.length = length;
      for (let i = 1; i < patch.length;) {
        const index = Number(patch[i++]),
          mask = Number(patch[i++]);
        if (!Number.isInteger(index) || index < 0 || index >= length)
          throw Error("Invalid index");
        const row = { ...rows[index] };
        columns[g].forEach((key, k) => {
          if (!(mask & (1 << k))) return;
          const value = patch[i++];
          if (value === null) delete row[key];
          else
            row[key] =
              typeof value === "number"
                ? (Math.round(Number(row[key] ?? 0) * 100) + value) / 100
                : value;
        });
        rows[index] = row;
      }
      return rows;
    });
  return {
    ...header[0],
    wildlife: { ...wildlife[0], enemies },
    players,
    drops,
    shots,
    orbs,
    effects,
  } as State;
}

export function packInput(i: Input) {
  const buffer = new ArrayBuffer(4),
    v = new DataView(buffer);
  v.setInt8(0, Math.round(i.x * 100));
  v.setInt16(1, Math.round(i.a * 100));
  v.setUint8(
    3,
    +i.up |
      (+i.down << 1) |
      (+i.fire << 2) |
      (+i.reload << 3) |
      (+i.swap << 4) |
      (+i.toss << 5),
  );
  return buffer;
}
export function unpackInput(buffer: ArrayBuffer): Input {
  if (buffer.byteLength !== 4) throw Error("Invalid input");
  const v = new DataView(buffer),
    f = v.getUint8(3);
  return {
    x: v.getInt8(0) / 100,
    a: v.getInt16(1) / 100,
    up: !!(f & 1),
    down: !!(f & 2),
    fire: !!(f & 4),
    reload: !!(f & 8),
    swap: !!(f & 16),
    toss: !!(f & 32),
  };
}
export class Inputs {
  private last?: number;
  private timestamp = -Infinity;
  next(input: Input, now: number) {
    const packet = packInput(input),
      value = new DataView(packet).getUint32(0);
    if (
      value === this.last &&
      now - this.timestamp < 180 &&
      !(input.reload || input.toss || input.swap)
    )
      return;
    this.last = value;
    this.timestamp = now;
    return packet;
  }
}
