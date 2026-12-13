import { creatures, type Enemy } from "./wildlife";

export function drawEnemy(
  c: CanvasRenderingContext2D,
  e: Enemy,
  now: number,
  reduced: boolean,
) {
  const ink = "#170f29",
    light = "#fff7d1";
  const time = reduced ? 0 : now / 1000 + e.id;
  const step = Math.sin(time * (e.moving ? 22 : 4)),
    bob = Math.sin(time * 5);
  const wind = e.attack ? Math.sin((e.attack / 0.32) * Math.PI) : 0;
  const { radius: r, hp } = creatures[e.kind];
  c.save();
  c.translate(e.x, e.y);
  c.lineJoin = c.lineCap = "round";
  c.strokeStyle = ink;
  c.lineWidth = 2;
  function fill(color: string, outline = true) {
    c.fillStyle = color;
    c.fill();
    if (outline) c.stroke();
  }
  function oval(
    x: number,
    y: number,
    w: number,
    h: number,
    color: string,
    tilt = 0,
    outline = true,
  ) {
    c.beginPath();
    c.ellipse(x, y, w, h, tilt, 0, Math.PI * 2);
    fill(color, outline);
  }
  function box(
    x: number,
    y: number,
    w: number,
    h: number,
    r: number,
    color: string,
  ) {
    c.beginPath();
    c.roundRect(x, y, w, h, r);
    fill(color);
  }
  function line(color: string, width: number, ...pts: number[]) {
    c.save();
    c.strokeStyle = color;
    c.lineWidth = width;
    c.beginPath();
    c.moveTo(pts[0], pts[1]);
    for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]);
    c.stroke();
    c.restore();
  }
  if (!e.flying) oval(0, r - 1, r + 3, 3, "#00112873", 0, false);
  if (e.attack) {
    oval(0, -r - 13, 7, 8, "#df2542");
    line(light, 2, 0, -17 - r, 0, -13 - r);
    oval(0, -10 - r, 1, 1, light, 0, false);
  } else if (e.hp < hp) {
    box(-12, -r - 9, 24, 4, 2, ink);
    c.fillStyle = "#ff664b";
    c.fillRect(-12, -r - 9, (24 * e.hp) / hp, 4);
  }
  const size = reduced ? 1 : Math.min(1, e.age * 4);
  c.scale(e.dir * size, size);
  c.translate(
    -3 * wind,
    e.flying ? bob * 2 : Math.abs(step) * (e.moving ? 1 : 0.35) - 1,
  );
  c.scale(1 - 0.09 * wind, 1 + 0.11 * wind);
  if (e.kind === "Robot") {
    // Chunky enamel shell, recessed visor and independently moving tread pods.
    for (const d of [-1, 1]) {
      const x = d * 9,
        y = 10 + d * step * (e.moving ? 2 : 0);
      if (e.flying) {
        oval(x, 15, 4, 6 + step * 2, "#06c9fd", 0, false);
        oval(x, 14, 2, 4, light, 0, false);
      }
      box(x - 6, y, 12, 7, 3, "#415477");
      line("#8baec2", 1.5, x - 3, y + 2, x + 2, y + 2);
    }
    line(ink, 3, -8, -12, -12, -21);
    oval(-12, -21, 3, 3, "#fb455c");
    box(-18, -9, 10, 15, 4, "#536782");
    box(-14, -15, 30, 26, 8, "#ed711f");
    box(-14, -15, 30, 20, 7, "#ffbc31");
    line("#ffe897", 2, -10, -11, -5, -13, 7, -13);
    box(-7, -10, 25, 14, 6, "#263351");
    box(-4, -7, 20, 8, 4, ink);
    line("#f33f55", 4, 3, -4, 11, -4);
    line("#ffeecf", 2, 6, -4, 10, -4);
    for (let i = 0; i < 3; i++) line(ink, 1.5, -7 + i * 4, 7, -6 + i * 4, 9);
    oval(-12, 0, 5, 6, "#8a9fbb");
    oval(-12, 0, 2, 3, "#394468");
  } else if (e.kind === "Rat") {
    const tail = [-10, 3, -19, 4, -26, -3 + bob * 3, -31, -2 + step * 2];
    line(ink, 5, ...tail);
    line("#fb8699", 2.4, ...tail);
    for (const d of [-1, 1]) oval(d * 9 + step * d * 3, 10, 5, 2.4, "#ff9c92");
    oval(-3, 1, 14, 10, "#7d68a5", 0.13);
    oval(-3, 4, 10, 5, "#d6bbd2", 0, false);
    oval(8, -1, 9, 9, "#ae91ca");
    oval(2, -9, 6, 6, "#9673b9");
    oval(2, -9, 3, 3, "#ff94a0", 0, false);
    oval(14, 3, 7, 4, "#ffdbbc");
    box(14, 5, 4, 5, 1, light);
    oval(20, 1, 2, 2, "#f56c88");
    oval(11, -3, 3, 3, "#ff542f");
    oval(12, -4, 1, 1, light, 0, false);
    line(ink, 2, 6, -8, 14, -5);
    line(ink, 1, 10, 3, 3, 1);
    line(ink, 1, 10, 5, 3, 6);
  } else {
    for (let i = -1; i < 2; i++) {
      const x = i * 9;
      line(ink, 2.6, x, 2, x + 4, 6, x + i * 5 + step * (i ? 2 : -2), 12);
    }
    line(ink, 1.6, 11, -4, 16, -14, 22, -16 + bob * 3);
    line(ink, 1.6, 11, -3, 21, -9, 24, -7 + step * 2);
    oval(-3, 0, 14, 9, "#286c62");
    for (let i = -10; i < 4; i += 5) line("#143547", 2, i, 2, i - 1, 6);
    const wing = e.flying ? Math.sin(time * 46) : 0;
    oval(
      -6,
      e.flying ? -11 + wing * 6 : -4,
      14,
      5,
      e.flying ? "#c8ffddd9" : "#83d13b",
      e.flying ? 0.55 - wing * 0.35 : 0.08,
    );
    line("#e7ff94", 1.6, -15, -6, -6, -7);
    oval(10, 0, 7, 7, "#50ac47");
    oval(13, -2, 4, 4, "#ff542f");
    oval(14, -3, 1.4, 1.4, light, 0, false);
    line(ink, 2, 15, 3, 20, 6, 17, 8);
  }
  c.restore();
}
