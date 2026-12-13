import type { Preferences } from "./preferences";
// Lightweight procedural sound design. Reuse one noise sample across all effects.
let context: AudioContext | undefined, noise: AudioBuffer;
export function unlock() {
  if (typeof AudioContext === "undefined") return;
  if (!context || context.state === "closed") {
    context = new AudioContext();
    noise = context.createBuffer(1, context.sampleRate * 2, context.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  if (context.state === "suspended") void context.resume();
  return context;
}
function pulse(
  a: AudioContext,
  out: AudioNode,
  type: OscillatorType | "noise",
  from: number,
  to: number,
  len: number,
  volume: number,
  delay = 0,
) {
  const t = a.currentTime + delay,
    env = a.createGain();
  env.connect(out);
  env.gain.setValueAtTime(0, t);
  env.gain.linearRampToValueAtTime(volume, t + 0.006);
  env.gain.exponentialRampToValueAtTime(0.0001, t + len);
  const src = type === "noise" ? a.createBufferSource() : a.createOscillator();
  let pitch: AudioParam;
  if (src instanceof OscillatorNode) {
    src.type = type as OscillatorType;
    pitch = src.frequency;
    src.connect(env);
  } else {
    src.buffer = noise;
    const f = a.createBiquadFilter();
    f.type = "bandpass";
    pitch = f.frequency;
    src.connect(f).connect(env);
  }
  pitch.setValueAtTime(from, t);
  pitch.exponentialRampToValueAtTime(to, t + len);
  src.start(t);
  src.stop(t + len + 0.02);
}
export function clickSound(p: Preferences) {
  const gain = (p.master * p.effects) / 10000;
  if (!gain) return;
  const a = unlock();
  if (!a) return;
  pulse(a, a.destination, "triangle", 470, 840, 0.084, 0.11 * gain);
  pulse(a, a.destination, "noise", 2500, 620, 0.06, 0.14 * gain);
}
export function soundtrack(p: Preferences) {
  const a = p.sound ? unlock() : undefined;
  if (!a) return;
  const bus = a.createGain(),
    limit = a.createDynamicsCompressor();
  bus.gain.value = p.master / 100;
  bus.connect(limit).connect(a.destination);
  const jet = a.createBufferSource(),
    filter = a.createBiquadFilter(),
    power = a.createGain();
  jet.buffer = noise;
  jet.loop = true;
  filter.type = "lowpass";
  filter.frequency.value = 520;
  power.gain.value = 0;
  jet.connect(filter).connect(power).connect(bus);
  jet.start();
  const wind = a.createBufferSource(),
    breeze = a.createBiquadFilter(),
    air = a.createGain();
  wind.buffer = noise;
  wind.loop = true;
  breeze.frequency.value = 330;
  air.gain.value = (0.035 * p.ambience) / 100;
  wind.connect(breeze).connect(air).connect(bus);
  wind.start();
  let active = false;
  return {
    thrust(on: boolean, vy: number) {
      if (on !== active) {
        active = on;
        power.gain.setTargetAtTime(
          on ? (0.075 * p.jet) / 100 : 0,
          a.currentTime,
          0.06,
        );
        if (on && p.jet)
          pulse(a, bus, "triangle", 64, 155, 0.34, (0.045 * p.jet) / 100);
      }
      if (on)
        filter.frequency.setTargetAtTime(550 - vy * 0.55, a.currentTime, 0.075);
    },
    play(
      kind:
        | "fire"
        | "rock"
        | "hit"
        | "burst"
        | "land"
        | "step"
        | "spawn"
        | "collect"
        | "tick"
        | "bite"
        | "zap"
        | "poof"
        | "reload",
      pan = 0,
      level = 1,
    ) {
      level *= p.effects / 100;
      if (level < 0.02) return;
      const out = a.createStereoPanner();
      out.pan.value = Math.max(-1, Math.min(1, pan));
      out.connect(bus);
      const fx = (
        type: OscillatorType | "noise",
        f: number,
        t: number,
        d: number,
        v: number,
        delay = 0,
      ) => pulse(a, out, type, f, t, d, v * level, delay);
      const r = 0.92 + Math.random() * 0.16;
      switch (kind) {
        case "tick":
          fx("sine", 1570, 1190, 0.07, 0.12);
          break;
        case "zap":
          fx("triangle", 1500, 110, 0.17, 0.105);
          fx("sine", 740, 160, 0.11, 0.09, 0.045);
          break;
        case "bite":
          fx("triangle", 550 * r, 1350, 0.07, 0.09);
          fx("noise", 2300, 500, 0.09, 0.11, 0.05);
          break;
        case "poof":
          fx("sine", 460, 88, 0.22, 0.18);
          fx("noise", 1300, 150, 0.2, 0.12);
          break;
        case "fire":
          fx("triangle", 920 * r, 115, 0.15, 0.21);
          fx("sine", 165, 44, 0.24, 0.23);
          fx("noise", 3800, 390, 0.12, 0.28);
          fx("sine", 610, 165, 0.18, 0.04, 0.055);
          break;
        case "hit":
          fx("noise", 4200, 900, 0.14, 0.35);
          fx("triangle", 1050, 1380, 0.09, 0.13);
          break;
        case "rock":
          fx("noise", 2350 * r, 370, 0.18, 0.29);
          fx("sine", 1350 * r, 440, 0.12, 0.05);
          break;
        case "burst":
          fx("noise", 1700, 96, 0.52, 0.53);
          fx("sine", 130, 34, 0.52, 0.33);
          break;
        case "land":
          fx("sine", 114, 38, 0.22, 0.25);
          fx("noise", 1200, 180, 0.28, 0.35);
          break;
        case "step":
          fx("noise", 920 * r, 250, 0.115, 0.21);
          fx("sine", 110 * r, 60, 0.09, 0.08);
          break;
        case "collect":
          fx("sine", 590, 870, 0.11, 0.085);
          fx("sine", 980, 1260, 0.14, 0.055, 0.07);
          break;
        case "reload":
          fx("triangle", 390, 630, 0.066, 0.07);
          fx("triangle", 700, 950, 0.08, 0.06, 0.08);
          break;
        case "spawn":
          for (let i = 0; i < 3; i++)
            fx(
              "triangle",
              330 * 1.26 ** i,
              360 * 1.26 ** i,
              0.26,
              0.11,
              i * 0.07,
            );
      }
      setTimeout(() => out.disconnect(), 850);
    },
    stop() {
      power.gain.value = 0;
      wind.stop();
      jet.stop();
      bus.disconnect();
      limit.disconnect();
    },
  };
}
