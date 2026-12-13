// Run after npm run build. No Firebase or Netlify requests.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createServer } from "node:http";
import { extname } from "node:path";
import { chromium } from "playwright";

const types = {
  ".webmanifest": "application/manifest+json",
  ".png": "image/png",
  ".js": "text/javascript",
  ".css": "text/css",
  ".webp": "image/webp",
  ".avif": "image/avif",
  ".woff2": "font/woff2",
  ".woff": "font/woff",
};
const cache = readFileSync("dist/client/_headers", "utf8").match(
  /Cache-Control: (.+)/,
)[1];
const shell = readFileSync("dist/client/_shell.html");
const gate = Promise.withResolvers();
let fail = false;
const downloads = [];
const server = createServer(async (req, res) => {
  const path = req.url;
  if (path === "/" || path.startsWith("/join/")) {
    res.writeHead(200, { "Content-Type": "text/html" }).end(shell);
    return;
  }
  if (
    !/^\/(assets\/[\w.-]+|sw\.js|manifest\.webmanifest|apple-touch-icon\.png|icon-\d+\.png)$/.test(
      path,
    )
  ) {
    res.writeHead(404).end();
    return;
  }
  const file = readFileSync("dist/client" + path);
  if (/\.(webp|avif)$/.test(path)) downloads.push(file.length);
  if (path.startsWith("/assets/flight-")) {
    if (fail) {
      res.writeHead(404).end();
      return;
    }
    await gate.promise;
  }
  res
    .writeHead(200, {
      "Content-Type": types[extname(path)],
      "Cache-Control": cache,
    })
    .end(file);
});
// Keep the normal HTTP cache enabled while preventing external lookups
// from the production Firebase client in this local-only test.
const browser = await chromium.launch({
  args:["--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1","--no-proxy-server"],
});
try {
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const url = "http://127.0.0.1:" + server.address().port;
  const p = await browser.newPage();
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  await p.goto(url, { waitUntil: "domcontentloaded" });
  await p.locator(".startup").waitFor();
  assert.equal(await p.title(), "reMiniMilitia");
  assert.equal(await p.locator(".startup span").innerText(), "Loading");
  assert.doesNotMatch(await p.locator(".startup").innerText(), /skyfall/i);
  await p.waitForTimeout(500);
  assert.equal(await p.locator("main.home").count(), 0);
  assert.equal(downloads.length, 4);
  gate.resolve();
  await p.locator(".home").waitFor();
  assert.ok(await p.locator(".startup").isHidden());
  assert.ok(
    await p
      .locator(".logo")
      .evaluate((el) => el.complete && el.naturalWidth > 0),
  );
  const bytes = downloads.reduce((a, b) => a + b, 0);
  assert.ok(bytes < 1000000);
  await p.goto(url);
  await p.locator(".home").waitFor();
  assert.equal(downloads.length, 4);
  assert.deepEqual(errors, []);
  console.log("Cold opening bytes:", bytes, "Repeat image downloads: 0");
  const guest = await browser.newPage();
  const assets = [];
  guest.on("request", (req) => {
    const file = new URL(req.url()).pathname;
    if (file.endsWith(".webp"))
      assets.push(file.split("/").pop().split("-")[0]);
  });
  await guest.goto(url + "/join/ABCDE");
  await guest.locator("#name").waitFor({ timeout: 5000 });
  assert.deepEqual(assets.sort(), ["hangar", "sprites", "vista"]);
  assert.equal(await guest.locator("#code").inputValue(), "ABCDE");
  console.log(
    "Direct invite image bytes:",
    downloads.slice(4).reduce((a, b) => a + b, 0),
  );
  await guest.getByRole("button", { name: "Back" }).click();
  await guest.locator(".home .logo").waitFor({ timeout: 5000 });
  await guest.close();
  const harbor = await browser.newPage();
  await harbor.goto(url + "/join/ABCDE?map=harbor&minutes=10&enemies=Normal");
  await harbor.locator("#code").waitFor({ timeout: 5000 });
  assert.equal(await harbor.locator(".match-banner").count(), 0);
  assert.equal(await harbor.locator("#code").inputValue(), "ABCDE");
  assert.doesNotMatch(
    await harbor.locator("form").innerText(),
    /WebRTC|local server/i,
  );
  await harbor.close();
  await p.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await p.waitForFunction(
    async () => {
      const keys = await (await caches.open((await caches.keys())[0])).keys();
      return keys.filter((req) => req.url.endsWith(".webp")).length >= 3;
    },
    null,
    { timeout: 6000 },
  );
  const icon = await p
    .locator('link[rel="apple-touch-icon"]')
    .getAttribute("href");
  const manifest = await (
    await p.request.get(url + "/manifest.webmanifest")
  ).json();
  for (const { src, sizes } of [
    ...manifest.icons,
    { src: icon, sizes: "180x180" },
  ]) {
    const png = await (await p.request.get(url + src)).body();
    assert.equal(png.readUInt32BE(16) + "x" + png.readUInt32BE(20), sizes);
  }
  await p.context().setOffline(true);
  await p.reload();
  await p
    .locator(".home footer")
    .getByText("Offline")
    .waitFor({ timeout: 5000 });
  assert.ok(await p.locator(".logo").evaluate((el) => el.naturalWidth > 0));
  await p.getByRole("button", { name: "Settings" }).click();
  await p.locator("dialog").waitFor({ timeout: 3000 });
  console.log("Install icons and offline relaunch passed");
  fail = true;
  const other = await browser.newPage();
  await other.goto(url);
  await other
    .getByRole("button", { name: "Create room" })
    .click({ timeout: 5000 });
  await other.locator("#name").waitFor();
  console.log("Missing artwork does not block menu navigation");
} finally {
  gate.resolve();
  await browser.close();
  server.close();
}
