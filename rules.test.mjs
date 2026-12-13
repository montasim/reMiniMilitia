import {
  initializeTestEnvironment,
  assertFails,
  assertSucceeds,
} from "@firebase/rules-unit-testing";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
const t = await initializeTestEnvironment({
  projectId: "demo-reminimilitia",
  database: {
    host: "127.0.0.1",
    port: 9104,
    rules: readFileSync("database.rules.json", "utf8"),
  },
});
try {
  await t.clearDatabase();
  const db = (uid) => t.authenticatedContext(uid).database().ref("rooms/AB234");
  const h = db("host"),
    g = db("guest"),
    other = db("other"),
    seat = "seats/1";
  await assertFails(
    t.unauthenticatedContext().database().ref("rooms/AB234/host").once("value"),
  );
  await assertFails(h.parent.once("value"));
  await assertFails(g.set({ host: "host" }));
  const settings = { map: "harbor", minutes: 10, mode: "High" };
  for (const invalid of [
    { map: "skyfall" },
    { ...settings, minutes: 7 },
    { ...settings, map: "unknown" },
    { ...settings, mode: "unknown" },
    { ...settings, extra: true },
  ])
    await assertFails(h.set({ host: "host", settings: invalid }));
  await assertSucceeds(h.set({ host: "host", settings }));
  await assertFails(
    t
      .unauthenticatedContext()
      .database()
      .ref("rooms/AB234/settings")
      .once("value"),
  );
  assert.deepEqual(
    (await assertSucceeds(g.child("settings").once("value"))).val(),
    settings,
  );
  await assertFails(g.once("value"));
  await assertFails(g.child("settings/mode").set("Low"));
  await assertFails(h.child("settings/minutes").set(3));
  await assertFails(other.set({ host: "other" }));
  await assertSucceeds(g.child("host").once("value"));
  await assertFails(g.child(seat).set({ uid: "guest", offer: "forged" }));
  await assertSucceeds(g.child(seat).set({ uid: "guest" }));
  await assertFails(other.child(seat).set({ uid: "other" }));
  await assertFails(g.child("seats/2").set({ uid: "guest" }));
  await assertFails(other.child("seats/6").set({ uid: "other" }));
  await assertFails(g.child(seat + "/offer").set("test"));
  await assertSucceeds(h.child(seat + "/offer").set("test"));
  await assertFails(other.child(seat + "/offer").once("value"));
  await assertSucceeds(g.child(seat + "/offer").once("value"));
  await assertFails(other.child(seat + "/answer").set("test"));
  await assertSucceeds(g.child(seat + "/answer").set("test"));
  await assertSucceeds(h.child("seats").once("value"));
  await assertFails(g.remove());
  await assertFails(other.child(seat).remove());
  await assertSucceeds(g.child(seat).remove());
  await assertSucceeds(h.remove());
  assert.equal((await g.child("settings").once("value")).exists(), false);
  console.log("Rules passed");
} finally {
  await t.cleanup();
}
