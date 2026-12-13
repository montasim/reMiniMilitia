import { createServer } from "node:http";
import { readFileSync, readdirSync } from "node:fs";
import { extname } from "node:path";
import { chromium } from "playwright";
import assert from "node:assert/strict";
import relay from "./netlify/functions/relay.mjs";
const realRelay = process.env.TEST_TURN === "1";
if (realRelay) assert.ok(process.env.TURNIX_API_TOKEN);
let requests = 0,
  issued = 0;
const originalFetch = globalThis.fetch;
globalThis.fetch = async (url, options) => {
  const endpoint = new URL(url);
  if (endpoint.hostname.endsWith(".firebasedatabase.app")) {
    endpoint.protocol = "http:";
    endpoint.host = "127.0.0.1:9104";
    endpoint.searchParams.set("ns", "demo-reminimilitia-default-rtdb");
    return originalFetch(endpoint, options);
  }
  if (endpoint.hostname === "turnix.io" && realRelay)
    return originalFetch(endpoint, options);
  return new Response(null, { status: 429 });
};
if (!realRelay) process.env.TURNIX_API_TOKEN = "test-only";
const dir = "dist/client";
const online = readdirSync(dir + "/assets").find(
  (f) => f.startsWith("online-") && f.endsWith(".js"),
);
assert.ok(
  readFileSync(dir + "/assets/" + online, "utf8").includes("127.0.0.1:9105"),
);
const server = createServer(async (req, res) => {
  const path = new URL(req.url, "http://localhost").pathname;
  if (path === "/.netlify/functions/relay") {
    requests++;
    let body = "";
    for await (const chunk of req) body += chunk;
    const response = await relay(
      new Request("http://localhost" + path, {
        method: "POST",
        headers: req.headers,
        body,
      }),
      {},
    );
    if (response.ok) issued++;
    console.log("Relay request status", response.status);
    res.writeHead(response.status, Object.fromEntries(response.headers));
    res.end(await response.text());
    return;
  }
  const f = /^\/assets\/[\w.-]+$/.test(path) ? path : "/_shell.html";
  res.setHeader(
    "Content-Type",
    {
      ".js": "text/javascript",
      ".css": "text/css",
      ".html": "text/html",
      ".webp": "image/webp",
      ".woff2": "font/woff2",
      ".avif": "image/avif",
    }[extname(f)],
  );
  res.end(readFileSync(dir + f));
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const url = "http://127.0.0.1:" + server.address().port;
const b = await chromium.launch({
  args: [
    "--use-fake-device-for-media-stream",
    "--use-fake-ui-for-media-stream",
    "--disable-renderer-backgrounding",
    "--disable-background-timer-throttling",
  ],
  env: { ...process.env, TURNIX_API_TOKEN: "" },
});
async function open(path) {
  const p = await b.newPage({ serviceWorkers: "block" });
  await p.addInitScript(() => {
    window.packets = 0;
    const send = RTCDataChannel.prototype.send;
    RTCDataChannel.prototype.send = function (data) {
      if (data instanceof ArrayBuffer) window.packets++;
      return send.call(this, data);
    };
  });
  if (realRelay)
    await p.addInitScript(() => {
      localStorage.setItem(
        "skyfall.preferences.v1",
        JSON.stringify({ voice: true, openMic: true }),
      );
      window.probes = [];
      window.RTCPeerConnection = class extends RTCPeerConnection {
        constructor(config) {
          const fallback = config.iceServers.some((s) => s.credential);
          const probe = window.connection && !fallback;
          super({
            ...config,
            iceTransportPolicy: probe && window.probes.length ? "all" : "relay",
          });
          if (fallback) window.connection = this;
          if (probe) window.probes.push(this);
        }
      };
    });
  p.setDefaultTimeout(35000);
  p.on("pageerror", (e) => console.log(e.message));
  await p.route(/^https:\/\//, (r) => r.abort());
  await p.goto(url + path);
  return p;
}
try {
  const h = await open("/");
  await h.getByRole("button", { name: "Create room" }).click();
  await h.getByRole("button", { name: "Neon Harbor" }).click();
  await h.getByRole("button", { name: "10 min" }).click();
  await h.locator("form button.gold").click();
  const code = (await h.getByRole("button", { name: /Invite/ }).innerText())
    .trim()
    .slice(0, 5);
  const g = await open("/join/" + code + "?enemies=Off&map=skyfall&minutes=3");
  for (const text of ["Neon Harbor", "10 min", "Enemies · Normal"])
    await g.locator(".match-banner").getByText(text).waitFor();
  await h.getByText("Pilots 1/6").waitFor();
  const typed = await open("/");
  await typed.getByRole("button", { name: "Join room" }).click();
  await typed.locator("#code").fill(code);
  await typed.getByText("Enemies · Normal").waitFor();
  // Fail two attempts on the typed code, then only the first attempt on the link.
  for (const [page, failures] of [
    [typed, 2],
    [g, 1],
  ]) {
    await page.evaluate((count) => {
      const original = RTCPeerConnection.prototype.setRemoteDescription;
      window.attempts = 0;
      RTCPeerConnection.prototype.setRemoteDescription = function (sdp) {
        if (++window.attempts > count) return original.call(this, sdp);
        Object.defineProperty(this, "iceConnectionState", { value: "failed" });
        this.dispatchEvent(new Event("iceconnectionstatechange"));
        return new Promise(() => {});
      };
    }, failures);
    await page.locator("form button.gold").click();
    await page.getByText("Trying again…").waitFor();
    assert.equal(requests, page === typed ? 0 : 2);
    if (failures === 2) {
      await page.getByText(/Try another Wi-Fi/).waitFor();
      assert.equal(await page.locator("form button.gold").isEnabled(), true);
      assert.equal(await page.evaluate(() => window.attempts), 2);
      assert.equal(await page.locator("#code").inputValue(), code);
      if (realRelay)
        await h.evaluate(() => {
          window.connection = null;
          window.probes = [];
        });
    }
  }
  await g.getByRole("button", { name: "Ready", exact: true }).waitFor();
  assert.equal(await g.evaluate(() => window.attempts), 2);
  await h.getByText("Pilots 2/6").waitFor();
  assert.equal(requests, 4);
  if (realRelay) {
    assert.equal(issued, 4);
    for (const p of [h, g]) {
      assert.equal(
        await p.evaluate(async () => {
          const results = await window.connection.getStats();
          const transport = [...results.values()].find(
            (s) => s.type === "transport" && s.selectedCandidatePairId,
          );
          const pair = results.get(transport.selectedCandidatePairId);
          return results.get(pair.localCandidateId).candidateType;
        }),
        "relay",
      );
    }
    console.log("Both peers selected TURN candidates");
  }
  await g.getByRole("button", { name: "Ready", exact: true }).click();
  await h.getByRole("button", { name: "Start match" }).click();
  await g.locator(".arena canvas").first().waitFor();
  await g.keyboard.down("d");
  await g.waitForFunction(() => window.packets > 6);
  await g.keyboard.up("d");
  await h.waitForFunction(() => window.packets > 30);
  if (realRelay) {
    const peers = [g, h];
    for (const p of peers) {
      await p.keyboard.press("v");
      await p.locator('.voice-key[aria-pressed="true"]').waitFor();
    }
    async function audio(page, direct) {
      await page.waitForFunction(async (migrated) => {
        const pc = migrated ? window.probes.at(-1) : window.connection;
        const stats = Array.from((await pc.getStats()).values());
        return (
          stats.some(
            (s) =>
              s.type === "inbound-rtp" &&
              s.kind === "audio" &&
              s.packetsReceived > 5,
          ) &&
          stats.some(
            (s) =>
              s.type === "outbound-rtp" &&
              s.kind === "audio" &&
              s.packetsSent > 5,
          )
        );
      }, direct);
    }
    for (const p of peers) await audio(p, false);
    await h.waitForFunction(() => window.probes.length === 1);
    await h.waitForFunction(
      () => window.probes[0].connectionState === "closed",
    );
    assert.equal(
      await h.evaluate(() => window.connection.connectionState),
      "connected",
    );
    console.log("Scheduled failed probe retained the relay");
    const chat = async (page, text) => {
      await page.getByRole("button", { name: "Chat", exact: true }).click();
      await page.getByRole("textbox", { name: "Chat", exact: true }).fill(text);
      await page.getByRole("button", { name: "Send", exact: true }).click();
    };
    await chat(g, "before");
    await g.evaluate(() => window.dispatchEvent(new Event("online")));
    for (const p of peers) {
      await p.waitForFunction(
        () =>
          window.probes.length === 2 &&
          window.connection.connectionState === "closed",
      );
      await audio(p, true);
      assert.equal(
        await p.evaluate(async () => {
          const stats = await window.probes[1].getStats();
          const transport = [...stats.values()].find(
            (s) => s.type === "transport" && s.selectedCandidatePairId,
          );
          const pair = stats.get(transport.selectedCandidatePairId);
          return [pair.localCandidateId, pair.remoteCandidateId].every(
            (id) => stats.get(id).candidateType !== "relay",
          );
        }),
        true,
      );
      const prior = await p.evaluate(() => window.packets);
      await p.waitForFunction((n) => window.packets > n + 5, prior);
    }
    await chat(g, "after");
    await h.getByRole("button", { name: "Chat", exact: true }).click();
    for (const word of ["before", "after"])
      await h
        .locator(".chat")
        .getByText("Ace · " + word)
        .waitFor();
    assert.equal(requests, 4);
    console.log(
      "Direct route confirmed on both peers, binary traffic, chat and bidirectional audio passed",
    );
  }
  await h.close();
  await typed.locator(".match-banner").waitFor({ state: "detached" });
  console.log(
    "Emulated host creation, invite, typed code, guest join and removal passed",
  );
} finally {
  await b.close();
  server.close();
}
