import springUrl from "./art/spring.webp";
import suppliesUrl from "./art/supplies.webp";
import baseUrl from "./art/base.webp";
import ledgeUrl from "./art/ledge.webp";
import { gameAxes } from "./landscape";
import type { Preferences } from "./preferences";
import { atmosphere, ripples, horizon } from "./valley";
import { models } from "./loot";
import { cavern, drawDrops, icon } from "./cavern";
import { deck } from "./game";
import { scenery } from "./scenery";
import Phaser from "phaser";
import { W, H, terrain, blank, shoulder, underside } from "./game";
import { dock, portLights } from "./harbor";
import type { MapId } from "./maps";
import { drawPilot } from "./pilot";
import { drawEnemy } from "./creatureArt";
import { soundtrack } from "./audio";
import type { Room } from "./room";
function arenaArt(prefs: Preferences, map: MapId) {
  return {
    ...(map === "skyfall" ? { ledge: ledgeUrl } : {}),
    body: baseUrl,
    items: suppliesUrl,
    ...(map === "skyfall" && prefs.background && !prefs.reduced
      ? { spring: springUrl }
      : {}),
  };
}
export function warmArena(prefs: Preferences, map: MapId) {
  for (const url of Object.values(arenaArt(prefs, map))) {
    const image = new Image();
    image.fetchPriority = "low";
    image.src = url;
  }
}
export function mount(
  parent: HTMLElement,
  room: Room,
  prefs: Preferences,
  ready: () => void,
  progress: (value: number) => void,
) {
  const audio = soundtrack(prefs);
  // Keep camera and pointer coordinates in backing pixels. Limit the extra
  // work on tablets without reducing the base resolution on desktop.
  function renderScale() {
    const limit =
      prefs.quality === "Low"
        ? 1
        : prefs.quality === "Medium"
          ? 1.5
          : prefs.quality === "Ultra"
            ? 3
            : 2;
    const budget = prefs.quality === "Ultra" ? 3600000 : 2500000;
    const area = Math.max(1, parent.clientWidth * parent.clientHeight);
    const density = Math.min(
      window.devicePixelRatio || 1,
      limit,
      Math.sqrt(budget / area),
    );
    return (Math.max(1, density) * prefs.resolution) / 100;
  }
  let ratio = renderScale();
  const sceneryOn = prefs.background && !prefs.reduced;
  const port = room.map === "harbor";
  const { ledges } = terrain[room.map];
  let shakeUntil = 0,
    frames = 0,
    stamp = performance.now();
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
    [prefs.keys.left]: "KeyA",
    [prefs.keys.right]: "KeyD",
    [prefs.keys.up]: "KeyW",
    [prefs.keys.down]: "KeyS",
    Space: "Space",
    ArrowLeft: "KeyA",
    ArrowRight: "KeyD",
    ArrowUp: "KeyW",
    ArrowDown: "KeyS",
  };
  function key(e: KeyboardEvent) {
    const code = e.code || "Key" + e.key.toUpperCase();
    return aliases[code] || "";
  }
  function update() {
    // The most recently pressed direction wins during overlapping key presses.
    input.x = 0;
    for (const code of held) {
      if (code === "KeyD") input.x = 1;
      if (code === "KeyA") input.x = -1;
    }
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
        document.querySelector("dialog[open]") ||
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
  window.addEventListener("settingsopen", reset, opts);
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
    const relative = mouse && prefs.mouse !== 100 && e.type === "pointermove";
    if (relative) {
      const [dx, dy] = gameAxes(e.movementX, e.movementY);
      px = Phaser.Math.Clamp(
        px + (dx * ratio * prefs.mouse) / 100,
        0,
        parent.clientWidth * ratio,
      );
      py = Phaser.Math.Clamp(
        py + (dy * ratio * prefs.mouse) / 100,
        0,
        parent.clientHeight * ratio,
      );
    } else if (!mouse || prefs.mouse === 100) {
      const rect = parent.getBoundingClientRect();
      const [dx, dy] = gameAxes(
        e.clientX - rect.left - rect.width / 2,
        e.clientY - rect.top - rect.height / 2,
      );
      px = (parent.clientWidth / 2 + dx) * ratio;
      py = (parent.clientHeight / 2 + dy) * ratio;
    }
    mouse = e.pointerType === "mouse";
    aim();
  }
  parent.addEventListener("pointermove", pointer, opts);
  parent.addEventListener(
    "pointerenter",
    (e) => {
      mouse = false;
      pointer(e);
    },
    opts,
  );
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
    private drawFrame?: () => void;
    sky?: Phaser.GameObjects.Image;
    vista?: Phaser.Textures.CanvasTexture;
    sheet!: HTMLImageElement;
    atlas!: HTMLImageElement;
    spring?: HTMLImageElement;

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
      this.load.on("progress", progress);
      for (const [key, url] of Object.entries(arenaArt(prefs, room.map)))
        this.load.image(key, url);
    }
    create() {
      this.atlas = this.textures
        .get("items")
        .getSourceImage() as HTMLImageElement;
      this.sheet = this.textures
        .get("body")
        .getSourceImage() as HTMLImageElement;
      if (port) {
        ledges.forEach(([x, y, w, h], index) => {
          const key = "pier-" + index;
          const panel = this.textures.createCanvas(key, w, h)!;
          dock(panel.context, w, h, index % 4);
          this.add.image(x, y, key).setOrigin(0);
        });
      } else {
        if (sceneryOn) {
          this.spring = this.textures
            .get("spring")
            .getSourceImage() as HTMLImageElement;
          this.vista = this.textures.createCanvas("vista", 1024, 710)!;
          this.sky = this.add.image(0, 0, "vista").setScale(2);
        }
        // The cave starts at the deck. Avoid allocating a transparent sky above it.
        const stone = this.textures.createCanvas("cavern", W, H - deck)!;
        stone.context.translate(0, -deck);
        cavern(stone.context);
        this.add.image(0, deck, "cavern").setOrigin(0);
        for (const [x, y, w] of ledges) {
          if (y === deck || w === W) continue;
          this.add
            .image(x + w / 2, y, "ledge")
            .setOrigin(0.5, 0.21)
            .setFlipX(x % 2 === 1)
            .setDisplaySize(w + 5, w / 3);
        }
      }
      // Paint once at the output resolution, over the terrain, without a second scaled canvas.
      this.cameras.main.on(Phaser.Cameras.Scene2D.Events.POST_RENDER, () =>
        this.drawFrame?.(),
      );
      parent.focus({ preventScroll: true });
      ready();
    }
    scatter(x: number, y: number, color: string, count: number, speed: number) {
      if (!prefs.particles || prefs.reduced) return;
      if (prefs.quality === "Ultra") count = Math.ceil(count * 1.5);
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
      if (prefs.fps) {
        frames++;
        const end = performance.now();
        if (end >= stamp + 500) {
          room.fps = Math.round((frames * 1000) / (end - stamp));
          frames = 0;
          stamp = end;
        }
      }
      const sceneTime = sceneryOn ? now : 0;
      const s = room.state;
      this.drawFrame = undefined;
      if (!s) return;
      const players = room.displayPlayers(performance.now());
      const me = players.find((p) => p.id === room.id);
      if (!s || !me) return;
      const dt = Math.min(delta, 50) * 0.001;
      const cam = this.cameras.main;
      const zoom = Math.max(
        cam.width / W,
        cam.height / H,
        Math.min(cam.width / 820, cam.height / 464),
      );
      cam.setZoom(zoom);
      const follow = (
        v: number,
        target: number,
        w: number,
        max: number,
        min = w / 2,
      ) => {
        const smooth =
          !this.actors.size || Math.abs(target - v) > w * 0.7
            ? target
            : v + (target - v) * (1 - Math.exp(-dt * 8));
        return Phaser.Math.Clamp(smooth, min, max - w / 2);
      };
      this.cx = follow(this.cx, me.x, cam.width / zoom, W);
      this.cy = follow(this.cy, me.y, cam.height / zoom, H, -Infinity);
      const amplitude = Math.max(0, shakeUntil - now) / 35;
      const viewX = this.cx + amplitude * Math.sin(now * 0.12),
        viewY = this.cy + amplitude * Math.cos(now * 0.16);
      cam.centerOn(viewX, viewY);
      if (port && sceneryOn)
        parent.style.backgroundPosition =
          (this.cx / W) * 100 + "% " + Math.max(0, (this.cy / H) * 100) + "%";
      // The opaque cave roof hides the entire sky below this line.
      this.sky?.setVisible(this.cy - cam.height / (2 * zoom) < deck + 102);
      if (this.sky?.visible && this.vista) {
        this.sky
          .setPosition(this.cx, this.cy)
          .setScale(Math.max(2, cam.width / zoom / 1024));
        horizon(
          this.vista.context,
          now,
          this.cx,
          this.cy,
          this.textures.get("ledge").getSourceImage() as HTMLImageElement,
        );
        parent.style.backgroundPosition =
          50 +
          60 * (this.cx / W - 0.5) +
          "% " +
          (50 + 60 * (Math.max(0, this.cy) / H - 0.5)) +
          "%";
      }
      sx = cam.width / 2 + (me.x - viewX) * zoom;
      sy = cam.height / 2 + (me.y + shoulder - viewY) * zoom;
      aim();
      this.drawFrame = () => {
        const c = this.game.canvas.getContext("2d")!;
        c.save();
        c.setTransform(
          zoom,
          0,
          0,
          zoom,
          cam.width / 2 - viewX * zoom,
          cam.height / 2 - viewY * zoom,
        );
        c.imageSmoothingEnabled = true;
        const visible = (x: number, y: number, w: number, h: number) =>
          x < this.cx + cam.width / (2 * zoom) &&
          x + w > this.cx - cam.width / (2 * zoom) &&
          y < this.cy + cam.height / (2 * zoom) &&
          y + h > this.cy - cam.height / (2 * zoom);
        if (port)
          portLights(
            c,
            sceneTime,
            visible,
            this.cx,
            this.cy,
            cam.width / zoom,
            cam.height / zoom,
          );
        if (this.sky?.visible) scenery(c, now, visible);
        if (this.spring) atmosphere(c, now, this.spring, visible);
        drawDrops(c, s.drops, players, now, this.atlas, visible);
        for (const enemy of room.displayEnemies(performance.now())) {
          if (visible(enemy.x - 34, enemy.y - 42, 68, 70))
            drawEnemy(c, enemy, now, prefs.reduced);
        }
        audio?.thrust(me.jet && !me.wait, me.vy);
        const pan = (x: number) => (x - me.x) / 500;
        const level = (x: number, y: number) =>
          Math.max(0, 1 - Math.hypot(x - me.x, y - me.y) / 830);
        for (const e of s.effects) {
          if (e.id <= this.last) continue;
          this.last = e.id;
          if (
            prefs.shake &&
            !prefs.reduced &&
            e.kind === "nova" &&
            level(e.x, e.y) > 0.5
          )
            shakeUntil = now + 140;
          audio?.play(
            e.kind === "nova" ? "burst" : e.kind,
            pan(e.x),
            level(e.x, e.y),
          );
          if (e.kind === "tick" || e.kind === "bite" || e.kind === "zap")
            continue;
          if (e.kind !== "fire")
            this.scatter(
              e.x,
              e.y,
              e.kind === "collect" || e.kind === "reload" || e.kind === "poof"
                ? "#68ffef"
                : e.kind === "rock"
                  ? "#ffdc83"
                  : "#ff774b",
              e.kind === "burst" ? 32 : 10,
              e.kind === "burst" ? 280 : 125,
            );
        }
        for (const p of players) {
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
          a.x = p.x;
          a.y = p.y;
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
          if (!visible(p.x - 90, p.y - 90, 180, 180)) continue;
          if (p.jet)
            this.scatter(
              p.x - Math.sign(Math.cos(p.a)) * 11,
              p.y + 38,
              "#a4ffff",
              1,
              20,
            );
          if (prefs.shadows)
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
          c.imageSmoothingQuality = "high";
          drawPilot(
            c,
            this.sheet,
            this.atlas,
            { ...p, x: a.x, y: a.y, a: own ? input.a : p.a },
            now,
            a.phase,
            a.land,
            own,
          );
          c.imageSmoothingQuality = "low";
        }
        if (!port)
          ripples(
            c,
            sceneTime,
            players,
            visible,
            this.cx - cam.width / (2 * zoom),
            this.cx + cam.width / (2 * zoom),
          );
        for (const o of s.orbs) {
          c.save();
          c.translate(o.x, o.y);
          if (o.life <= 1) {
            const pulse = prefs.reduced
              ? 1
              : 0.5 +
                0.5 * Math.cos(o.life * Math.PI * (o.life <= 0.5 ? 12 : 4));
            c.shadowColor = "#ff213a";
            c.shadowBlur = 9 + 8 * pulse;
            c.strokeStyle = "#ff4646";
            c.lineWidth = 2 + 2 * pulse;
            c.beginPath();
            c.arc(0, 0, 16 + 2 * pulse, 0, Math.PI * 2);
            c.stroke();
            c.strokeStyle = "#fff4bc";
            c.lineWidth = 2;
            c.beginPath();
            c.arc(
              0,
              0,
              16 + 2 * pulse,
              -Math.PI / 2,
              Math.PI * (2 * o.life - 0.5),
            );
            c.stroke();
          }
          if (!prefs.reduced) c.rotate(now * 0.008);
          c.shadowColor = "#fc4bff";
          c.shadowBlur = 14;
          icon(c, this.atlas, 7, -13, -13, 26);
          c.restore();
        }
        for (const e of s.effects) {
          if (e.kind !== "nova") continue;
          const t = e.age / 0.46,
            r = 122 * (1 - (1 - t) ** 3);
          c.save();
          c.translate(e.x, e.y);
          c.globalAlpha = 1 - t;
          const glow = c.createRadialGradient(0, 0, 0, 0, 0, r + 1);
          glow.addColorStop(0, "#fffbd3");
          glow.addColorStop(0.35, "#ffcd27cc");
          glow.addColorStop(1, "#f218ff22");
          c.fillStyle = glow;
          c.strokeStyle = "#ffb2fc";
          c.lineWidth = 5 * (1 - t);
          c.shadowColor = "#ff43ff";
          c.shadowBlur = 11;
          c.beginPath();
          c.arc(0, 0, r, 0, Math.PI * 2);
          c.fill();
          c.stroke();
          c.rotate(t * 0.6);
          for (let j = 0; j < 16; j++) {
            c.rotate(Math.PI / 8);
            c.fillStyle = j % 2 ? "#fff6bd" : "#fd76ff";
            c.fillRect(r * 0.48, 0, r * 0.6, 3);
          }
          c.restore();
        }
        for (const b of s.shots) {
          c.save();
          c.translate(b.x, b.y);
          c.rotate(Math.atan2(b.vy, b.vx));
          c.shadowColor = c.fillStyle = models[b.model].color;
          c.shadowBlur = 10;
          c.beginPath();
          if (b.model === "Comet") c.arc(-4, 0, 9, 0, Math.PI * 2);
          else if (b.model === "Echo") {
            c.moveTo(4, 0);
            c.lineTo(-8, 6);
            c.lineTo(-18, 0);
            c.lineTo(-8, -6);
            c.closePath();
          } else c.ellipse(-9, 0, 14, 4, 0, 0, Math.PI * 2);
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
        c.restore();
      };
    }
  }
  const game = new Phaser.Game({
    type: Phaser.CANVAS,
    loader: { imageLoadType: "HTMLImageElement" },
    parent,
    transparent: true,
    fps: { limit: prefs.limit },
    scale: {
      mode: Phaser.Scale.NONE,
      width: Math.round(parent.clientWidth * ratio),
      height: Math.round(parent.clientHeight * ratio),
    },
    scene: Sky,
    audio: { noAudio: true },
  });
  const resize = new ResizeObserver(() => {
    const next = renderScale();
    px *= next / ratio;
    py *= next / ratio;
    ratio = next;
    if (game.isBooted)
      game.scale.resize(
        Math.round(parent.clientWidth * ratio),
        Math.round(parent.clientHeight * ratio),
      );
  });
  resize.observe(parent);
  return () => {
    resize.disconnect();
    events.abort();
    reset();
    audio?.stop();
    game.destroy(true);
  };
}
