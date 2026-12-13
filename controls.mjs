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
  await p.locator(".flyer.lead").waitFor();
  const positions = () =>
    p
      .locator(".flyer")
      .evaluateAll((nodes) => nodes.map((n) => getComputedStyle(n).transform));
  await p.emulateMedia({ reducedMotion: "no-preference" });
  const before = await positions();
  await p.waitForTimeout(280);
  const after = await positions();
  assert.equal(after.length, 2);
  assert.ok(after.every((v, i) => v !== before[i]) && after[0] !== after[1]);
  await p.emulateMedia({ reducedMotion: "reduce" });
  await p.waitForTimeout(150);
  assert.deepEqual(await positions(), ["none", "none"]);
  await p.emulateMedia({ reducedMotion: "no-preference" });
  await p.getByText("Create room", { exact: true }).click();
  await p.locator("form button.gold").click();
  await p.getByText(/Try controls/).click();
  await p.locator(".arena > div:first-child canvas").waitFor();
  await p.waitForTimeout(650);
  const getX = () =>
    p.evaluate(() => {
      const c = document.querySelector(".arena > div:first-child canvas"),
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
  for (let i = 0; i < 80 && !Number.isFinite(xs[0]); i++) {
    await p.waitForTimeout(100);
    xs[0] = await getX();
  }
  assert.ok(Number.isFinite(xs[0]), "Pilot marker did not render");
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
  const fuel = Number(
    await p
      .getByRole("progressbar", { name: "Jetpack fuel" })
      .getAttribute("aria-valuenow"),
  );
  assert.ok(fuel > 0 && fuel < 100);
  assert.equal(
    await p
      .getByRole("progressbar", { name: "Health" })
      .getAttribute("aria-valuenow"),
    "100",
  );
  console.log("Menu motion, reduced motion and HUD passed. Fuel", fuel);
  await p.screenshot({ path: "flight.png" });
  await p.keyboard.up("w");
  await p.getByRole("button", { name: "Back to lobby" }).click();
  await p.getByText(/Try controls/).click();
  await p.locator(".arena > div:first-child canvas").waitFor();
  await p.waitForTimeout(650);
  await p.keyboard.down("w");
  await p.waitForTimeout(1550);
  const hover = await getX();
  await p.keyboard.down("a");
  await p.waitForTimeout(230);
  const left = await getX();
  await p.keyboard.down("d");
  await p.waitForTimeout(300);
  const right = await getX();
  console.log("Jet steering", { hover, left, right });
  assert.ok(left < hover - 30 && right > left + 40);
  await p.keyboard.up("a");
  await p.keyboard.up("d");
  await p.keyboard.up("w");
} finally {
  await browser.close();
}
