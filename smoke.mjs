import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  args: [
    "--disable-background-timer-throttling",
    "--disable-renderer-backgrounding",
  ],
});
const base = process.env.URL || "http://localhost:3000";
const open = async (path = "", mobile = false) => {
  const p = await browser.newPage({
    viewport: mobile
      ? { width: 844, height: 390 }
      : { width: 1100, height: 620 },
    hasTouch: mobile,
  });
  p.setDefaultTimeout(process.env.URL ? 32000 : 9000);
  p.on("pageerror", (e) => console.log(e.message.slice(0, 250)));
  p.on("console", (e) => {
    if (e.type() === "error") console.log(e.text().slice(0, 180));
  });
  await p.goto(base + path, { timeout: 30000 });
  return p;
};
const btn = (p, name) => p.getByRole("button", { name, exact: true });
try {
  const host = await open();
  await btn(host, "Settings").waitFor();
  await host.screenshot({ path: "home.png" });
  await btn(host, "Create room").click();
  await host.locator("#name").fill("SkyCaptain");
  await btn(host, "Zuri").click();
  assert.equal(await host.locator("#name").inputValue(), "SkyCaptain");
  await host.locator("form button.gold").click();
  const invite = host.getByRole("button", { name: /Invite/ });
  const code = (await invite.innerText()).trim().slice(0, 5);
  console.log(code);
  await btn(host, "Try controls · 60s").click();
  await host.locator(".arena > div:first-child canvas").waitFor();
  await btn(host, "Back to lobby").click();
  const join = async (n) => {
    const guest = await open("/join/" + code, n === 1);
    await guest.locator("#name").fill("Guest" + n);
    if (n === 1) {
      await btn(guest, "Blaze").tap();
      assert.equal(await guest.locator("#name").inputValue(), "Guest1");
      assert.equal(await guest.locator("#code").inputValue(), code);
    }
    await guest.locator("form button.gold").click();
    if (n < 6) await btn(guest, "Ready").click();
    return guest;
  };
  const guests = [];
  for (let n = 1; n <= 5; n++) guests.push(await join(n));
  for (const page of [host, guests[0]]) {
    await page
      .locator(".seats .row")
      .filter({ hasText: "SkyCaptain" })
      .locator('[data-character="Zuri"]')
      .waitFor();
    await page
      .locator(".seats .row")
      .filter({ hasText: "Guest1" })
      .locator('[data-character="Blaze"]')
      .waitFor();
  }
  const last = await join(6);
  await last.getByText("Room is full").waitFor();
  console.log("seventh rejected");
  await guests[0].getByLabel("Chat", { exact: true }).fill("Hello");
  await btn(guests[0], "Send").click();
  await host.getByText("Guest1 · Hello").waitFor();
  await host.screenshot({ path: "room.png" });
  await btn(host, "Start match").click();
  for (let p of [host, ...guests])
    await p.locator(".arena > div:first-child canvas").waitFor();
  await host.locator('.meters [data-character="Zuri"]').waitFor();
  await guests[0].locator('.meters [data-character="Blaze"]').waitFor();
  console.log("Host and guest choices preserved in lobby and match");
  await host.keyboard.down("w");
  await host.waitForTimeout(650);
  await host.keyboard.up("w");
  await host.screenshot({ path: "match.png" });
  await guests[0].screenshot({ path: "touch.png" });
  assert.equal(await guests[0].locator(".stick:visible").count(), 2);
  const right = guests[0];
  const xOnRight = () =>
    right.evaluate(() => {
      const c = document.querySelector(".arena > div:first-child canvas"),
        data = c.getContext("2d").getImageData(0, 0, c.width, c.height).data;
      let sum = 0,
        n = 0;
      for (let i = 0; i < data.length; i += 4)
        if (
          data[i] === 255 &&
          data[i + 1] === 220 &&
          data[i + 2] === 21 &&
          data[i + 3] === 255
        ) {
          sum += (i / 4) % c.width;
          n++;
        }
      return sum / n;
    });
  // A remote canvas can exist before the pilot sprite has loaded.
  let x0 = await xOnRight();
  for (let i = 0; i < 80 && !Number.isFinite(x0); i++) {
    await right.waitForTimeout(100);
    x0 = await xOnRight();
  }
  assert.ok(Number.isFinite(x0), "Guest marker did not render");
  await right.keyboard.press("a", { delay: 200 });
  await right.waitForTimeout(350);
  const x1 = await xOnRight();
  await right.keyboard.press("d", { delay: 200 });
  await right.waitForTimeout(350);
  const x2 = await xOnRight();
  console.log("Guest movement", x0, x1, x2);
  assert.ok(x1 < x0 - 10 && x2 > x1 + 10);
  const ammo = right.locator(".supply");
  if (await ammo.locator(".finder").isVisible()) {
    await right.keyboard.down("a");
    try {
      await ammo.getByText("6 / 6").waitFor({ timeout: 3000 });
    } finally {
      await right.keyboard.up("a");
    }
  }
  await ammo.getByText("6 / 6").waitFor();
  await right.mouse.move(400, 145);
  await right.mouse.down();
  await right.waitForTimeout(210);
  await right.mouse.up();
  await ammo.getByText(/[1-5] \/ 6/).waitFor();
  await right.keyboard.press("r");
  await ammo.getByText("Reloading").waitFor();
  await ammo.getByText(/6 \/ [1-5]/).waitFor();
  console.log("Guest pickup and manual reload passed");
  await btn(guests[1], "Scores").click();
  assert.equal(await guests[1].locator(".row").count(), 6);
  console.log("6 peers, chat, scores and touch controls passed");
} finally {
  await browser.close();
}
