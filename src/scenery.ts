export type Visible = (
  x: number,
  y: number,
  width: number,
  height: number,
) => boolean;
// Animated details in world space, behind the pilots. No extra physics surfaces.
export function scenery(
  c: CanvasRenderingContext2D,
  now: number,
  visible: Visible,
) {
  c.save();
  for (const [x, y, dir] of [
    [44, 625, 1],
    [2636, 625, -1],
    [564, 265, 1],
    [2116, 265, -1],
  ]) {
    if (!visible(x - 50, y - 80, 100, 82)) continue;
    c.save();
    c.translate(x, y);
    c.scale(dir, 1);
    c.fillStyle = "#212439";
    c.fillRect(-2, -68, 4, 69);
    c.fillStyle = "#ffc06a";
    c.fillRect(0, -68, 1, 66);
    c.beginPath();
    c.arc(0, -69, 3, 0, 7);
    c.fill();
    const wave = (u: number) => Math.sin(u * 0.14 - now * 0.006) * u * 0.105;
    c.beginPath();
    for (let i = 0; i <= 47; i++) c.lineTo(i, -64 + wave(i));
    for (let i = 47; i >= 0; i--) c.lineTo(i, -38 + wave(i) - i * 0.1);
    c.fillStyle = dir > 0 ? "#ff6427" : "#1eb7ce";
    c.strokeStyle = "#3c2334";
    c.lineWidth = 2;
    c.fill();
    c.stroke();
    c.fillStyle = "#fff9d9";
    c.translate(18, -52 + wave(18));
    c.beginPath();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 ? 3 : 7,
        t = (i * Math.PI) / 5 - Math.PI / 2;
      c.lineTo(Math.cos(t) * r, Math.sin(t) * r);
    }
    c.fill();
    c.restore();
  }
  for (const [x, y, w, h] of [
    [488, 746, 25, 112],
    [2188, 746, 24, 112],
    [1287, 592, 39, 265],
    [1333, 590, 14, 255],
    [2376, 448, 18, 150],
    [294, 452, 17, 173],
    [3270, 320, 20, 533],
    [4570, 205, 25, 647],
  ]) {
    if (!visible(x - 10, y - 10, w + 22, h + 20)) continue;
    c.save();
    c.translate(x, y);
    const fall = c.createLinearGradient(0, 0, 0, h);
    fall.addColorStop(0, "#dfffff");
    fall.addColorStop(0.06, "#21e7fc");
    fall.addColorStop(0.5, "#00badeaa");
    fall.addColorStop(1, "#8af9ff00");
    c.fillStyle = fall;
    c.beginPath();
    c.moveTo(-3, 0);
    c.bezierCurveTo(2, -4, w - 5, 2, w + 3, -2);
    c.bezierCurveTo(w + 9, 6, w - 5, h * 0.3, w + 7, h);
    c.lineTo(-6, h);
    c.bezierCurveTo(2, h * 0.31, -6, 16, -3, 0);
    c.fill();
    c.clip();
    for (let k = 0; k < 9; k++) {
      c.fillStyle = k % 2 ? "#0b85b95a" : "#d1fffe50";
      const x0 = (k * w) / 9;
      c.beginPath();
      c.moveTo(x0, 0);
      c.quadraticCurveTo(
        x0 + 3 * Math.sin(k + now / 490),
        h * 0.37,
        x0 + (k - 4) * 2,
        h,
      );
      c.lineTo(x0 + w / 13, 0);
      c.fill();
    }
    for (let k = 0; k < 18; k++) {
      c.fillStyle = "#eeffffcc";
      c.beginPath();
      c.arc((k * 17.7) % w, 1 + Math.sin(k + now * 0.006) * 2, 2.7, 0, 7);
      c.fill();
    }
    for (let n = 0; n < 14; n++) {
      const f = (now * (0.0008 + 0.0001 * (n % 5)) + n * 0.379) % 1;
      c.globalAlpha = (1 - f) * 0.78;
      c.fillStyle = "#e2fffe";
      c.fillRect((n * 13.7) % w, f * f * h, 1.5, 4 + 23 * f);
    }
    c.restore();
  }
  for (let i = 0; i < 64; i++) {
    c.globalAlpha = 0.32 + 0.28 * Math.sin(now * 0.002 + i);
    c.fillStyle = "#fff9b0";
    c.fillRect(
      (i * 397 + now * 0.022) % 5360,
      ((i * 169) % 844) + 10 * Math.sin(now * 0.001 + i),
      2.4,
      2.4,
    );
  }
  c.restore();
}
