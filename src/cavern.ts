import type { Visible } from "./scenery";
import { W, H, bridges, deck, ceiling } from "./game";
import { models, type Drop } from "./loot";
type Pen = CanvasRenderingContext2D;
export function cavern(c: Pen) {
  c.save();
  const polygon = (color: string, ...points: number[]) => {
    c.beginPath();
    for (let i = 0; i < points.length; i += 2)
      c.lineTo(points[i], points[i + 1]);
    c.closePath();
    c.fillStyle = color;
    c.fill();
  };
  const bg = c.createLinearGradient(0, deck, 0, H);
  bg.addColorStop(0, "#14355800");
  bg.addColorStop(0.19, "#16396a");
  bg.addColorStop(0.55, "#185775");
  bg.addColorStop(1, "#081733");
  c.fillStyle = bg;
  c.fillRect(0, deck, W, H - deck);
  for (let i = 0; i < W / 78 + 2; i++) {
    const x = i * 78 - 80,
      y = 1060 + Math.sin(i * 34) * 75;
    polygon("#11274770", x, ceiling, x + 39, y, x + 97, ceiling);
    polygon("#194765", x, ceiling, x + 39, y, x + 49, ceiling);
    polygon("#102944", x, 1320, x + 58, y + 107, x + 127, 1320);
    polygon("#193b56", x + 58, y + 107, x + 72, 1320, x + 127, 1320);
  }
  for (const x of [
    105, 570, 930, 1160, 1520, 1750, 2110, 2575, 2800, 3290, 3580, 3840, 4220,
    4520, 4740, 5260,
  ]) {
    c.fillStyle = "#091d36";
    c.fillRect(x - 21, 963, 42, 360);
    c.fillStyle = "#23405a";
    c.fillRect(x - 15, 963, 8, 360);
    for (let y = 992; y < 1320; y += 88) {
      c.fillStyle = "#0c1b35";
      c.fillRect(x - 26, y, 52, 14);
      c.fillStyle = "#3a5676";
      c.fillRect(x - 26, y, 52, 4);
    }
    const light = c.createRadialGradient(x, 1014, 4, x, 1014, 130);
    light.addColorStop(0, "#9cffff9c");
    light.addColorStop(1, "#00eaff00");
    c.fillStyle = light;
    c.fillRect(x - 130, 970, 260, 190);
    c.shadowColor = "#3cfaff";
    c.shadowBlur = 14;
    c.fillStyle = "#c3ffff";
    c.fillRect(x - 19, 1007, 38, 7);
    c.shadowBlur = 0;
  }
  for (const [x, y, w] of [...bridges, [0, 1320, W]]) {
    c.save();
    c.beginPath();
    c.rect(x, y, w, 102);
    c.clip();
    c.fillStyle = "#10182f";
    c.fillRect(x, y, w, 102);
    for (let j = 0; j < w; j += 73) {
      const h = 36 + 23 * Math.sin(j),
        u = x + j;
      polygon("#374064", u, y + 6, u + 73, y + 6, u + 46, y + h, u + 3, y + 79);
      polygon(
        "#242d50",
        u + 73,
        y + 6,
        u + 46,
        y + h,
        u + 25,
        y + 93,
        u + 72,
        y + 78,
      );
      polygon("#48557a", u + 3, y + 10, u + 52, y + 12, u + 14, y + 31);
    }
    c.fillStyle = "#071627";
    c.fillRect(x, y, w, 16);
    c.fillStyle = "#378088";
    c.fillRect(x, y + 4, w, 7);
    c.fillStyle = "#7df4ce";
    c.fillRect(x, y + 1, w, 4);
    for (let j = 12; j < w; j += 45) {
      c.fillStyle = "#1b3750";
      c.fillRect(x + j, y + 6, 4, 7);
    }
    for (const u of [x, x + w - 21]) {
      c.fillStyle = "#101831";
      c.fillRect(u, y, 21, 102);
      for (let j = 6; j < 91; j += 17)
        polygon(
          "#ffb639",
          u + 3,
          y + j,
          u + 18,
          y + j + 5,
          u + 18,
          y + j + 12,
          u + 3,
          y + j + 7,
        );
    }
    c.restore();
  }
  for (const x of [335, 1340, 2345, 2987, 4010, 5025]) {
    c.fillStyle = "#071933c9";
    c.beginPath();
    c.roundRect(x - 46, deck + 6, 92, 33, 10);
    c.fill();
    c.textAlign = "center";
    c.fillStyle = "#ffda79";
    c.font = "bold 14px sans-serif";
    c.fillText("TUNNEL", x, deck + 28);
    for (const y of [deck + 47, deck + 61])
      polygon(
        "#ffcb53",
        x - 13,
        y,
        x,
        y + 6,
        x + 13,
        y,
        x + 13,
        y + 6,
        x,
        y + 13,
        x - 13,
        y + 6,
      );
  }
  c.restore();
}
const colors = {
  blaster: "#47faff",
  ammo: "#ffcb4a",
  health: "#ff6280",
  fuel: "#8aff85",
  shield: "#4e91ff",
  orb: "#f5a1ff",
};
export const icons = {
  Pulse: 0,
  Echo: 1,
  Comet: 2,
  ammo: 3,
  health: 4,
  fuel: 5,
  shield: 6,
  orb: 7,
  blaster: 0,
};
export function icon(
  c: Pen,
  atlas: HTMLImageElement,
  index: number,
  x: number,
  y: number,
  w: number,
  h = w,
) {
  const sw = atlas.width / 4,
    sh = atlas.height / 2;
  c.drawImage(
    atlas,
    (index % 4) * sw,
    Math.floor(index / 4) * sh,
    sw,
    sh,
    x,
    y,
    w,
    h,
  );
}
export function drawDrops(
  c: Pen,
  drops: Drop[],
  players: { x: number; y: number; wait: number }[],
  now: number,
  atlas: HTMLImageElement,
  visible: Visible,
) {
  for (const d of drops) {
    if (d.wait > 0 || !visible(d.x - 32, d.y - 126, 64, 160)) continue;
    c.save();
    c.translate(d.x, d.y);
    const color = d.model ? models[d.model].color : colors[d.kind];
    c.strokeStyle = color;
    c.shadowColor = color;
    c.shadowBlur = 7;
    c.lineWidth = 2;
    c.beginPath();
    c.ellipse(0, 21, 19, 3, 0, 0, Math.PI * 2);
    c.stroke();
    // Keep the item clear of the pilot and nameplate when standing on the pad.
    let lift = 0;
    for (const pilot of players) {
      if (pilot.wait) continue;
      const distance = Math.hypot(pilot.x - d.x, pilot.y - d.y);
      lift = Math.max(lift, Math.min(1, (81 - distance) / 38));
    }
    c.translate(
      0,
      -6 - 78 * lift * lift * (3 - 2 * lift) + Math.sin(now * 0.003 + d.x) * 3,
    );
    icon(c, atlas, icons[d.model ?? d.kind], -22, -22, 44);
    if (d.model) {
      c.shadowBlur = 0;
      c.fillStyle = color;
      c.strokeStyle = "#051631";
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(-9, -34);
      c.lineTo(0, -30);
      c.lineTo(9, -34);
      c.lineTo(0, -22);
      c.closePath();
      c.fill();
      c.stroke();
    }
    c.restore();
  }
}
