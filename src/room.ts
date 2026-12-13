import { start, blank, tick, type Pilot, type State, type Input } from "./game";
export type Profile = Pick<Pilot, "name" | "skin">;
export class Room {
  id = -1;
  code = "";
  pilots: Pilot[] = [];
  messages: string[] = [];
  state?: State;
  input = blank();
  private peers = new Map<number, RTCPeerConnection>();
  private links = new Map<number, RTCDataChannel>();
  private inputs: Record<number, Input> = {};
  private stamps: Record<number, number> = {};
  private socket: WebSocket;
  private timer: number;
  private timeout: number;
  private closed = false;
  private last = performance.now();
  private acc = 0;
  private frame = 0;
  constructor(
    public profile: Profile,
    public minutes: number,
    code: string,
    private render: () => void,
    private fail: (s: string) => void,
  ) {
    this.socket = new WebSocket(
      (location.protocol === "https:" ? "wss://" : "ws://") +
        location.host +
        "/signal",
    );
    this.socket.onopen = () => this.signal({ create: !code, code });
    this.socket.onmessage = (e) =>
      this.accept(JSON.parse(e.data)).catch(() =>
        this.error("Connection failed"),
      );
    this.socket.onclose = (e) =>
      this.error(e.reason || "Local room server unavailable");
    this.timer = window.setInterval(() => this.loop(), 16);
    this.timeout = window.setTimeout(
      () => this.error("Could not connect to host"),
      12000,
    );
  }
  private error(msg: string) {
    if (!this.closed) {
      this.close();
      this.fail(msg);
    }
  }
  private signal(m: object) {
    if (this.socket.readyState === 1) this.socket.send(JSON.stringify(m));
  }
  private async accept(m: any) {
    if (m.id !== undefined) {
      this.id = m.id;
      this.code = m.code;
      if (!this.id) {
        clearTimeout(this.timeout);
        this.pilots = [{ ...this.profile, id: 0, ready: true }];
        this.render();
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
      pc = new RTCPeerConnection();
      this.peers.set(id, pc);
      const peer = pc;
      pc.onicecandidate = (e) => {
        if (e.candidate) this.signal({ to: id, ice: e.candidate });
      };
      pc.ondatachannel = (e) => this.bind(id, e.channel);
      pc.onconnectionstatechange = () => {
        if (peer.connectionState === "failed" && this.peers.get(id) === peer) {
          if (this.id) this.error("Host connection lost");
          else this.remove(id);
        }
      };
      if (m.join) {
        this.bind(id, pc.createDataChannel("room"));
        await pc.setLocalDescription();
        this.signal({ to: id, sdp: pc.localDescription });
      }
    }
    if (m.sdp) {
      await pc.setRemoteDescription(m.sdp);
      if (m.sdp.type === "offer") {
        await pc.setLocalDescription();
        this.signal({ to: id, sdp: pc.localDescription });
      }
    }
    if (m.ice) await pc.addIceCandidate(m.ice);
  }
  private bind(id: number, ch: RTCDataChannel) {
    this.links.set(id, ch);
    ch.onopen = () => {
      if (this.id) this.send({ hello: this.profile });
    };
    ch.onclose = () => {
      if (this.links.get(id) === ch) {
        if (this.id) this.error("Host disconnected");
        else this.remove(id);
      }
    };
    ch.onmessage = (e) => {
      try {
        const m = JSON.parse(e.data);
        if (this.id) {
          if (m.error) return this.error(m.error);
          if (m.pilots) {
            clearTimeout(this.timeout);
            this.pilots = m.pilots;
            this.minutes = m.minutes;
            this.messages = m.messages;
            if (m.reset) this.state = undefined;
          }
          if (m.state) this.state = m.state;
          this.render();
          return;
        }
        if (m.hello && !this.pilots.some((p) => p.id === id)) {
          if (this.preview) {
            this.reset();
          } else if (this.state) {
            ch.send(JSON.stringify({ error: "Match already started" }));
            return;
          }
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
            x: i.x,
            a: i.a,
            up: !!i.up,
            fire: !!i.fire,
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
    this.links.delete(id);
    this.peers.get(id)?.close();
    this.peers.delete(id);
    delete this.inputs[id];
    this.pilots = this.pilots.filter((p) => p.id !== id);
    if (this.state && !this.preview) {
      this.state.players = this.state.players.filter((p) => p.id !== id);
      this.state.shots = this.state.shots.filter((b) => b.from !== id);
      if (this.pilots.length < 2) {
        this.reset();
        return;
      }
    }
    this.sync();
  }
  private send(m: object, frame = false) {
    const str = JSON.stringify(m, (_, v) =>
      typeof v === "number" ? Math.round(v * 100) / 100 : v,
    );
    for (const [id, ch] of this.links)
      if (
        (this.id || this.pilots.some((p) => p.id === id)) &&
        ch.readyState === "open" &&
        (!frame || ch.bufferedAmount < 32000)
      )
        ch.send(str);
  }
  private sync(reset = false) {
    this.send({
      pilots: this.pilots,
      minutes: this.minutes,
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
    this.preview = true;
    this.state = start(this.pilots, 1);
    this.last = performance.now();
    this.render();
  }
  play() {
    if (this.id || this.pilots.length < 2 || !this.pilots.every((p) => p.ready))
      return;
    this.state = start(this.pilots, this.minutes);
    this.last = performance.now();
    this.acc = 0;
    this.render();
  }
  private loop() {
    if (!this.state || this.state.over) return;
    const now = performance.now();
    if (this.id) {
      if (++this.frame % 2 === 0) this.send({ input: this.input }, true);
      return;
    }
    this.inputs[0] = this.input;
    for (const p of this.pilots)
      if (p.id && now - this.stamps[p.id] > 500) delete this.inputs[p.id];
    this.acc += Math.min(0.25, (now - this.last) / 1000);
    this.last = now;
    while (this.acc >= 1 / 60) {
      tick(this.state, this.inputs, 1 / 60);
      this.acc -= 1 / 60;
    }
    if (this.state.over && this.preview) {
      this.preview = false;
      this.reset();
      return;
    }
    if (++this.frame % 3 === 0 || this.state.over) {
      this.send({ state: this.state }, !this.state.over);
      this.render();
    }
  }
  close() {
    this.closed = true;
    clearTimeout(this.timeout);
    clearInterval(this.timer);
    this.socket.close();
    this.links.clear();
    for (const p of this.peers.values()) p.close();
    this.peers.clear();
  }
}
