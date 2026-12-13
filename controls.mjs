import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch();
try {
  const p = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  p.on("pageerror", (e) => console.log(e.message));
  await p.addInitScript(() => {
    const Original = window.AudioContext;
    window.AudioContext = class extends Original {
      constructor() {
        super();
        const meter = this.createAnalyser();
        meter.fftSize = 2048;
        meter.connect(this.destination);
        const original = AudioNode.prototype.connect,
          ctx = this;
        AudioNode.prototype.connect = function (target, ...rest) {
          return original.call(
            this,
            target === ctx.destination ? meter : target,
            ...rest,
          );
        };
        const buf = new Float32Array(2048);
        window.peak = 0;
        setInterval(() => {
          meter.getFloatTimeDomainData(buf);
          window.peak = Math.max(window.peak, ...buf);
        }, 16);
      }
    };
  });
  await p.goto(process.env.URL || "http://localhost:3000");
  await p.getByText("Create room", { exact: true }).click();
  await p.locator("form button.gold").click();
  await p.getByText(/Try controls/).click();
  await p.locator("canvas").waitFor();
  await p.waitForTimeout(650);
  const getX = () =>
    p.evaluate(() => {
      const c = document.querySelector("canvas"),
        data = c.getContext("2d").getImageData(0, 0, c.width, c.height).data;
      let total = 0,
        n = 0;
      for (let i = 0; i < data.length; i += 4)
        if (
          data[i] === 255 &&
          data[i + 1] === 220 &&
          data[i + 2] === 21 &&
          data[i + 3] === 255
        ) {
          total += (i / 4) % c.width;
          n++;
        }
      return total / n;
    });
  const xs = [await getX()];
  for (const [key, ms] of [
    ["d", 0],
    ["a", 0],
    ["d", 360],
    ["a", 360],
  ]) {
    await p.keyboard.press(key, { delay: ms });
    await p.waitForTimeout(270);
    xs.push(await getX());
  }
  console.log(xs);
  assert.ok(xs[1] > xs[0] + 10 && xs[2] < xs[1] - 10);
  assert.ok(xs[3] > xs[2] + 80 && xs[4] < xs[3] - 80);
  await p.mouse.move(252, 162);
  await p.evaluate(() => (window.peak = 0));
  await p.mouse.down();
  await p.waitForTimeout(350);
  await p.screenshot({ path: "polish.png" });
  await p.mouse.up();
  const peak = await p.evaluate(() => window.peak);
  console.log("Audio peak", peak);
  assert.ok(peak > 0.05 && peak <= 1);
  await p.keyboard.press("Enter");
  await p.locator(".chat input").fill("dddd");
  await p.keyboard.press("Enter");
  await p.keyboard.press("d", { delay: 160 });
  await p.waitForTimeout(150);
  assert.ok((await getX()) > xs[4] + 30);
  await p.mouse.move(95, 715);
  await p.keyboard.down("w");
  await p.waitForTimeout(620);
  await p.screenshot({ path: "flight.png" });
} finally {
  await browser.close();
}
