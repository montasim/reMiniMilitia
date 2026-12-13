import { chromium, webkit } from "playwright";
import assert from "node:assert/strict";
const base = process.env.URL || "http://localhost:3017";
if (!["localhost", "127.0.0.1"].includes(new URL(base).hostname))
  throw Error("Use local signaling");
const b = await (process.env.ENGINE === "webkit" ? webkit : chromium).launch();
try {
  const p = await b.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
    deviceScaleFactor: 3,
  });
  p.setDefaultTimeout(5000);
  p.on("pageerror", console.error);
  await p.goto(base);
  await p.waitForLoadState("networkidle");
  const btn = (name) => p.getByRole("button", { name, exact: true }).tap();
  const shot = (name) =>
    process.env.SHOTS
      ? p.screenshot({ path: ".tools/" + name + ".png", scale: "css" })
      : null;
  await shot("rotateHome");
  async function check(selector) {
    const size = await p
      .locator(selector)
      .evaluate((el) => [
        el.offsetWidth,
        el.offsetHeight,
        el.getBoundingClientRect().x,
        el.getBoundingClientRect().y,
      ]);
    console.log(selector, size);
    assert.deepEqual(size, [844, 390, 0, 0]);
  }
  await check("main");
  await btn("Settings");
  await btn("Graphics");
  await shot("rotateSettings");
  await check("dialog");
  await p.setViewportSize({ width: 768, height: 1024 });
  assert.deepEqual(
    await p
      .locator("dialog")
      .evaluate((el) => [el.offsetWidth, el.offsetHeight]),
    [1024, 768],
  );
  await p.setViewportSize({ width: 390, height: 844 });
  for (const name of ["Graphics", "General", "Audio", "Voice chat"]) {
    await btn(name);
    for (const el of await p.locator("select").all()) {
      const [label, padding, position] = await el.evaluate((el) => [
        el.getAttribute("aria-label"),
        getComputedStyle(el).paddingLeft,
        getComputedStyle(el).backgroundPosition,
      ]);
      console.log(label, padding, position);
      assert.ok(position.includes(padding));
    }
  }
  await btn("Save");
  await check("dialog");
  await btn("Back");
  await btn("Create room");
  await shot("rotateForm");
  await p.locator("form button.gold").tap();
  await btn("Try controls · 60s");
  const canvas = ".arena > div:first-child canvas";
  await p.locator(canvas).waitFor();
  await p.waitForTimeout(900);
  await shot("rotateMatch");
  await check(canvas);
  assert.deepEqual(
    await p.locator(canvas).evaluate((el) => [el.width, el.height]),
    [1688, 780],
  );
  const stick = p.locator(".stick.left");
  const rect = await stick.boundingBox();
  await p.mouse.move(rect.x + rect.width * 0.5, rect.y + rect.height * 0.5);
  await p.mouse.down();
  await p.mouse.move(rect.x + rect.width * 0.5, rect.y + rect.height * 0.9);
  const pos = await stick.evaluate((el) => el.style.getPropertyValue("--pos"));
  console.log(pos);
  assert.ok(parseFloat(pos.split("(")[1]) > 30);
  await p.mouse.up();
  await p.setViewportSize({ width: 844, height: 390 });
  await p.waitForTimeout(350);
  await check(canvas);
  await btn("Back to lobby");
  await p.goto(base + "/join/ABCDE");
  await p.addStyleTag({
    content:
      ":root { --safe-left: 59px!important; --safe-right: 59px!important; --safe-bottom: 21px!important; }",
  });
  await p.locator("#name").waitFor();
  await p.waitForTimeout(450);
  await shot("joinSafe");
  await check("main");
  const form = await p.locator(".room-form").boundingBox();
  assert.ok(
    form.x + form.width <= 786 && form.y + form.height <= 370,
    JSON.stringify(form),
  );
  assert.match(
    await p
      .locator("main")
      .evaluate((el) => getComputedStyle(el).backgroundImage),
    /hangar-hd/,
  );
  assert.match(
    await p
      .locator(".avatar")
      .first()
      .evaluate((el) => getComputedStyle(el).backgroundImage),
    /sprites-hd/,
  );
  console.log("Landscape checks passed");
  await p.close();
  // Model a Home Screen window where WebKit reports 54 fewer visible pixels
  // than the layout viewport. In portrait this cuts into the game's right side.
  const phone = await b.newPage({
    viewport: { width: 393, height: 852 },
    hasTouch: true,
    isMobile: true,
    deviceScaleFactor: 3,
  });
  await phone.addInitScript(() => {
    Object.defineProperty(navigator, "standalone", { value: true });
    Object.defineProperty(window.visualViewport, "height", {
      get: () => window.innerHeight - (innerHeight > innerWidth ? 54 : 0),
      configurable: true,
    });
  });
  await phone.goto(base);
  await phone.getByRole("button", { name: "Join room", exact: true }).tap();
  await phone.locator("#code").waitFor();
  await phone.addStyleTag({
    content: `
    @media (orientation:portrait) {
      :root { --safe-left: 54px !important; --device-bottom:34px !important; }
    }`,
  });
  async function edges() {
    await phone.waitForTimeout(400);
    const result = await phone.evaluate(() => {
      const main = document.querySelector("main");
      const rect = main.getBoundingClientRect();
      const controls = [
        ...document.querySelectorAll(
          ".cells span,form button.gold,#name,header button",
        ),
      ];
      return {
        scene: [rect.x, rect.y, rect.right, rect.bottom].map(Math.round),
        edge:
          document
            .elementFromPoint(innerWidth / 2, innerHeight - 1)
            ?.closest("main") === main,
        boxes: document.querySelectorAll(".cells span").length,
        clipped: controls
          .filter((el) => {
            const r = el.getBoundingClientRect();
            return (
              r.left < 0 ||
              r.top < 0 ||
              r.right > innerWidth + 1 ||
              r.bottom >
                visualViewport.height - (innerHeight > innerWidth ? 34 : 0) + 1
            );
          })
          .map((el) => el.outerHTML.slice(0, 70)),
      };
    });
    const { width, height } = phone.viewportSize();
    assert.deepEqual(result, {
      scene: [0, 0, width, height],
      edge: true,
      boxes: 5,
      clipped: [],
    });
  }
  await edges();
  await phone.locator("#code").fill("ABCDE");
  await phone.locator("#code").blur();
  await edges();
  await phone.setViewportSize({ width: 852, height: 393 });
  await edges();
  await phone.setViewportSize({ width: 393, height: 852 });
  await edges();
  if (process.env.SHOTS)
    await phone.screenshot({ path: ".tools/iphone-join.png", scale: "css" });
  console.log("Home Screen viewport mismatch, typing and rotation passed");
} finally {
  await b.close();
}
