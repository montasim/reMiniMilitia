import { chromium } from "playwright";
const browser = await chromium.launch();
try {
  const p = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  p.on("pageerror", (e) => console.error(e.message));
  await p.goto(process.env.URL || "http://localhost:3017/");
  await p.getByText("Create room", { exact: true }).click();
  await p.locator("form button.gold").click();
  await p.getByText(/Try controls/).click();
  await p.locator(".arena > div:first-child canvas").waitFor();
  await p.locator(".launch").waitFor({ state: "hidden" });
  await p.waitForTimeout(700);
  await p.keyboard.press("d", { delay: Number(process.env.RUN_IN || 740) });
  await p.waitForTimeout(1750);
  await p.evaluate(() => {
    const main = document.querySelector(".arena canvas");
    const draw = CanvasRenderingContext2D.prototype.clearRect;
    let prev = 0;
    window.stats = { frames: [], area: 0, sizes: new Set() };
    CanvasRenderingContext2D.prototype.clearRect = function (...args) {
      if (this.canvas === main) {
        const t = performance.now();
        if (prev) stats.frames.push(t - prev);
        prev = t;
        stats.sizes.add(main.width + "x" + main.height);
      }
      stats.area += args[2] * args[3];
      return draw.apply(this, args);
    };
  });
  const report = async (label) =>
    console.log(
      label,
      await p.evaluate(() => {
        const values = stats.frames.splice(0).sort((a, b) => a - b);
        const area = stats.area;
        stats.area = 0;
        return {
          megapixelsClearedPerFrame: (area / values.length / 1e6).toFixed(2),
          draws: values.length,
          fps: (
            (1000 * values.length) /
            values.reduce((a, b) => a + b, 0)
          ).toFixed(1),
          p95: values[Math.floor(values.length * 0.95)]?.toFixed(1),
          long: values.filter((t) => t > 33.5).length,
          size: [...stats.sizes],
        };
      }),
    );
  await p.waitForTimeout(2000);
  await report("idle");
  for (const key of ["d", "a", "d", "a"])
    await p.keyboard.press(key, { delay: key === "d" ? 1650 : 1120 });
  await report("moving");
  await p.screenshot({ path: "motion.png" });
} finally {
  await browser.close();
}
