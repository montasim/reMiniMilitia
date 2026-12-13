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
} finally {
  await b.close();
}
