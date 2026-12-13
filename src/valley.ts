import type { Visible } from "./scenery";
import { W, waters, vents, type Player } from "./game";
type Pen = CanvasRenderingContext2D;
// Draw distant details at a fraction of the camera's travel.
export function horizon(
  c: Pen,
  now: number,
  cx: number,
  cy: number,
  island: HTMLImageElement,
) {
  c.clearRect(0, 0, c.canvas.width, c.canvas.height);
  c.save();
  // As the pilot climbs, fade from the sunset to the upper atmosphere.
  const high = Math.min(1, Math.max(0, -cy / 1000));
  if (high) {
    const tint = c.createLinearGradient(0, 0, 0, c.canvas.height);
    tint.addColorStop(0, "#050e35");
    tint.addColorStop(0.56, "#1d4384");
    tint.addColorStop(1, "#5489ff30");
    c.globalAlpha = high;
    c.fillStyle = tint;
    c.fillRect(0, 0, c.canvas.width, c.canvas.height);
    c.fillStyle = "#e5fbff";
    for (let n = 0; n < 310; n++) {
      c.globalAlpha = high * (0.58 + 0.39 * Math.sin(n + now * 0.002));
      const px = (n * 193.7 + W - cx * 0.09) % c.canvas.width,
        py = (n * 85.1 - cy * 0.12) % c.canvas.height;
      c.fillRect(px, py, n % 7 ? 1 : 2, n % 7 ? 1 : 2);
    }
    c.globalAlpha = 1;
  }
  c.scale(0.5, 0.5);
  c.translate(c.canvas.width - cx * 0.36, c.canvas.height - cy * 0.48);
  for (let n = 0; n < 18; n++) {
    const x = ((n * 293 + now * 0.009) % 3980) - 850,
      y = 10 + ((n * 47) % 345);
    c.fillStyle = "#fff9e544";
    c.beginPath();
    for (let i = 0; i < 5; i++)
      c.ellipse(x + i * 25, y - (i % 2) * 6, 36, 8 + (i % 3) * 7, 0, 0, 7);
    c.fill();
  }
  for (let i = 0; i < 10; i++) {
    c.save();
    c.translate(
      i * 346 - 486,
      300 + 115 * Math.cos(i * 2.12) + 7 * Math.sin(now * 0.00045 + i),
    );
    const scale = 0.43 + 0.11 * (i % 3);
    c.scale(scale, scale);
    c.globalAlpha = 0.56;
    c.drawImage(island, -106, -15, 212, 71);
    const mist = c.createLinearGradient(0, 10, 0, 134);
    mist.addColorStop(0, "#97efff");
    mist.addColorStop(1, "#89e9ff00");
    c.fillStyle = mist;
    c.fillRect(-43, 13, 13, 121);
    c.fillRect(-27, 15, 4, 99);
    c.fillStyle = "#fff7d8";
    c.fillRect(-3, -115, 6, 115);
    c.translate(0, -112);
    c.rotate(now * 0.00068 + i);
    for (let j = 0; j < 3; j++) {
      c.rotate((Math.PI * 2) / 3);
      c.beginPath();
      c.moveTo(-2, 0);
      c.lineTo(-6, -24);
      c.lineTo(2, -87);
      c.lineTo(4, -14);
      c.fill();
    }
    c.fillStyle = "#725573";
    c.beginPath();
    c.arc(0, 0, 7, 0, 7);
    c.fill();
    c.restore();
  }
  c.restore();
}
export function atmosphere(
  c: Pen,
  now: number,
  spring: HTMLImageElement,
  visible: Visible,
) {
  c.save();
  for (const [x, y] of vents) {
    if (!visible(x - 48, y - 238, 96, 246)) continue;
    const lift = c.createLinearGradient(0, y - 235, 0, y);
    lift.addColorStop(0, "#aaffff00");
    lift.addColorStop(1, "#83fff888");
    c.fillStyle = lift;
    c.fillRect(x - 44, y - 235, 88, 235);
    for (let k = 0; k < 5; k++) {
      const t = (now * 0.00072 + k * 0.2) % 1;
      c.globalAlpha = 1 - t;
      c.strokeStyle = "#f0ffff";
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(x - 14, y - 220 * t);
      c.lineTo(x, y - 220 * t - 9);
      c.lineTo(x + 14, y - 220 * t);
      c.stroke();
    }
    c.globalAlpha = 1;
    c.fillStyle = "#142941";
    c.fillRect(x - 45, y - 6, 90, 10);
    c.fillStyle = "#52ffef";
    for (let i = -4; i <= 4; i++) c.fillRect(x + 9 * i - 3, y - 5, 6, 5);
  }
  for (const [x, end, bottom] of waters) {
    if (end === W || !visible(x - 25, bottom - 86, end - x + 50, 118)) continue;
    const width = end - x + 50;
    c.drawImage(spring, x - 25, bottom - 86, width, 118);
    const impact = x + (x < 1000 ? 55 : x < 2500 ? end - x - 35 : 90);
    for (let j = 0; j < 5; j++) {
      const t = (now * 0.001 + j * 0.2) % 1;
      c.globalAlpha = 0.8 * (1 - t);
      c.strokeStyle = "#e8ffff";
      c.lineWidth = 1.4;
      c.beginPath();
      c.ellipse(impact, bottom - 20, t * 38, t * 5, 0, 0, 7);
      c.stroke();
    }
    c.globalAlpha = 1;
  }
  c.restore();
}
export function ripples(
  c: Pen,
  now: number,
  players: Player[],
  visible: Visible,
  left: number,
  right: number,
) {
  c.save();
  for (const [x, end, bottom, depth] of waters) {
    c.save();
    if (!visible(x, bottom - depth - 25, end - x, depth + 28)) {
      c.restore();
      continue;
    }
    const pond = end < W;
    const y = bottom - depth,
      w = end - x;
    const wave = (u: number) =>
      y +
      Math.sin(u * 0.048 - now * 0.003) * 2 +
      Math.sin(u * 0.093 + now * 0.004);
    const g = c.createLinearGradient(0, y, 0, bottom);
    g.addColorStop(0, "#79fff9bc");
    g.addColorStop(0.26, "#0fcad7b0");
    g.addColorStop(1, "#04578ae6");
    c.globalAlpha = pond ? 0.32 : 1;
    c.fillStyle = g;
    c.strokeStyle = "#ceffff";
    c.lineWidth = 2;
    if (pond) {
      c.beginPath();
      c.ellipse(x + w / 2, y + 12, w * 0.45, 14, 0, 0, 7);
      c.clip();
    }
    c.beginPath();
    const from = Math.max(x, Math.floor(left / 5) * 5 - 5),
      to = Math.min(end, Math.ceil(right / 5) * 5 + 5);
    for (let u = from; u <= to; u += 5) c.lineTo(u, wave(u));
    c.stroke();
    c.lineTo(to, bottom);
    c.lineTo(from, bottom);
    c.fill();
    c.clip();
    if (pond) {
      c.globalAlpha = 0.68;
      for (let i = 0; i < 42; i++) {
        c.fillStyle = i % 3 ? "#fffab0" : "#cbffff";
        c.globalAlpha = 0.45 + 0.37 * Math.sin(i * 2.7 + now * 0.003);
        c.fillRect(
          x + ((i * 43) % w) + 5 * Math.cos(now * 0.001 + i),
          y + ((i * 13) % depth),
          2 + 6 * Math.sin(i + now * 0.004),
          1.1,
        );
      }
      c.globalAlpha = 0.28;
    }
    for (let i = 0; i < w / 16; i++) {
      const u = x + ((i * 97.7 + now * (0.035 + (i % 3) * 0.014)) % w);
      if (u + 40 < from || u > to) continue;
      c.fillStyle = i % 3 ? "#ccfff883" : "#05649277";
      c.fillRect(u, y + 3 + ((i * 7.9) % (depth - 3)), 7 + (i % 5) * 6, 1.8);
    }
    c.restore();
    for (const p of players) {
      if (p.wait || p.x < x || p.x > end || p.y + 24 < y || p.y > bottom)
        continue;
      c.strokeStyle = "#ceffffbc";
      c.lineWidth = 2;
      c.beginPath();
      c.ellipse(p.x, wave(p.x), 17 + 3 * Math.sin(now * 0.008), 3, 0, 0, 7);
      c.stroke();
      if (Math.abs(p.vx) > 70 || p.jet)
        for (let i = 0; i < 9; i++) {
          const t = (now * 0.0035 + i * 0.111) % 1;
          c.fillStyle = "#dfffff";
          c.fillRect(
            p.x - Math.sign(p.vx) * (8 + 35 * t),
            y - ((i % 3) + 1) * 19 * t * (1 - t),
            3,
            3,
          );
        }
    }
  }
  c.restore();
}
