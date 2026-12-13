import { scenery } from "./scenery";
import Phaser from "phaser";
import { W, H, ledges, blank, shoulder, underside } from "./game";
import { drawPilot } from "./pilot";
import { soundtrack } from "./audio";
import type { Room } from "./room";
export function mount(
  parent: HTMLElement,
  room: Room,
  sound: boolean,
  ready: () => void,
) {
  const audio = soundtrack(sound);
  const events = new AbortController(),
    opts = { signal: events.signal };
  const input = room.input;
  let mouse = false,
    px = 0,
    py = 0,
    sx = 0,
    sy = 0;
  const held = new Set<string>();
  const taps = new Map<string, number>();
  const released = new Map<string, number>();
  const aliases: Record<string, string> = {
    ArrowLeft: "KeyA",
    ArrowRight: "KeyD",
    ArrowUp: "KeyW",
    ArrowDown: "KeyS",
  };
  function key(e: KeyboardEvent) {
    const code = e.code || "Key" + e.key.toUpperCase();
    return aliases[code] || code;
  }
  function update() {
    input.x = +held.has("KeyD") - +held.has("KeyA");
    input.up = held.has("KeyW") || held.has("Space");
    input.down = held.has("KeyS");
    if (!mouse && input.x) input.a = input.x < 0 ? Math.PI : 0;
  }
  function clear(code: string) {
    clearTimeout(released.get(code));
    released.delete(code);
    held.delete(code);
    taps.delete(code);
  }
  window.addEventListener(
    "keydown",
    (e) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.altKey ||
        e.metaKey ||
        e.ctrlKey
      )
        return;
      const code = key(e);
      if (!["KeyA", "KeyD", "KeyW", "KeyS", "Space"].includes(code)) return;
      e.preventDefault();
      if (e.repeat) return;
      if (code === "KeyA" && released.has("KeyD")) clear("KeyD");
      if (code === "KeyD" && released.has("KeyA")) clear("KeyA");
      clear(code);
      held.add(code);
      taps.set(code, performance.now());
      update();
    },
    opts,
  );
  window.addEventListener(
    "keyup",
    (e) => {
      const code = key(e);
      if (!held.has(code)) return;
      // Preserve taps shorter than a simulation or network update.
      const remaining = 78 - (performance.now() - (taps.get(code) ?? 0));
      const end = () => {
        clear(code);
        update();
      };
      if (remaining > 0) released.set(code, window.setTimeout(end, remaining));
      else end();
    },
    opts,
  );
  function reset() {
    for (const code of held) clear(code);
    Object.assign(input, blank());
  }
  window.addEventListener("blur", reset, opts);
  document.addEventListener(
    "visibilitychange",
    () => {
      if (document.hidden) reset();
    },
    opts,
  );
  window.addEventListener(
    "focusin",
    (e) => {
      if (e.target instanceof HTMLInputElement) reset();
    },
    opts,
  );
  function aim() {
    if (mouse) input.a = Math.atan2(py - sy, px - sx);
  }
  function pointer(e: PointerEvent) {
    mouse = e.pointerType === "mouse";
    px = e.clientX;
    py = e.clientY;
    aim();
  }
  parent.addEventListener("pointermove", pointer, opts);
  parent.addEventListener(
    "pointerdown",
    (e) => {
      parent.focus({ preventScroll: true });
      pointer(e);
      if (mouse && e.button === 0) input.fire = true;
    },
    opts,
  );
  window.addEventListener(
    "pointerup",
    (e) => {
      if (e.pointerType === "mouse") input.fire = false;
    },
    opts,
  );
  parent.addEventListener("pointercancel", reset, opts);
  class Sky extends Phaser.Scene {
    layer!: Phaser.Textures.CanvasTexture;
    sheet!: HTMLImageElement;
    cx = 0;
    cy = 0;
    last = 0;
    actors = new Map<
      number,
      {
        phase: number;
        g: boolean;
        land: number;
        wait: boolean;
        x: number;
        y: number;
      }
    >();
    dust: {
      x: number;
      y: number;
      vx: number;
      vy: number;
      life: number;
      color: string;
    }[] = [];
    preload() {
      this.load.image("ledge", "/ledge.png");
      this.load.image("body", "/base.png");
    }
    create() {
      this.sheet = this.textures
        .get("body")
        .getSourceImage() as HTMLImageElement;
      for (const [x, y, w] of ledges) {
        const count = w === W ? 5 : 1;
        for (let n = 0; n < count; n++) {
          const width = w / count;
          this.add
            .image(x + width * (n + 0.5), y, "ledge")
            .setOrigin(0.5, 0.21)
            .setFlipX((x + n) % 2 === 1)
            .setDisplaySize(width + 5, width / 3);
        }
      }
      this.layer = this.textures.createCanvas("fx", W, H)!;
      this.add.image(0, 0, "fx").setOrigin(0);
      parent.focus({ preventScroll: true });
      ready();
    }
    scatter(x: number, y: number, color: string, count: number, speed: number) {
      for (let i = 0; i < count; i++)
        this.dust.push({
          x,
          y,
          vx: (Math.random() - 0.5) * speed,
          vy: -Math.random() * speed,
          life: 0.16 + Math.random() * 0.26,
          color,
        });
    }
    update(now: number, delta: number) {
      const s = room.state;
      const me = s?.players.find((p) => p.id === room.id);
      if (!s || !me) return;
      const dt = Math.min(delta, 50) * 0.001;
      const cam = this.cameras.main;
      const zoom = Math.max(
        cam.width / W,
        cam.height / H,
        Math.min(cam.width / 940, cam.height / 535),
      );
      cam.setZoom(zoom);
      const follow = (v: number, target: number, w: number, max: number) => {
        const smooth =
          !v || Math.abs(target - v) > w * 0.7
            ? target
            : v + (target - v) * (1 - Math.exp(-dt * 8));
        return Phaser.Math.Clamp(smooth, w / 2, max - w / 2);
      };
      this.cx = follow(this.cx, me.x, cam.width / zoom, W);
      this.cy = follow(this.cy, me.y, cam.height / zoom, H);
      cam.centerOn(this.cx, this.cy);
      parent.style.backgroundPosition =
        50 +
        60 * (this.cx / W - 0.5) +
        "% " +
        (50 + 60 * (this.cy / H - 0.5)) +
        "%";
      sx = cam.width / 2 + (me.x - this.cx) * zoom;
      sy = cam.height / 2 + (me.y + shoulder - this.cy) * zoom;
      aim();
      const c = this.layer.context;
      c.clearRect(0, 0, W, H);
      scenery(c, now);
      audio?.thrust(me.jet && !me.wait, me.vy);
      const pan = (x: number) => (x - me.x) / 500;
      const level = (x: number, y: number) =>
        Math.max(0, 1 - Math.hypot(x - me.x, y - me.y) / 830);
      for (const e of s.effects) {
        if (e.id <= this.last) continue;
        this.last = e.id;
        audio?.play(e.kind, pan(e.x), level(e.x, e.y));
        if (e.kind !== "fire")
          this.scatter(
            e.x,
            e.y,
            e.kind === "rock" ? "#ffdc83" : "#ff774b",
            e.kind === "burst" ? 32 : 10,
            e.kind === "burst" ? 280 : 125,
          );
      }
      for (const p of s.players) {
        const own = p.id === me.id;
        const a = this.actors.get(p.id) ?? {
          phase: 0,
          g: p.g,
          land: 0,
          wait: false,
          x: p.x,
          y: p.y,
        };
        this.actors.set(p.id, a);
        if (p.wait) {
          a.wait = true;
          continue;
        }
        const blend = !room.id || a.wait ? 1 : 1 - Math.exp(-dt * 35);
        a.x += (p.x - a.x) * blend;
        a.y += (p.y - a.y) * blend;
        if (a.wait) audio?.play("spawn", pan(p.x), level(p.x, p.y));
        a.wait = false;
        if (p.g && !a.g) {
          a.land = 1;
          audio?.play("land", pan(p.x), level(p.x, p.y));
          this.scatter(p.x, p.y + 22, "#ffe4aa", 9, 90);
        }
        a.land = Math.max(0, a.land - dt * 6);
        a.g = p.g;
        if (p.g) {
          const old = a.phase;
          a.phase += Math.abs(p.vx) * dt * 0.064;
          if (Math.floor(old / Math.PI) !== Math.floor(a.phase / Math.PI)) {
            audio?.play("step", pan(p.x), level(p.x, p.y));
            this.scatter(p.x, p.y + 21, "#ffefa0", 3, 48);
          }
        }
        if (p.jet)
          this.scatter(
            p.x - Math.sign(Math.cos(p.a)) * 11,
            p.y + 38,
            "#a4ffff",
            1,
            20,
          );
        for (const l of ledges) {
          if (
            l[1] < p.y + 23 ||
            l[1] > p.y + 116 ||
            underside(l, p.x) === -Infinity
          )
            continue;
          c.fillStyle = "#091d3370";
          c.beginPath();
          c.ellipse(
            p.x,
            l[1],
            Math.max(4, 20 - (l[1] - p.y) * 0.12),
            3,
            0,
            0,
            Math.PI * 2,
          );
          c.fill();
        }
        drawPilot(
          c,
          this.sheet,
          { ...p, x: a.x, y: a.y, a: own ? input.a : p.a },
          now,
          a.phase,
          a.land,
          own,
        );
      }
      for (const b of s.shots) {
        c.save();
        c.translate(b.x, b.y);
        c.rotate(Math.atan2(b.vy, b.vx));
        c.shadowColor = c.fillStyle = b.from === me.id ? "#00defd" : "#ff6716";
        c.shadowBlur = 10;
        c.beginPath();
        c.ellipse(-9, 0, 14, 4, 0, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = "#fff";
        c.fillRect(-18, -1.6, 21, 3.2);
        c.restore();
      }
      this.dust = this.dust.filter((d) => {
        d.life -= dt;
        d.vy += 270 * dt;
        d.x += d.vx * dt;
        d.y += d.vy * dt;
        c.globalAlpha = Math.min(1, Math.max(0, d.life * 4));
        c.fillStyle = d.color;
        c.fillRect(d.x, d.y, 3, 3);
        return d.life > 0;
      });
      c.globalAlpha = 1;
      if (mouse && !me.wait) {
        const x = me.x + (px - sx) / zoom,
          y = me.y + shoulder + (py - sy) / zoom;
        c.beginPath();
        for (let n = 0; n < 4; n++) {
          const start = (n * Math.PI) / 2 + 0.33;
          c.moveTo(x + 9 * Math.cos(start), y + 9 * Math.sin(start));
          c.arc(x, y, 9, start, start + Math.PI / 2 - 0.66);
        }
        c.lineWidth = 4;
        c.strokeStyle = "#031428";
        c.stroke();
        c.lineWidth = 2;
        c.strokeStyle = "white";
        c.stroke();
      }
    }
  }
  const game = new Phaser.Game({
    type: Phaser.CANVAS,
    parent,
    transparent: true,
    scale: {
      mode: Phaser.Scale.RESIZE,
      width: parent.clientWidth,
      height: parent.clientHeight,
    },
    scene: Sky,
    audio: { noAudio: true },
  });
  return () => {
    events.abort();
    reset();
    audio?.stop();
    game.destroy(true);
  };
}
