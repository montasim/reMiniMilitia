export const bindings = {
  left: "KeyA",
  right: "KeyD",
  up: "KeyW",
  down: "KeyS",
  reload: "KeyR",
  swap: "KeyE",
  toss: "KeyG",
  talk: "KeyV",
};
export type Action = keyof typeof bindings;
export const defaults = {
  sound: true,
  master: 100,
  effects: 100,
  jet: 100,
  ambience: 100,
  voice: false,
  voiceVolume: 70,
  openMic: false,
  mic: "",
  stickSize: 80,
  opacity: 70,
  sensitivity: 60,
  mouse: 100,
  lefty: false,
  keys: { ...bindings },
  quality: "High",
  limit: 0,
  resolution: 100,
  particles: true,
  background: true,
  shadows: true,
  shake: false,
  fps: false,
  ping: false,
  remember: true,
  reduced: false,
  language: "English",
};
export type Preferences = typeof defaults;
export const presets = {
  Low: { resolution: 65, particles: false, background: false, shadows: false },
  Medium: { resolution: 85, particles: true, background: false, shadows: true },
  High: { resolution: 100, particles: true, background: true, shadows: true },
  Ultra: { resolution: 100, particles: true, background: true, shadows: true },
};
const storageKey = "skyfall.preferences.v1";
export function readPreferences(): Preferences {
  try {
    const raw = JSON.parse(localStorage.getItem(storageKey) || "{}");
    const next = { ...defaults, sound: localStorage.fx !== "off" };
    for (const k of Object.keys(defaults) as (keyof Preferences)[]) {
      const v = raw[k];
      if (
        k !== "keys" &&
        typeof v === typeof defaults[k] &&
        (typeof v !== "number" || (Number.isFinite(v) && v >= 0 && v <= 200))
      )
        Object.assign(next, { [k]: v });
    }
    const codes = Object.keys(bindings).map((k) => raw.keys?.[k]);
    if (
      codes.every((c) => /^(Key[A-Z]|Digit[0-9])$/.test(c)) &&
      new Set(codes).size === codes.length
    )
      next.keys = { ...raw.keys };
    next.resolution = Math.max(50, Math.min(100, next.resolution));
    next.stickSize = Math.max(50, Math.min(110, next.stickSize));
    next.opacity = Math.max(20, Math.min(100, next.opacity));
    return next;
  } catch {
    return defaults;
  }
}
export function persist(p: Preferences) {
  localStorage.setItem(storageKey, JSON.stringify(p));
  localStorage.fx = p.sound ? "on" : "off";
  if (!p.remember) {
    localStorage.removeItem("namePilot");
    localStorage.removeItem("skinPilot");
  }
}
export const shortKey = (s: string) => s.replace(/^(Key|Digit)/, "");
