// Run after npm run build. No Firebase or Netlify requests.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createServer } from "node:http";
import { extname } from "node:path";
import { chromium } from "playwright";

const types = {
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
  if (!/^\/assets\/[\w.-]+$/.test(path)) {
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
const browser = await chromium.launch();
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
