import { test } from "node:test";
import assert from "node:assert/strict";
import { Frames, Inputs, unpack, unpackInput } from "../src/packets.ts";
import { start, blank } from "../src/game.ts";
import relay from "../netlify/functions/relay.mjs";

test("Independent baselines survive skipped sends, optional item changes and round end", () => {
  const s = start([{ id: 0, skin: 2, name: "Pilot 🌎", ready: true }], 3, 42);
  const a = new Frames(),
    b = new Frames();
  let fast = unpack(a.pack(s)),
    slow = unpack(b.pack(s));
  const old = slow.players[0].x;
  s.players[0].x += 11;
  s.drops[0].expires = 5;
  fast = unpack(a.pack(s), fast);
  assert.equal(fast.drops[0].expires, 5);
  delete s.drops[0].expires;
  delete s.drops[0].model;
  s.players[0].x += 10;
  s.drops.pop();
  fast = unpack(a.pack(s), fast);
  assert.equal(slow.players[0].x, old);
  slow = unpack(b.pack(s), slow);
  assert.deepEqual(fast, slow);
  assert.equal(slow.players[0].x, old + 21);
  assert.equal(fast.drops[0].expires, undefined);
  assert.equal(fast.drops[0].model, undefined);
  s.over = true;
  assert.equal(unpack(a.pack(s)).over, true);
});
test("Inputs refresh before expiry and repeated actions are sent immediately", () => {
  const stream = new Inputs(),
    i = { ...blank(), a: -2.16, up: true, x: -0.7 };
  assert.deepEqual(unpackInput(stream.next(i, 0)), i);
  assert.equal(stream.next(i, 80), undefined);
  assert.ok(stream.next(i, 190));
  i.toss = true;
  assert.ok(stream.next(i, 222));
  assert.deepEqual(unpackInput(stream.next(i, 254)), i);
});
test("Relay credentials require a valid occupied seat and stay uncached", async (t) => {
  const prev = process.env.TURNIX_API_TOKEN;
  t.after(() => {
    if (prev === undefined) delete process.env.TURNIX_API_TOKEN;
    else process.env.TURNIX_API_TOKEN = prev;
  });
  process.env.TURNIX_API_TOKEN = "test-only";
  const request = (seat = 1, auth = "Bearer " + "x".repeat(32)) =>
    relay(
      new Request("https://example.org", {
        method: "POST",
        headers: { Authorization: auth },
        body: JSON.stringify({ code: "ABCDE", seat }),
      }),
      {},
    );
  const calls = t.mock.method(
    globalThis,
    "fetch",
    async () => new Response(null, { status: 403 }),
  );
  assert.equal((await request(1, "")).status, 401);
  assert.equal((await request(7)).status, 400);
  assert.equal(calls.mock.callCount(), 0);
  assert.equal((await request()).status, 403);
  assert.equal(calls.mock.callCount(), 1);
  calls.mock.mockImplementation(async (url) =>
    url instanceof URL
      ? Response.json({ uid: "test" })
      : Response.json({
          iceServers: [
            {
              username: "temp",
              credential: "short-lived",
              urls: [
                "turn:eu-central.turnix.io:3478?transport=udp",
                "turn:other.invalid:80",
              ],
            },
          ],
        }),
  );
  const response = await request();
  assert.equal(response.status, 200);
  assert.match(response.headers.get("cache-control"), /no-store/);
  const body = await response.json();
  assert.deepEqual(body.iceServers[0].urls, [
    "turn:eu-central.turnix.io:3478?transport=udp",
  ]);
  assert.ok(!JSON.stringify(body).includes("test-only"));
});

import { DirectRoute, relayed } from "../src/direct.ts";
const mockPeer = (remote) =>
  Object.assign(new EventTarget(), {
    getStats: async () =>
      new Map([
        ["stats", { type: "transport", selectedCandidatePairId: "pair" }],
        [
          "pair",
          {
            type: "candidate-pair",
            localCandidateId: "a",
            remoteCandidateId: "b",
          },
        ],
        ["a", { candidateType: "host" }],
        ["b", { candidateType: remote }],
        ["unused", { candidateType: "relay" }],
      ]),
  });
test("Only the selected route triggers relay migration", async () => {
  assert.equal(await relayed(mockPeer("srflx")), false);
  assert.equal(await relayed(mockPeer("relay")), true);
});
test("Blocked direct attempts back off, stop on leave and never use TURN", async (t) => {
  const timers = [];
  let now = 0,
    attempts = 0;
  const flush = () => new Promise((resolve) => setImmediate(resolve));
  globalThis.window = Object.assign(new EventTarget(), {
    setTimeout(fn, delay) {
      timers.push({ fn, delay });
      return timers.length;
    },
  });
  globalThis.RTCPeerConnection = class {
    constructor({ iceServers }) {
      attempts++;
      for (const server of iceServers) assert.match(server.urls, /^stun:/);
      throw new Error("probe blocked");
    }
  };
  t.mock.method(performance, "now", () => now);
  t.after(() => {
    delete globalThis.window;
    delete globalThis.RTCPeerConnection;
  });
  const host = new DirectRoute(
    true,
    mockPeer("relay"),
    {},
    assert.fail,
    assert.fail,
  );
  await flush();
  for (const ms of [30000, 60000, 120000, 300000, 300000]) {
    const next = timers.shift();
    assert.equal(next.delay, ms);
    now += ms;
    next.fn();
    await flush();
  }
  assert.equal(attempts, 5);
  now += 4000;
  window.dispatchEvent(new Event("online"));
  await flush();
  assert.equal(attempts, 6);
  host.close();
  now += 4000;
  window.dispatchEvent(new Event("online"));
  timers.forEach((t) => t.fn());
  await flush();
  assert.equal(attempts, 6);
});
