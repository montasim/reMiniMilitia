import { chromium } from "playwright";
import assert from "node:assert/strict";
const base = process.env.URL || "http://localhost:3017";
if (!["localhost", "127.0.0.1"].includes(new URL(base).hostname))
  throw Error("Use local signaling");
const b = await chromium.launch({
  args: [
    "--disable-renderer-backgrounding",
    "--disable-background-timer-throttling",
  ],
});
const errors = [];
const btn = (p, name) => p.getByRole("button", { name, exact: true });
async function open(path = "", touch = false) {
  const p = await b.newPage({
    viewport: touch
      ? { width: 844, height: 390 }
      : { width: 1152, height: 648 },
    hasTouch: touch,
  });
  p.setDefaultTimeout(11000);
  p.on("pageerror", (e) => {
    errors.push(e.message);
    console.log(e.message);
  });
  await p.goto(base + path);
  await p.waitForLoadState("networkidle");
  return p;
}
const shot = async (p, name) => {
  if (process.env.SHOTS) {
    await p.waitForTimeout(400);
    await p.screenshot({ path: ".tools/" + name + ".png" });
  }
};
try {
  const h = await open("", true);
  assert.doesNotMatch(await h.locator("main").innerText(), /playtest/i);
  await h.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  await btn(h, "Create room").tap();
  assert.doesNotMatch(
    await h.locator("form").innerText(),
    /WebRTC|local server/i,
  );
  await btn(h, "10 min").tap();
  assert.equal(await btn(h, "Skyfall").getAttribute("aria-pressed"), "true");
  await btn(h, "Neon Harbor").tap();
  const mode = h.getByLabel("Enemy activity");
  assert.equal(await mode.inputValue(), "Normal");
  await mode.selectOption("High");
  await shot(h, "harborForm");
  for (const [width, height] of [
    [640, 320],
    [844, 390],
    [1152, 648],
  ]) {
    await h.setViewportSize({ width, height });
    await h.waitForTimeout(200);
    const bounds = await h.locator("form button.gold").boundingBox();
    assert.ok(bounds.y + bounds.height <= height);
    assert.ok((await btn(h, "Neon Harbor").boundingBox()).y > 0);
  }
  await shot(h, "mapsDesktop");
  await h.locator("form button.gold").click();
  const code = (await h.getByRole("button", { name: /Invite/ }).innerText())
    .trim()
    .slice(0, 5);
  await h.locator(".match-banner").getByText("Neon Harbor").waitFor();
  await h.getByText("Enemies · High").waitFor();
  await h.getByRole("button", { name: /Invite/ }).click();
  await h.getByText(/Invite copied/i).waitFor();
  const link = new URL(await h.evaluate(() => navigator.clipboard.readText()));
  assert.equal(link.pathname, "/join/" + code);
  assert.equal(link.search + link.hash, "");
  const path = link.pathname;
  await shot(h, "lobbyHost");
  await btn(h, "Try controls · 60s").click();
  await h.locator(".arena[data-map=harbor] canvas").first().waitFor();
  await h.locator(".launch").waitFor({ state: "hidden" });
  await shot(h, "port");
  await h.waitForTimeout(4000);
  await shot(h, "patrol");
  await h.keyboard.press("d", { delay: 1250 });
  await shot(h, "wharf");
  await btn(h, "Back to lobby").click();
  const guests = [];
  for (let i = 0; i < 5; i++) {
    const g = await open(
      i === 0
        ? ""
        : i === 2
          ? path + "?map=skyfall&minutes=3&enemies=Off"
          : path,
      i === 1,
    );
    if (i === 0) {
      await btn(g, "Join room").click();
      await g.locator("#code").fill(code);
    }
    {
      const banner = g.locator(".match-banner");
      await banner.getByText("Neon Harbor").waitFor();
      await banner.getByText("10 min").waitFor();
      await banner.getByText("Enemies · High").waitFor();
      await h
        .getByRole("heading", { name: "Pilots " + (i + 1) + "/6" })
        .waitFor();
      if (i === 1) {
        await shot(g, "inviteGuest");
        await g.locator("#code").fill("AB");
        await banner.waitFor({ state: "detached" });
        assert.equal(await banner.count(), 0);
        await g.locator("#code").evaluate((el, text) => {
          const clipboardData = new DataTransfer();
          clipboardData.setData("text/plain", text);
          el.dispatchEvent(
            new ClipboardEvent("paste", {
              clipboardData,
              bubbles: true,
              cancelable: true,
            }),
          );
        }, link.href);
        assert.equal(await g.locator("#code").inputValue(), code);
        await banner.getByText("Enemies · High").waitFor();
      }
    }
    await g.locator("#name").fill("Pilot " + (i + 1));
    await g.locator("form button.gold").click();
    await g
      .locator(".lobby-info .match-banner")
      .getByText("Neon Harbor")
      .waitFor();
    await g.getByText("Enemies · High").waitFor();
    await btn(g, "Ready").click();
    guests.push(g);
  }
  await btn(h, "Start match").click();
  for (const p of [h, ...guests]) {
    await p
      .locator(".arena[data-map=harbor] > div:first-child canvas")
      .waitFor();
    await p.locator(".launch").waitFor({ state: "hidden" });
    await btn(p, "Scores").click();
    await p.getByText("Neon Harbor · Free For All", { exact: true }).waitFor();
    await p.keyboard.press("Escape");
  }
  await shot(guests[0], "guestHarbor");
  assert.deepEqual(errors, []);
  console.log(
    "Neon Harbor selection, practice, lobby, guest and scores passed",
  );
} finally {
  await b.close();
}
