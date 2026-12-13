import { initializeApp } from "firebase/app";
import { matchInfo, type MatchInfo } from "./invite";
import {
  connectAuthEmulator,
  initializeAuth,
  inMemoryPersistence,
  signInAnonymously,
} from "firebase/auth";
import {
  connectDatabaseEmulator,
  getDatabase,
  ref,
  child,
  set,
  get,
  onValue,
  onDisconnect,
  remove,
  type DatabaseReference,
} from "firebase/database";

const app = initializeApp({
  apiKey: "AIzaSyCp2-RvYSE4yE4gX7yV26W0S5z6qZ587SA",
  databaseURL:
    "https://reminimilitia-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "reminimilitia",
  appId: "1:398090801885:web:16c95d6f3c5b3be3820134",
});
const auth = initializeAuth(app, { persistence: inMemoryPersistence });
const emulated = import.meta.env.VITE_ROOM_EMULATOR === "1";
const db = emulated
  ? getDatabase(app, "https://demo-reminimilitia-default-rtdb.firebaseio.com")
  : getDatabase(app);
if (emulated) {
  connectAuthEmulator(auth, "http://127.0.0.1:9105");
  connectDatabaseEmulator(db, "127.0.0.1", 9104);
}
const randomCode = () =>
  Array.from(
    crypto.getRandomValues(new Uint8Array(5)),
    (n) => "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[n % 32],
  ).join("");

let login: Promise<string> | undefined;
// A retry can reuse the same seat. Finish cancelling the previous disconnect
// handler before registering its replacement on this Firebase connection.
let release = Promise.resolve();
function identity() {
  return (login ??= signInAnonymously(auth)
    .then((result) => result.user.uid)
    .catch((error) => {
      login = undefined;
      throw error;
    }));
}

export async function watchSettings(
  code: string,
  show: (info?: MatchInfo) => void,
) {
  await identity();
  return onValue(
    ref(db, "rooms/" + code + "/settings"),
    (snapshot) => show(matchInfo(snapshot.val())),
    () => show(),
  );
}

async function relayServers(
  code: string,
  seat: number,
): Promise<RTCIceServer[]> {
  try {
    const token = await auth.currentUser?.getIdToken();
    if (!token) return [];
    const response = await fetch("/.netlify/functions/relay", {
      method: "POST",
      headers: {
        Authorization: "Bearer " + token,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ code, seat }),
      signal: AbortSignal.timeout(5000),
      redirect: "error",
    });
    if (response.ok) {
      const { iceServers } = await response.json();
      if (Array.isArray(iceServers)) return iceServers;
    }
  } catch {
    // Direct ICE still works if the relay is offline or out of quota.
  }
  return [];
}

export class Online {
  private owned?: DatabaseReference;
  private stop: (() => void)[] = [];
  private closed = false;
  private members = new Map<number, string>();
  private answered = new Set<number>();
  constructor(
    private receive: (m: object) => Promise<void>,
    private fail: (msg: string) => void,
  ) {}
  async open(invite: string, settings: MatchInfo, retry = false) {
    const uid = await identity();
    await release;
    if (this.closed) return;
    const code = invite || randomCode(),
      room = ref(db, "rooms/" + code),
      seats = child(room, "seats");
    let id = 0;
    if (invite) {
      const host = child(room, "host");
      const owner = (await get(host)).val();
      if (!owner) return this.fail("Room not found");
      for (id = 1; id <= 5; id++) {
        const slot = child(seats, String(id));
        if (this.closed) return;
        if ((await get(child(slot, "uid"))).exists()) continue;
        if (this.closed) return;
        try {
          await set(slot, { uid });
          this.owned = slot;
          break;
        } catch (e) {
          if (!String(e).toLowerCase().includes("permission")) throw e;
        }
      }
      if (!this.owned) return this.fail("Room is full");
      this.stop.push(
        onValue(host, (s) => {
          if (s.val() !== owner) this.fail("Host disconnected");
        }),
      );
    } else {
      await set(room, { host: uid, settings });
      this.owned = room;
    }
    const owned = this.owned;
    if (this.closed) {
      this.cleanup(owned);
      return;
    }
    await onDisconnect(owned).remove();
    if (this.closed) return;
    await this.receive({ id, code });
    const lost = () => this.fail("Room disconnected");
    if (id) {
      let accepted = false;
      this.stop.push(
        onValue(
          owned,
          (s) => {
            if (!accepted && s.child("offer").exists()) {
              accepted = true;
              const offer = s.child("offer").val();
              void (async () =>
                this.receive({
                  from: 0,
                  servers: retry ? await relayServers(code, id) : [],
                  sdp: { type: "offer", sdp: offer },
                }))().catch(lost);
            }
          },
          lost,
        ),
      );
    } else {
      // The guest retains its anonymous identity when reclaiming a seat.
      const recent = new Map<string, number>();
      const attempts = new Map<number, symbol>();
      this.stop.push(
        onValue(
          seats,
          (s) => {
            for (let i = 1; i <= 5; i++) {
              const slot = s.child(String(i)),
                user = slot.child("uid").val();
              if (this.members.has(i) && this.members.get(i) !== user) {
                this.members.delete(i);
                attempts.delete(i);
                this.answered.delete(i);
                void this.receive({ left: i });
              }
              if (!user) continue;
              const drop = () => {
                if (this.members.get(i) === user)
                  void this.receive({ left: i });
              };
              if (!this.members.has(i)) {
                this.members.set(i, user);
                const now = Date.now();
                for (const [uid, time] of recent)
                  if (now - time > 90000) recent.delete(uid);
                const returning = recent.has(user);
                recent.set(user, now);
                const attempt = Symbol();
                attempts.set(i, attempt);
                void (async () => {
                  const servers = returning ? await relayServers(code, i) : [];
                  if (!this.closed && attempts.get(i) === attempt)
                    await this.receive({ join: i, servers });
                })().catch(() => {
                  if (attempts.get(i) === attempt) drop();
                });
              }
              if (slot.child("answer").exists() && !this.answered.has(i)) {
                this.answered.add(i);
                this.receive({
                  from: i,
                  sdp: { type: "answer", sdp: slot.child("answer").val() },
                }).catch(drop);
              }
            }
          },
          lost,
        ),
      );
    }
  }
  async send(id: number, sdp: string) {
    if (this.owned && !this.closed)
      await set(
        child(this.owned, id ? "seats/" + id + "/offer" : "answer"),
        sdp,
      );
  }
  private cleanup(r: DatabaseReference) {
    this.stop.splice(0).forEach((fn) => fn());
    release = remove(r)
      .then(() => onDisconnect(r).cancel())
      .catch(() => {});
  }
  close() {
    this.closed = true;
    if (this.owned) this.cleanup(this.owned);
  }
}
