import { gates, harbor, W } from "./maps";
import type { Visible } from "./scenery";
type Pen = CanvasRenderingContext2D;
const cargo = [
  ["#9b2945", "#ff7447", "#461c3a"],
  ["#205294", "#54d8ff", "#142752"],
  ["#4b3579", "#c993ff", "#262044"],
  ["#11616b", "#56ffe6", "#0b2b44"],
];

// Paint an industrial span once per texture, using its actual collision dimensions.
export function dock(c: Pen, w: number, h: number, variant: number) {
  const girder = h < 60;
  const rows = Math.max(1, Math.round(h / 96)),
    cols = Math.max(1, Math.round(w / 185));
  c.fillStyle = "#050e27";
  c.fillRect(0, 0, w, h);
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < cols; i++) {
      const x = Math.round((i * w) / cols) + 3,
        y = Math.round((j * h) / rows) + 4;
      const cw = Math.round(w / cols) - 6,
        ch = Math.round(h / rows) - 8;
      const [paint, light, dark] = cargo[(variant + i + j * 3) % cargo.length];
      const body = c.createLinearGradient(0, y, 0, y + ch);
      body.addColorStop(0, girder ? "#476188" : paint);
      body.addColorStop(1, girder ? "#101936" : dark);
      c.fillStyle = body;
      c.fillRect(x, y, cw, ch);
      c.fillStyle = "#020e2c99";
      c.fillRect(x + 4, y + 4, cw - 8, 4);
      c.fillStyle = light;
      c.fillRect(x, y, cw, 2);
      if (girder) {
        for (let k = 5; k < cw - 35; k += 37) {
          c.strokeStyle = "#081530";
          c.lineWidth = 6;
          c.beginPath();
          c.moveTo(x + k, y + 5);
          c.lineTo(x + k + 16, y + ch - 4);
          c.lineTo(x + k + 32, y + 5);
          c.stroke();
        }
      } else {
        for (let k = 11; k < cw - 13; k += 14) {
          c.fillStyle = "#02102a77";
          c.fillRect(x + k, y + 10, 7, ch - 17);
          c.fillStyle = "#ffffff36";
          c.fillRect(x + k + 6, y + 10, 2, ch - 17);
        }
        for (const u of [x + 3, x + cw - 7]) {
          c.fillStyle = dark;
          c.fillRect(u, y + 5, 5, ch - 6);
          c.fillStyle = light;
          c.fillRect(u, y + 5, 1, ch - 6);
        }
        c.fillStyle = "#07152bd9";
        c.fillRect(x + 13, y + 15, 53, 21);
        c.font = 'italic 900 15px "Barlow Condensed",sans-serif';
        c.fillStyle = "#e3f0ff";
        c.fillText("NH · 0" + (variant + 1), x + 18, y + 31);
        c.fillStyle = "#ffe395";
        c.fillRect(x + cw - 33, y + ch - 19, 20, 10);
        c.fillStyle = dark;
        c.fillRect(x + cw - 30, y + ch - 16, 14, 2);
      }
    }
  c.fillStyle = "#08132a";
  c.fillRect(0, 0, w, 9);
  c.fillStyle = "#73deff";
  c.fillRect(0, 0, w, 3);
  c.fillStyle = "#e5ffff";
  c.fillRect(0, 0, w, 1);
  for (let x = 7; x < w - 13; x += 96) {
    c.fillStyle = "#13ddff";
    c.fillRect(x, 4, Math.min(w - 6 - x, 25), 3);
  }
  for (const x of [0, w - 46]) {
    c.fillStyle = "#06102a";
    c.fillRect(x, 0, 46, 12);
    for (let i = 0; i < 4; i++) {
      const k = x + 2 + i * 10;
      c.fillStyle = "#ffc23b";
      c.beginPath();
      c.moveTo(k, 10);
      c.lineTo(k + 5, 1);
      c.lineTo(k + 11, 1);
      c.lineTo(k + 6, 10);
      c.fill();
    }
  }
}

export function portLights(
  c: Pen,
  now: number,
  visible: Visible,
  cx: number,
  cy: number,
  width: number,
  height: number,
) {
  c.save();
  // Suspension lines and signal lamps sit behind the solid loading decks.
  for (const [x, y, w, h] of harbor.ledges) {
    if (w === W || h > 100 || !visible(x, y - 205, w, 210)) continue;
    if (y < 0 || h < 58) {
      const cable = c.createLinearGradient(0, y - 205, 0, y);
      cable.addColorStop(0, "#10204200");
      cable.addColorStop(1, "#091330");
      c.strokeStyle = cable;
      c.lineWidth = 3;
      for (const side of [1, -1]) {
        const u = side === 1 ? x + 18 : x + w - 18;
        c.beginPath();
        c.moveTo(u, y);
        c.lineTo(u + side * 38, y - 100);
        c.lineTo(u + side * 38, y - 205);
        c.stroke();
        c.fillStyle = "#071832";
        c.fillRect(u - 5, y - 11, 10, 11);
        c.fillStyle = "#ff7952";
        c.fillRect(u - 3, y - 9, 6, 3);
      }
    }
  }
  c.strokeStyle = "#b9eaff44";
  c.lineWidth = 1;
  c.beginPath();
  for (let n = 0; n < 100; n++) {
    const dx = ((n * 191 + 0.08 * now) % 1139) / 1139,
      dy = ((n * 337 + 0.19 * now) % 553) / 553;
    const x = cx + width * (0.5 - dx),
      y = cy + height * (dy - 0.5);
    c.moveTo(x, y);
    c.lineTo(x - 5, y + 12);
  }
  c.stroke();
  gates.forEach((ends, index) => {
    const accent = index === 0 ? "#14ffeb" : "#ff62ed";
    for (const [x, y] of ends) {
      if (!visible(x - 43, y - 110, 86, 112)) continue;
      c.save();
      c.translate(x, y);
      c.fillStyle = "#05112bea";
      c.strokeStyle = "#020822";
      c.lineWidth = 8;
      c.beginPath();
      c.roundRect(-35, -86, 70, 86, [31, 31, 3, 3]);
      c.fill();
      c.stroke();
      c.strokeStyle = accent;
      c.lineWidth = 4;
      c.shadowColor = accent;
      c.shadowBlur = 9;
      c.stroke();
      c.shadowBlur = 0;
      c.fillStyle = accent;
      c.globalAlpha = 0.2 + 0.08 * Math.sin(now * 0.006);
      c.fillRect(-26, -56, 52, 54);
      c.globalAlpha = 1;
      for (let i = 0; i < 3; i++) {
        c.fillStyle = accent;
        c.globalAlpha = 0.8 - i * 0.22;
        c.fillRect(-24, -5 - ((now * 0.028 + 15 * i) % 48), 48, 2);
      }
      c.globalAlpha = 1;
      c.textAlign = "center";
      c.fillStyle = "#fffbe4";
      c.font = 'italic 900 20px "Barlow Condensed",sans-serif';
      c.fillText(index ? "B" : "A", 0, -62);
      c.restore();
    }
  });
  c.restore();
}
