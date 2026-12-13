import { chromium } from "playwright";
import assert from "node:assert/strict";
const base = process.env.URL || "http://localhost:3000";
if (!["localhost", "127.0.0.1"].includes(new URL(base).hostname))
  throw Error("Use local signaling");
const browser = await chromium.launch({
  args: [
    "--use-fake-device-for-media-stream",
    "--use-fake-ui-for-media-stream",
    "--disable-renderer-backgrounding",
    "--disable-background-timer-throttling",
  ],
});
const btn = (p, name) => p.getByRole("button", { name, exact: true });
const click = (p, name) => btn(p, name).click();
const toggle = (p, name) =>
  p.getByRole("switch", { name, exact: true }).click();
const errors = [];
async function page(path = "") {
  const p = await browser.newPage({ viewport: { width: 1024, height: 600 } });
  p.setDefaultTimeout(9500);
  p.on("pageerror", (e) => {
    console.log(e);
    errors.push(e);
  });
  await p.addInitScript(() => {
    window.peers = [];
    window.calls = 0;
    window.RTCPeerConnection = class extends RTCPeerConnection {
      constructor(...args) {
        super(...args);
        window.peers.push(this);
      }
    };
    const get = navigator.mediaDevices.getUserMedia.bind(
      navigator.mediaDevices,
    );
    navigator.mediaDevices.getUserMedia = (...args) => {
      window.calls++;
      return get(...args);
    };
  });
  await p.goto(base + path);
  await p.waitForLoadState("networkidle");
  return p;
}
try {
  const h = await page();
  await click(h, "Settings");
  if (process.env.SHOTS) await h.screenshot({ path: ".tools/options.png" });
  await h.getByLabel("Jetpack", { exact: true }).press("Home");
  await click(h, "Controls");
  await click(h, "Keyboard");
  await click(h, "Move left");
  await h.keyboard.press("d");
  assert.equal(await btn(h, "Move right").textContent(), "A");
  await click(h, "Save");
  await btn(h, "Saved").waitFor();
  assert.equal(await btn(h, "Keyboard").getAttribute("aria-pressed"), "true");
  await click(h, "Move right");
  await h.keyboard.press("f");
  await btn(h, "Save").waitFor();
  await click(h.getByRole("dialog"), "Back");
  await h.reload();
  await h.waitForLoadState("networkidle");
  await click(h, "Settings");
  assert.equal(
    await h.getByLabel("Jetpack", { exact: true }).inputValue(),
    "0",
  );
  await click(h, "Controls");
  await click(h, "Keyboard");
  assert.equal(await btn(h, "Move right").textContent(), "A");
  await click(h, "General");
  await click(h, "Reset all settings");
  await click(h, "Save");
  await h.keyboard.press("Escape");
  await click(h, "Create room");
  await h.locator("form button.gold").click();
  const code = (await h.getByRole("button", { name: /Invite/ }).innerText())
    .trim()
    .slice(0, 5);
  await click(h, "Try controls · 60s");
  await h.locator(".arena > div:first-child canvas").waitFor();
  await h.keyboard.press("Escape");
  await click(h, "Graphics");
  await h.getByLabel("Quality", { exact: true }).selectOption("Low");
  await click(h, "Effects");
  await toggle(h, "Show FPS");
  await click(h, "Save");
  assert.equal(await btn(h, "Effects").getAttribute("aria-pressed"), "true");
  await click(h.getByRole("dialog"), "Back");
  await h.waitForFunction(
    () =>
      document.querySelector(".arena > div:first-child canvas")?.width ===
        666 && parseInt(document.querySelector(".metrics").textContent) > 0,
  );
  await click(h, "Back to lobby");
  console.log(
    "Settings persistence, binding swap, reset and in-match rendering passed",
  );
  async function guest() {
    const p = await page("/join/" + code);
    await p.locator("form button.gold").click();
    await btn(p, "Ready").waitFor();
    await click(p, "Settings");
    await click(p, "Voice chat");
    await toggle(p, "Voice chat");
    await click(p, "Save");
    await click(p.getByRole("dialog"), "Back");
    assert.equal(await p.evaluate(() => window.calls), 0);
    return p;
  }
  const a = await guest(),
    b = await guest();
  await a.keyboard.down("v");
  await a.locator(".voice-key[aria-pressed=true]").waitFor();
  await b.waitForFunction(async () =>
    [...(await window.peers[0].getStats()).values()].some(
      (s) =>
        s.type === "incoming-rtp" &&
        s.kind === "audio" &&
        s.totalAudioEnergy > 0,
    ),
  );
  await a.keyboard.up("v");
  await a.waitForFunction(() => !window.peers[0].getSenders()[0].track);
  assert.equal(await h.evaluate(() => window.calls), 0);
  await click(h, "Settings");
  await click(h, "Voice chat");
  await toggle(h, "Voice chat");
  await click(h, "Open mic");
  await click(h, "Save");
  await click(h.getByRole("dialog"), "Back");
  await click(h, "Microphone");
  await a.waitForFunction(async () =>
    [...(await window.peers[0].getStats()).values()].some(
      (s) =>
        s.type === "incoming-rtp" &&
        s.kind === "audio" &&
        s.totalAudioEnergy > 0,
    ),
  );
  await click(h, "Settings");
  assert.equal(
    await h.locator(".voice-key").getAttribute("aria-pressed"),
    "false",
  );
  await h.keyboard.press("Escape");
  await h.locator("dialog").waitFor({ state: "detached" });
  console.log("Host mic toggle and automatic mute passed");
  const low = await page();
  const requests = [];
  low.on("response", (response) => {
    // Vite also serves tiny JavaScript URL modules at *.webp?import.
    if (response.headers()["content-type"]?.startsWith("image/webp"))
      requests.push(new URL(response.url()).pathname);
  });
  await click(low, "Settings");
  await click(low, "Graphics");
  await low.getByLabel("Quality", { exact: true }).selectOption("Low");
  await click(low, "Save");
  await click(low.getByRole("dialog"), "Back");
  await click(low, "Create room");
  await low.locator("form button.gold").click();
  await click(low, "Try controls · 60s");
  await low.locator(".arena > div:first-child canvas").waitFor();
  await low.locator(".launch").waitFor({ state: "hidden" });
  assert.ok(requests.some((path) => path.endsWith("/base.webp")));
  assert.ok(!requests.some((path) => path.endsWith("/spring.webp")));
  console.log("Low graphics skips animated water artwork");
  assert.deepEqual(errors, []);
  console.log(
    "Simulated guest voice through muted host and push-to-talk release passed",
  );
} finally {
  await browser.close();
}
