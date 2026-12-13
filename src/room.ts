import { Voice } from "./voice";
import { DirectRoute, stun } from "./direct";
import { Frames, Inputs, protocol, unpack, unpackInput } from "./packets";
import { matchInfo, validCode, type MatchInfo } from "./invite";
import { activity, type Activity } from "./wildlife";
import { mapId, type MapId } from "./maps";
import type { Preferences } from "./preferences";
import { start, blank, tick, type Pilot, type State, type Input } from "./game";
export type Profile = Pick<Pilot, "name" | "skin">;
function localSignal() {
  return new WebSocket(
    (location.protocol === "https:" ? "wss://" : "ws://") +
      location.host +
      "/signal",
  );
}

export function watchRoom(code: string, show: (settings?: MatchInfo) => void) {
  if (!validCode(code)) return;
  if (import.meta.env.PROD) {
    const subscription = import("./online")
      .then(({ watchSettings }) => watchSettings(code, show))
      .catch(() => {
        show();
      });
    return () => {
      void subscription.then((stop) => stop?.());
    };
  }
  const socket = localSignal();
  socket.onopen = () => socket.send(JSON.stringify({ preview: true, code }));
  socket.onmessage = (e) => show(matchInfo(JSON.parse(e.data).settings));
  socket.onclose = () => show();
  return () => socket.close();
}
export class Room {
  id = -1;
  voice = new Voice();
  fps = 0;
  ping?: number;
  private measure = false;
  private pingAt = 0;
  configure(p: Preferences) {
    this.voice.configure(p);
    this.measure = p.ping;
    if (this.id > 0) this.send({ listen: p.voice });
  }
  code = "";
  pilots: Pilot[] = [];
  messages: string[] = [];
  state?: State;
  input = blank();
  private peers = new Map<number, RTCPeerConnection>();
  private links = new Map<number, RTCDataChannel>();
  private routes = new Map<number, DirectRoute>();
  private encoders = new Map<number, Frames>();
  private compact = false;
  private controls = new Inputs();
  private inputs: Record<number, Input> = {};
  private stamps: Record<number, number> = {};
  private socket?: WebSocket;
  private online?: import("./online").Online;
  private timer: number;
  private timeout?: number;
  private closed = false;
  private last = performance.now();
  private acc = 0;
  private frame = 0;
  // Sample the last two positions at display time, independent of host ticks and guest packet arrivals.
  private previous = new Map<number, { x: number; y: number }>();
  private sampleTime = 0;
  private sampleInterval = 1000 / 60;
  private remember(nextTime: number) {
    this.previous.clear();
    for (const p of this.state?.players ?? [])
      if (!p.wait) this.previous.set(p.id, { x: p.x, y: p.y });
    for (const e of this.state?.wildlife?.enemies ?? [])
      this.previous.set(-e.id, { x: e.x, y: e.y });
    if (this.id)
      this.sampleInterval = Math.max(
        16,
        Math.min(90, nextTime - this.sampleTime),
      );
    this.sampleTime = nextTime;
  }
  displayPlayers(now: number) {
    return this.interpolate(this.state!.players, now, false);
  }
  displayEnemies(now: number) {
    return this.interpolate(this.state!.wildlife?.enemies ?? [], now, true);
  }
  private interpolate<
    T extends { id: number; x: number; y: number; wait?: number },
  >(actors: T[], now: number, enemies: boolean) {
    const t = Math.max(
      0,
      Math.min(1, (now - this.sampleTime) / this.sampleInterval),
    );
    return actors.map((p) => {
      const old = this.previous.get(enemies ? -p.id : p.id);
      if (!old || p.wait || Math.abs(old.x - p.x) + Math.abs(old.y - p.y) > 120)
        return p;
      return {
        ...p,
        x: old.x + (p.x - old.x) * t,
        y: old.y + (p.y - old.y) * t,
      };
    });
  }
  constructor(
    public profile: Profile,
    public minutes: number,
    code: string,
    private render: () => void,
    private fail: (s: string, retryable: boolean) => void,
    public map: MapId = "skyfall",
    public mode: Activity = "Normal",
    private progress: (label: string) => void = () => {},
    retry = false,
  ) {
    const settings = { map, minutes, mode };
    if (import.meta.env.PROD) {
      void import("./online")
        .then(({ Online }) => {
          if (this.closed) return;
          this.online = new Online(
            (m) => this.accept(m),
            (msg) => this.error(msg),
          );
          return this.online.open(code, settings, retry);
        })
        .catch(() =>
          this.error("Can’t connect. Check your internet and try again."),
        );
    } else {
      this.socket = localSignal();
      this.socket.onopen = () =>
        this.signal(code ? { code } : { create: true, settings });
      this.socket.onmessage = (e) =>
        this.accept(JSON.parse(e.data)).catch(() =>
          this.error("Connection failed"),
        );
      this.socket.onclose = (e) =>
        this.error(e.reason || "Connection lost. Please try again.");
    }
    this.timer = window.setInterval(() => this.loop(), 16);
    this.deadline(
      "Room service unavailable. Check your internet and try again.",
      15000,
    );
  }
  private deadline(message: string, ms: number, retryable = false) {
    clearTimeout(this.timeout);
    this.timeout = window.setTimeout(() => this.error(message, retryable), ms);
  }
  private peerFailed() {
    if (this.pilots.length) this.error("Host connection lost");
    else
      this.error(
        "Can’t reach the host. Try another Wi-Fi or mobile network.",
        true,
      );
  }
  private error(msg: string, retryable = false) {
    if (!this.closed) {
      this.close();
      this.fail(msg, retryable);
    }
  }
  private signal(m: object) {
    if (this.socket?.readyState === 1) this.socket.send(JSON.stringify(m));
  }
  private async describe(id: number, pc: RTCPeerConnection) {
    await pc.setLocalDescription();
    if (!this.online) return this.signal({ to: id, sdp: pc.localDescription });
    if (pc.iceGatheringState !== "complete")
      await new Promise<void>((resolve) => {
        const finish = () => {
          clearTimeout(timer);
          pc.onicegatheringstatechange = null;
          resolve();
        };
        // Firebase carries one description per side. Include slow mobile candidates.
        const timer = setTimeout(finish, 6000);
        pc.onicegatheringstatechange = () => {
          if (pc.iceGatheringState === "complete") finish();
        };
      });
    if (this.peers.get(id) === pc && pc.localDescription)
      await this.online.send(id, pc.localDescription.sdp);
  }
  private async accept(m: any) {
    if (this.closed) return;
    if (m.id !== undefined) {
      this.id = m.id;
      this.code = m.code;
      if (!this.id) {
        clearTimeout(this.timeout);
        this.pilots = [{ ...this.profile, id: 0, ready: true }];
        this.render();
      } else {
        this.progress("Waiting for host…");
        this.deadline(
          "Host didn’t respond. Ask them to keep the lobby open.",
          16500,
          true,
        );
      }
      return;
    }
    if (m.left) {
      this.remove(m.left);
      return;
    }
    const id = m.join ?? m.from;
    let pc = this.peers.get(id);
    if (!pc) {
      pc = new RTCPeerConnection(
        this.online
          ? {
              iceServers: [...stun, ...(m.servers ?? [])],
            }
          : undefined,
      );
      this.watch(id, pc);
      const peer = pc;
      if (!this.online)
        pc.onicecandidate = (e) => {
          if (e.candidate) this.signal({ to: id, ice: e.candidate });
        };
      pc.ontrack = (e) => {
        if (this.peers.get(id) === peer) this.voice.receive(id, e);
      };
      pc.ondatachannel = (e) => {
        if (this.peers.get(id) === peer) this.bind(id, e.channel);
      };
      if (m.join) {
        pc.addTransceiver("audio", { direction: "sendrecv" });
        this.bind(id, pc.createDataChannel("room"));
        await this.describe(id, pc);
      }
    }
    if (m.sdp) {
      if (this.id) {
        this.progress("Connecting to host…");
        clearTimeout(this.timeout);
        this.timeout = window.setTimeout(() => this.peerFailed(), 18000);
      }
      await pc.setRemoteDescription(m.sdp);
      if (m.sdp.type === "offer") {
        for (const t of pc.getTransceivers())
          if (t.receiver.track.kind === "audio") t.direction = "sendrecv";
        await this.describe(id, pc);
      }
    }
    if (m.ice) await pc.addIceCandidate(m.ice);
  }
  private watch(id: number, peer: RTCPeerConnection) {
    this.peers.set(id, peer);
    peer.oniceconnectionstatechange = peer.onconnectionstatechange = () => {
      if (
        (peer.connectionState === "failed" ||
          peer.iceConnectionState === "failed") &&
        this.peers.get(id) === peer
      ) {
        if (this.id) this.peerFailed();
        else this.remove(id);
      }
    };
  }
  private monitor(id: number, ch: RTCDataChannel) {
    if (!this.online || this.routes.has(id)) return;
    const route = new DirectRoute(
      this.id === 0,
      this.peers.get(id)!,
      ch,
      (direct) => {
        this.links.set(id, direct);
        // A timed-out handoff may have advanced the sender's baseline.
        if (direct === ch && ch.readyState === "open") {
          if (this.encoders.has(id)) this.encoders.set(id, new Frames());
          this.sync(!this.state);
          if (this.state?.over) ch.send(JSON.stringify({ state: this.state }));
        }
      },
      (peer, direct, audio) => {
        this.routes.delete(id);
        this.watch(id, peer);
        this.bind(id, direct, true);
        this.voice.receive(id, audio);
      },
    );
    this.routes.set(id, route);
  }
  private bind(id: number, ch: RTCDataChannel, migrated = false) {
    const source = this.peers.get(id);
    ch.binaryType = "arraybuffer";
    this.links.set(id, ch);
    const greet = () => {
      ch.onopen = null;
      if (this.id && this.links.get(id) === ch) {
        this.progress("Joining lobby…");
        this.deadline(
          "Host didn’t confirm your seat. Try joining again.",
          6000,
          true,
        );
        this.send({
          hello: this.profile,
          listen: this.voice.enabled,
          protocol,
          migration: 1,
        });
      }
    };
    if (migrated) ch.onopen = null;
    else if (ch.readyState === "open") greet();
    else ch.onopen = greet;
    ch.onclose = () => {
      if (this.links.get(id) === ch) {
        if (this.id) this.peerFailed();
        else this.remove(id);
      }
    };
    ch.onmessage = (e) => {
      if (this.peers.get(id) !== source) return;
      try {
        const m =
          typeof e.data === "string"
            ? JSON.parse(e.data)
            : this.id
              ? { state: unpack(e.data, this.state) }
              : { input: unpackInput(e.data) };
        if (m.route) {
          this.routes.get(id)?.receive(m.route);
          return;
        }
        if (this.id) {
          if (Number.isFinite(m.pong)) {
            this.ping = Math.round(performance.now() - m.pong);
            return;
          }
          if (m.error) return this.error(m.error);
          if (m.pilots) {
            if (!migrated && m.migration === 1) this.monitor(id, ch);
            this.compact = m.protocol === protocol;
            clearTimeout(this.timeout);
            this.pilots = m.pilots;
            this.minutes = m.minutes;
            this.map = mapId(m.map);
            this.mode = Object.hasOwn(activity, m.mode) ? m.mode : "Off";
            this.messages = m.messages;
            if (m.reset) this.state = undefined;
          }
          if (m.state) {
            this.remember(performance.now());
            this.state = m.state;
          }
          this.render();
          return;
        }
        if (Number.isFinite(m.ping)) {
          this.links.get(id)?.send(JSON.stringify({ pong: m.ping }));
          return;
        }
        if (typeof m.listen === "boolean") this.voice.listen(id, m.listen);
        if (m.hello && !this.pilots.some((p) => p.id === id)) {
          if (this.preview) {
            this.reset();
          } else if (this.state) {
            ch.send(JSON.stringify({ error: "Match already started" }));
            return;
          }
          if (m.protocol === protocol) this.encoders.set(id, new Frames());
          if (m.migration === 1) this.monitor(id, ch);
          this.pilots.push({
            id,
            name: String(m.hello.name).slice(0, 14),
            skin: Number(m.hello.skin) & 7,
            ready: false,
          });
          this.sync();
          return;
        }
        const p = this.pilots.find((p) => p.id === id);
        if (!p) return;
        if (m.ready !== undefined && !this.state) {
          p.ready = !!m.ready;
          this.sync();
        }
        if (typeof m.chat === "string") this.post(p, m.chat);
        const i = m.input;
        if (i && Number.isFinite(i.x) && Number.isFinite(i.a)) {
          this.inputs[id] = {
            x: Math.max(-1, Math.min(1, i.x)),
            a: i.a,
            up: !!i.up,
            fire: !!i.fire,
            swap: !!i.swap || !!this.inputs[id]?.swap,
            toss: !!i.toss || !!this.inputs[id]?.toss,
            reload: !!i.reload || !!this.inputs[id]?.reload,
            down: !!i.down,
          };
          this.stamps[id] = performance.now();
        }
      } catch {
        ch.close();
      }
    };
  }
  private remove(id: number) {
    this.routes.get(id)?.close();
    this.routes.delete(id);
    this.encoders.delete(id);
    this.voice.remove(id);
    this.links.delete(id);
    this.peers.get(id)?.close();
    this.peers.delete(id);
    delete this.inputs[id];
    this.pilots = this.pilots.filter((p) => p.id !== id);
    if (this.state && !this.preview) {
      this.state.players = this.state.players.filter((p) => p.id !== id);
      this.state.orbs = this.state.orbs.filter((o) => o.from !== id);
      this.state.shots = this.state.shots.filter((b) => b.from !== id);
      if (this.pilots.length < 2) {
        this.reset();
        return;
      }
    }
    this.sync();
  }
  private send(m: object) {
    const str = JSON.stringify(m, (_, v) =>
      typeof v === "number" ? Math.round(v * 100) / 100 : v,
    );
    for (const [id, ch] of this.links)
      if (
        (this.id || this.pilots.some((p) => p.id === id)) &&
        ch.readyState === "open"
      )
        ch.send(str);
  }
  private sync(reset = false) {
    this.send({
      protocol,
      migration: 1,
      pilots: this.pilots,
      minutes: this.minutes,
      map: this.map,
      mode: this.mode,
      messages: this.messages,
      reset,
    });
    this.render();
  }
  private post(p: Pilot, text: string) {
    this.messages = [
      ...this.messages,
      p.name + " · " + text.slice(0, 150),
    ].slice(-30);
    this.sync();
  }
  chat(text: string) {
    if (text.trim()) {
      if (this.id) this.send({ chat: text.trim() });
      else this.post(this.pilots[0], text.trim());
    }
  }
  ready() {
    this.send({ ready: !this.pilots.find((p) => p.id === this.id)?.ready });
  }
  reset() {
    if (this.id) return;
    this.preview = false;
    this.state = undefined;
    this.pilots.forEach((p) => (p.ready = p.id === 0));
    this.sync(true);
  }
  preview = false;
  tryControls() {
    if (this.id !== 0 || this.pilots.length !== 1) return;
    this.previous.clear();
    this.acc = 0;
    this.preview = true;
    this.state = start(this.pilots, 1, undefined, this.map, this.mode);
    this.last = performance.now();
    this.render();
  }
  play() {
    if (this.id || this.pilots.length < 2 || !this.pilots.every((p) => p.ready))
      return;
    this.previous.clear();
    for (const id of this.encoders.keys()) this.encoders.set(id, new Frames());
    this.state = start(
      this.pilots,
      this.minutes,
      undefined,
      this.map,
      this.mode,
    );
    this.last = performance.now();
    this.acc = 0;
    this.render();
  }
  private loop() {
    if (!this.state || this.state.over) return;
    const now = performance.now();
    if (this.id) {
      if (this.measure && now - this.pingAt > 2000) {
        this.pingAt = now;
        this.send({ ping: now });
      }
      if (++this.frame % 2 === 0) {
        const ch = this.links.get(0);
        if (ch?.readyState !== "open") return;
        if (
          ch.bufferedAmount > 4096 &&
          !(this.input.reload || this.input.swap || this.input.toss)
        )
          return;
        if (this.compact) {
          const packet = this.controls.next(this.input, now);
          if (packet) ch.send(packet);
        } else this.send({ input: this.input });
        this.input.toss = this.input.swap = this.input.reload = false;
      }
      return;
    }
    this.inputs[0] = this.input;
    for (const p of this.pilots)
      if (p.id && now - this.stamps[p.id] > 500) delete this.inputs[p.id];
    this.acc += Math.min(0.25, (now - this.last) / 1000);
    this.last = now;
    while (this.acc >= 1 / 60) {
      this.remember(now - (this.acc - 1 / 60) * 1000);
      tick(this.state, this.inputs, 1 / 60);
      for (const input of Object.values(this.inputs))
        input.toss = input.swap = input.reload = false;
      this.acc -= 1 / 60;
    }
    if (this.state.over && this.preview) {
      this.preview = false;
      this.reset();
      return;
    }
    if (++this.frame % 3 === 0 || this.state.over) {
      let legacy: string | undefined;
      for (const [id, ch] of this.links) {
        if (ch.readyState !== "open" || !this.pilots.some((p) => p.id === id))
          continue;
        // Skip before encoding so slow peers keep their own correct baseline.
        if (
          !this.state.over &&
          (ch.bufferedAmount > 16000 ||
            (ch.bufferedAmount > 4096 && this.frame % 6))
        )
          continue;
        const encoder = this.encoders.get(id);
        if (encoder) ch.send(encoder.pack(this.state));
        else
          ch.send(
            (legacy ??= JSON.stringify({ state: this.state }, (_, v) =>
              typeof v === "number" ? Math.round(v * 100) / 100 : v,
            )),
          );
      }
      this.render();
    }
  }
  close() {
    this.closed = true;
    this.voice.close();
    clearTimeout(this.timeout);
    clearInterval(this.timer);
    this.socket?.close();
    this.online?.close();
    for (const route of this.routes.values()) route.close();
    this.routes.clear();
    this.links.clear();
    for (const p of this.peers.values()) p.close();
    this.peers.clear();
  }
}
