import { unlock } from "./audio";
import type { Preferences } from "./preferences";
type Link = {
  sender: RTCRtpSender;
  source: MediaStreamAudioSourceNode;
  player: HTMLAudioElement;
  mix?: MediaStreamAudioDestinationNode;
};
export class Voice {
  private ctx = unlock();
  private speaker = this.ctx?.createGain();
  private peers = new Map<number, Link>();
  private listeners = new Set<number>();
  private mic?: MediaStreamAudioSourceNode;
  private attempt = 0;
  enabled = false;
  constructor() {
    if (this.ctx) this.speaker?.connect(this.ctx.destination);
  }
  configure(p: Preferences) {
    this.mute();
    this.enabled = p.voice;
    if (this.speaker)
      this.speaker.gain.value = p.voice ? p.voiceVolume / 100 : 0;
    this.route();
  }
  receive(id: number, event: RTCTrackEvent) {
    if (!this.ctx) return;
    const old = this.peers.get(id);
    if (old) {
      old.source.disconnect();
      old.player.srcObject = null;
      old.mix?.stream.getTracks().forEach((track) => track.stop());
    }
    const stream = new MediaStream([event.track]);
    // A muted media element keeps the remote track pulling samples on Chromium.
    const player = new Audio();
    player.muted = true;
    player.srcObject = stream;
    void player.play().catch(() => {});
    this.peers.set(id, {
      sender: event.transceiver.sender,
      source: this.ctx.createMediaStreamSource(stream),
      player,
    });
    this.route();
  }
  listen(id: number, on: boolean) {
    if (on) this.listeners.add(id);
    else this.listeners.delete(id);
    this.route();
  }
  private route() {
    if (!this.ctx || !this.speaker) return;
    this.mic?.disconnect();
    for (const link of this.peers.values()) {
      link.source.disconnect();
      if (this.enabled) link.source.connect(this.speaker);
    }
    for (const [id, link] of this.peers) {
      // Guest zero is the host connection. Send only the local mic upstream.
      if (id === 0) {
        const track = this.mic?.mediaStream.getAudioTracks()[0] ?? null;
        if (link.sender.track !== track)
          void link.sender.replaceTrack(track).catch(() => {});
        continue;
      }
      // Each listening guest gets a separate mix that excludes their own audio.
      if (!this.listeners.has(id)) {
        if (link.mix) {
          void link.sender.replaceTrack(null).catch(() => {});
          link.mix.stream.getTracks().forEach((t) => t.stop());
          link.mix = undefined;
        }
        continue;
      }
      if (!link.mix) {
        link.mix = this.ctx.createMediaStreamDestination();
        void link.sender
          .replaceTrack(link.mix.stream.getAudioTracks()[0])
          .catch(() => {});
      }
      this.mic?.connect(link.mix);
      for (const [other, remote] of this.peers)
        if (other !== id) remote.source.connect(link.mix);
    }
  }
  async talk(device: string, ended: () => void) {
    if (!this.enabled || !this.ctx || !navigator.mediaDevices?.getUserMedia)
      throw Error("Mic unavailable");
    const token = ++this.attempt;
    void this.ctx.resume();
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        ...(device ? { deviceId: { exact: device } } : {}),
      },
    });
    if (token !== this.attempt) {
      stream.getTracks().forEach((t) => t.stop());
      return false;
    }
    this.mic = this.ctx.createMediaStreamSource(stream);
    stream.getAudioTracks()[0].onended = ended;
    this.route();
    return true;
  }
  mute() {
    this.attempt++;
    if (!this.mic) return;
    this.mic.disconnect();
    for (const track of this.mic.mediaStream.getTracks()) track.stop();
    this.mic = undefined;
    this.route();
  }
  remove(id: number) {
    this.listeners.delete(id);
    const link = this.peers.get(id);
    if (!link) return;
    link.source.disconnect();
    link.player.srcObject = null;
    link.mix?.stream.getTracks().forEach((t) => t.stop());
    this.peers.delete(id);
    this.route();
  }
  close() {
    this.mute();
    for (const id of this.peers.keys()) this.remove(id);
    this.speaker?.disconnect();
  }
}
