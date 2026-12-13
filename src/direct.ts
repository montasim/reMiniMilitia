export const stun = [
  { urls: "stun:stun.l.google.com:19302" },
  { urls: "stun:stun.cloudflare.com:3478" },
];
export const retryDelays = [30000, 60000, 120000, 300000];

export async function relayed(pc: RTCPeerConnection) {
  const stats = await pc.getStats();
  for (const report of stats.values()) {
    const pair =
      report.type === "transport"
        ? stats.get(report.selectedCandidatePairId)
        : report.type === "candidate-pair" &&
            report.nominated &&
            report.state === "succeeded"
          ? report
          : null;
    if (
      pair &&
      [pair.localCandidateId, pair.remoteCandidateId].some(
        (id) => stats.get(id)?.candidateType === "relay",
      )
    )
      return true;
  }
  return false;
}

type Attempt = {
  id: number;
  pc: RTCPeerConnection;
  ch: RTCDataChannel;
  audio?: RTCTrackEvent;
  verified: boolean;
  switching: boolean;
  pending: MessageEvent[];
};
type Signal = { kind: string; id: number; sdp?: string };

// The host initiates a separate STUN-only connection. All negotiation travels
// over the live, ordered room channel, which remains available during a probe.
export class DirectRoute {
  private attempt?: Attempt;
  private sequence = 0;
  private step = 0;
  private timer?: number;
  private expiry?: number;
  private stopped = false;
  private active = false;
  private events = new AbortController();
  private lastTry = -Infinity;
  private readonly host: boolean;
  private readonly original: RTCPeerConnection;
  private readonly link: RTCDataChannel;
  private readonly redirect: (ch: RTCDataChannel) => void;
  private readonly activate: (
    pc: RTCPeerConnection,
    ch: RTCDataChannel,
    audio: RTCTrackEvent,
  ) => void;
  constructor(
    host: boolean,
    original: RTCPeerConnection,
    link: RTCDataChannel,
    redirect: DirectRoute["redirect"],
    activate: DirectRoute["activate"],
  ) {
    this.host = host;
    this.original = original;
    this.link = link;
    this.redirect = redirect;
    this.activate = activate;
    void this.detect();
  }
  private async detect() {
    // Either endpoint can identify TURN, including a remote relay candidate.
    if (await relayed(this.original).catch(() => false)) {
      if (!this.host) this.signal("relay");
      this.monitor();
    }
  }
  private monitor() {
    if (this.active || this.stopped) return;
    this.active = true;
    const connection = (navigator as Navigator & { connection?: EventTarget })
      .connection;
    const options = { signal: this.events.signal };
    window.addEventListener("online", this.changed, options);
    connection?.addEventListener("change", this.changed, options);
    this.original.addEventListener(
      "iceconnectionstatechange",
      () => {
        if (this.original.iceConnectionState === "connected") this.changed();
      },
      options,
    );
    this.schedule();
  }
  private changed = () => {
    if (this.host) this.start();
    else this.signal("change");
  };
  private schedule() {
    if (!this.host || this.stopped) return;
    clearTimeout(this.timer);
    this.timer = window.setTimeout(() => this.start(), retryDelays[this.step]);
  }
  private start() {
    if (this.stopped || this.attempt || !this.active) return;
    if (performance.now() - this.lastTry < 3000) return;
    clearTimeout(this.timer);
    this.lastTry = performance.now();
    this.step = Math.min(this.step + 1, retryDelays.length - 1);
    void this.probe(++this.sequence).catch(() => this.cancel());
  }
  private signal(kind: string, id = 0, sdp?: string) {
    if (!this.stopped && this.link.readyState === "open")
      this.link.send(JSON.stringify({ route: { kind, id, sdp } }));
  }
  private cancel() {
    clearTimeout(this.expiry);
    const a = this.attempt;
    this.attempt = undefined;
    if (a?.switching && !this.stopped) this.redirect(this.link);
    a?.pc.close();
    this.schedule();
  }
  private async probe(id: number, offer?: string) {
    const pc = new RTCPeerConnection({ iceServers: stun });
    const ch = pc.createDataChannel("direct", { negotiated: true, id: 0 });
    ch.binaryType = "arraybuffer";
    const a: Attempt = {
      pc,
      ch,
      id,
      verified: false,
      switching: false,
      pending: [],
    };
    this.attempt = a;
    this.expiry = window.setTimeout(() => this.cancel(), 16000);
    pc.ontrack = (e) => {
      if (e.track.kind === "audio") a.audio = e;
    };
    pc.onconnectionstatechange = () => {
      if (this.attempt === a && pc.connectionState === "failed") this.cancel();
    };
    ch.onopen = () => {
      if (this.host) ch.send("check");
    };
    ch.onmessage = (e) => {
      if (this.attempt !== a) return;
      if (!a.verified) {
        if (!a.audio || e.data !== (this.host ? "ok" : "check")) return;
        a.verified = true;
        if (!this.host) {
          ch.send("ok");
          return;
        }
        // This is the last host message on the old ordered stream. New
        // messages may overtake it and must wait at the receiver.
        clearTimeout(this.expiry);
        this.expiry = window.setTimeout(() => this.cancel(), 6000);
        a.switching = true;
        this.signal("switch", id);
        this.redirect(ch);
      } else if (a.pending.length < 512) a.pending.push(e);
      else this.cancel();
    };
    if (this.host) pc.addTransceiver("audio", { direction: "sendrecv" });
    else {
      await pc.setRemoteDescription({ type: "offer", sdp: offer });
      for (const t of pc.getTransceivers())
        if (t.receiver.track.kind === "audio") t.direction = "sendrecv";
    }
    await pc.setLocalDescription();
    if (pc.iceGatheringState !== "complete")
      await new Promise<void>((resolve) => {
        const done = () => {
          clearTimeout(limit);
          pc.onicegatheringstatechange = null;
          resolve();
        };
        const limit = setTimeout(done, 3500);
        pc.onicegatheringstatechange = () => {
          if (pc.iceGatheringState === "complete") done();
        };
      });
    if (this.attempt === a)
      this.signal(this.host ? "offer" : "answer", id, pc.localDescription?.sdp);
  }
  receive({ kind, id, sdp }: Signal) {
    if (this.stopped) return;
    if (this.host && kind === "relay") this.monitor();
    if (this.host && kind === "change") this.start();
    if (!Number.isSafeInteger(id) || id < 1) return;
    if (
      !this.host &&
      kind === "offer" &&
      id > this.sequence &&
      typeof sdp === "string" &&
      sdp.length < 16000
    ) {
      this.sequence = id;
      this.cancel();
      void this.probe(id, sdp).catch(() => {
        if (this.attempt?.id === id) this.cancel();
      });
      return;
    }
    const a = this.attempt;
    if (!a || a.id !== id) return;
    if (
      this.host &&
      kind === "answer" &&
      !a.verified &&
      typeof sdp === "string" &&
      sdp.length < 16000
    ) {
      void a.pc.setRemoteDescription({ type: "answer", sdp }).catch(() => {
        if (this.attempt === a) this.cancel();
      });
      return;
    }
    if (
      !a.verified ||
      !a.audio ||
      a.ch.readyState !== "open" ||
      kind !== (this.host ? "ack" : "switch")
    )
      return;
    if (!this.host) this.signal("ack", id);
    this.attempt = undefined;
    this.close();
    a.pc.ontrack = null;
    a.ch.onopen = null;
    this.activate(a.pc, a.ch, a.audio);
    for (const event of a.pending) a.ch.onmessage?.call(a.ch, event);
    // Only the host closes first, after the guest's last ordered message.
    if (this.host) this.original.close();
    else {
      const old = this.original;
      const timer = window.setTimeout(() => old.close(), 3000);
      this.link.onclose = () => {
        clearTimeout(timer);
        old.close();
      };
    }
  }
  close() {
    this.stopped = true;
    this.events.abort();
    clearTimeout(this.timer);
    this.cancel();
  }
}
