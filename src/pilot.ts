import { icon, icons } from "./cavern";
import { models, reloadTime } from "./loot";
import { reach, shoulder, type Player } from "./game";
type Pen = CanvasRenderingContext2D;
const sleeves = [
  "#0bbebc",
  "#ff912a",
  "#a755d3",
  "#3c8de2",
  "#ff8038",
  "#ab50ea",
  "#f63b29",
  "#9ed72b",
];
export function drawPilot(
  c: Pen,
  sheet: HTMLImageElement,
  atlas: HTMLImageElement,
  p: Player,
  now: number,
  stride: number,
  landing: number,
  local: boolean,
) {
  const dir = Math.cos(p.a) < 0 ? -1 : 1;
  const running = p.g ? Math.min(1, Math.abs(p.vx) / 260) : 0;
  const walk = Math.sin(stride) * running;
  const bounce =
    Math.abs(walk) * 2 + Math.sin(now * 0.004) * 0.65 * (1 - running);
  // Belt and foot positions use the original artwork's coordinate system.
  const cell = sheet.naturalWidth / 4;
  const sourceScale = cell / 443.5;
  const ox = (p.skin % 4) * cell,
    oy = Math.floor(p.skin / 4) * cell;
  const size = 60,
    scale = size / 443.5;
  const feet = p.skin < 4 ? 414 : 407;
  const split = p.skin < 4 ? 329 : 316;
  const hip = 24 - (feet - split) * scale;
  c.save();
  c.translate(p.x, p.y);
  if (p.shield) {
    c.save();
    c.strokeStyle = "#80caff";
    c.lineWidth = 2;
    c.shadowBlur = 10;
    c.shadowColor = "#167fff";
    c.fillStyle = "#2677ff2b";
    c.beginPath();
    c.arc(0, 0, 37 + Math.sin(now * 0.005), 0, 7);
    c.fill();
    c.stroke();
    c.restore();
  }
  if (p.safe) {
    c.strokeStyle = "#c3ffff";
    c.lineWidth = 1.4;
    c.fillStyle = "#73fcff30";
    c.beginPath();
    c.arc(0, 0, 34 + Math.sin(now / 90), 0, Math.PI * 2);
    c.fill();
    c.stroke();
  }
  c.save();
  c.scale(dir, 1);
  if (p.jet) {
    const flicker = 6 * Math.sin(now * 0.07);
    c.save();
    c.translate(-11, 10);
    c.rotate(p.vx * dir * 0.00075);
    c.shadowColor = "#19fcff";
    c.shadowBlur = 10;
    for (const [color, w, h] of [
      ["#12cbff", 5, 39],
      ["#87ffff", 3.8, 30],
      ["white", 2, 20],
    ] as const) {
      c.fillStyle = color;
      c.beginPath();
      c.moveTo(-w, 0);
      c.lineTo(0, h + flicker);
      c.lineTo(w, 0);
      c.fill();
    }
    c.restore();
  }
  // Split each leg at the belt. Swing about the hip and tuck both feet in flight.
  for (const side of [-1, 1]) {
    const pivot = side * 6;
    c.save();
    c.translate(pivot, hip);
    c.rotate(p.g ? walk * side * 0.72 : dir * p.vx * 0.0014 + side * 0.33);
    const start = side < 0 ? 0 : 222;
    c.drawImage(
      sheet,
      ox + start * sourceScale,
      oy + (split - 4) * sourceScale,
      cell / 2,
      (feet - split + 6) * sourceScale,
      start * scale - 30 - pivot,
      -0.6,
      222 * scale,
      (feet - split + 6) * scale,
    );
    c.restore();
  }
  c.save();
  c.translate(0, hip + landing * 1.5);
  c.rotate(dir * p.vx * 0.00028);
  c.scale(1, 1 + (bounce - landing * 3) / 40);
  c.drawImage(
    sheet,
    ox,
    oy,
    cell,
    (split + 7) * sourceScale,
    -30,
    -split * scale,
    size,
    (split + 7) * scale,
  );
  c.restore();
  c.restore();
  // Draw the forearm along the simulation ray. Recoil translates along this axis only.
  c.save();
  c.translate(0, shoulder);
  c.rotate(
    p.magazine || p.reloading
      ? p.a + dir * 0.7 * Math.sin((Math.PI * p.reloading) / reloadTime)
      : Math.PI / 2,
  );
  c.scale(1, dir);
  c.translate(-Math.max(0, p.cd - models[p.model].delay + 0.07) * 38, 0);
  function plate(
    x: number,
    y: number,
    w: number,
    h: number,
    color: string,
    border = 1.7,
    r = 2,
  ) {
    c.fillStyle = color;
    c.strokeStyle = "#0b1529";
    c.lineWidth = border;
    c.beginPath();
    c.roundRect(x, y, w, h, r);
    c.fill();
    if (border) c.stroke();
  }
  const glow = models[p.model].color;
  plate(-4, -3, 14, 10, sleeves[p.skin], 1.6, 5);
  plate(4, 0, 13, 8, "#30455b", 1.5, 4);
  if (p.magazine || p.reloading) {
    icon(c, atlas, icons[p.model], 9, -10, 26, 23);
    plate(10, 1, 8, 8, "#37485e", 1.6, 3);
    plate(11, 2, 5, 2, "#97aab5", 0);
    if (p.cd > models[p.model].delay - 0.052) {
      c.fillStyle = "#fffad3";
      c.shadowColor = glow;
      c.shadowBlur = 9;
      c.beginPath();
      c.moveTo(reach, -4);
      c.lineTo(reach + 13, 0);
      c.lineTo(reach, 4);
      c.fill();
    }
  }
  c.restore();
  const y = -39;
  c.font = '900 italic 16px "Barlow Condensed", sans-serif';
  c.textAlign = "center";
  c.lineWidth = 4;
  c.lineJoin = "round";
  c.strokeStyle = "#061625";
  c.fillStyle = local ? "#ffdc15" : "#fff";
  const label = local ? "YOU" : p.name;
  c.strokeText(label, 0, y, 102);
  c.fillText(label, 0, y, 102);
  c.fillStyle = "#07142c";
  c.fillRect(-21, y + 3, 42, 5);
  c.fillStyle = local ? "#32ffa5" : "#ff645c";
  c.fillRect(-20, y + 4, 0.4 * p.hp, 3);
  c.restore();
}
