import { useEffect, useRef, useState } from "react";
import { installed } from "./landscape";
import {
  ArrowLeft,
  Volume2,
  Monitor,
  Gamepad2,
  Settings,
  Check,
  RotateCcw,
  Maximize,
} from "lucide-react";
import {
  defaults,
  presets,
  shortKey,
  type Preferences,
  type Action,
} from "./preferences";
import "./settings.css";

const tabs = [
  ["Audio", Volume2],
  ["Controls", Gamepad2],
  ["Graphics", Monitor],
  ["General", Settings],
] as const;
const sections = [
  ["Volume", "Voice chat"],
  ["Touch", "Keyboard"],
  ["Display", "Effects"],
  ["General"],
];
const names: Record<Action, string> = {
  left: "Move left",
  right: "Move right",
  up: "Thrust",
  down: "Descend",
  reload: "Reload",
  swap: "Swap",
  toss: "Throw",
  talk: "Talk key",
};
const bengali: Record<string, string> = {
  Settings: "সেটিংস",
  Audio: "অডিও",
  Controls: "কন্ট্রোল",
  Graphics: "গ্রাফিক্স",
  General: "সাধারণ",
  Save: "সংরক্ষণ",
  Saved: "সংরক্ষিত",
  Reset: "রিসেট",
  Volume: "ভলিউম",
  "Voice chat": "ভয়েস চ্যাট",
  Touch: "টাচ",
  Keyboard: "কিবোর্ড",
  Display: "ডিসপ্লে",
  Effects: "ইফেক্ট",
  "Settings language": "সেটিংসের ভাষা",
  "Remember name & character": "নাম ও চরিত্র মনে রাখুন",
  "Reduce motion": "অ্যানিমেশন কমান",
  "Reset all settings": "সব সেটিংস রিসেট করুন",
  "Sound effects": "শব্দ",
  "Master volume": "মূল ভলিউম",
  "Effects volume": "ইফেক্টের ভলিউম",
  Jetpack: "জেটপ্যাক",
  Ambience: "পরিবেশের শব্দ",
  "Voice volume": "কথার ভলিউম",
  "Talk mode": "কথা বলার ধরন",
  Microphone: "মাইক্রোফোন",
  "Talk key": "কথার কী",
  "Stick size": "জয়স্টিকের আকার",
  Opacity: "অস্বচ্ছতা",
  Sensitivity: "সংবেদনশীলতা",
  "Left-handed": "বাঁ হাতে ব্যবহার",
  "Mouse sensitivity": "মাউসের সংবেদনশীলতা",
  "Move left": "বামে যান",
  "Move right": "ডানে যান",
  Thrust: "উড়ুন",
  Descend: "নামুন",
  Reload: "রিলোড",
  Swap: "বদলান",
  Throw: "ছুড়ুন",
  Quality: "মান",
  "FPS limit": "এফপিএস সীমা",
  Resolution: "রেজোলিউশন",
  Fullscreen: "পূর্ণ স্ক্রিন",
  Particles: "কণা",
  "Animated scenery": "চলমান দৃশ্য",
  Shadows: "ছায়া",
  "Camera shake": "ক্যামেরা কাঁপানো",
  "Show FPS": "এফপিএস দেখান",
  "Show latency": "বিলম্ব দেখান",
  On: "চালু",
  Off: "বন্ধ",
  "Push to talk": "চেপে বলুন",
  "Open mic": "খোলা মাইক",
  "System default": "সিস্টেমের পছন্দ",
  "Touch controls": "টাচ কন্ট্রোল",
  "Choose a letter or number": "একটি অক্ষর বা সংখ্যা চাপুন",
  "Join muted. Use the mic button to speak.":
    "শুরুর সময় মাইক বন্ধ। কথা বলতে মাইক বোতাম চাপুন।",
  "Save to apply defaults": "ডিফল্ট প্রয়োগ করতে সংরক্ষণ করুন",
  "Match continues": "ম্যাচ চলছে",
  Low: "নিম্ন",
  Medium: "মাঝারি",
  High: "উচ্চ",
  Ultra: "আল্ট্রা",
  Custom: "নিজস্ব",
  Unlimited: "সীমাহীন",
};
export type SettingsProps = {
  value: Preferences;
  save: (p: Preferences) => void;
  close: () => void;
  playing?: boolean;
};
export function SettingsPanel({ value, save, close, playing }: SettingsProps) {
  const [p, set] = useState(value),
    [tab, tabTo] = useState(0),
    [sub, subTo] = useState(0),
    [binding, bind] = useState<Action>(),
    [notice, say] = useState(""),
    [devices, list] = useState<MediaDeviceInfo[]>([]),
    [full, expand] = useState(!!document.fullscreenElement);
  const ref = useRef<HTMLDialogElement>(null);
  const t = (s: string) => (p.language === "বাংলা" ? bengali[s] || s : s);
  useEffect(() => {
    const dialog = ref.current!;
    window.dispatchEvent(new Event("settingsopen"));
    dialog.showModal();
    const fs = () => expand(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", fs);
    return () => {
      dialog.close();
      document.removeEventListener("fullscreenchange", fs);
    };
  }, []);
  useEffect(() => {
    if (tab !== 0 || !sub) return;
    const update = () =>
      navigator.mediaDevices
        ?.enumerateDevices()
        .then((dev) =>
          list(
            dev.filter(
              (d) =>
                d.kind === "audioinput" &&
                d.deviceId &&
                d.deviceId !== "default",
            ),
          ),
        )
        .catch(() => say("Microphones unavailable"));
    update();
    navigator.mediaDevices?.addEventListener("devicechange", update);
    return () =>
      navigator.mediaDevices?.removeEventListener("devicechange", update);
  }, [tab, sub]);
  function change(patch: Partial<Preferences>) {
    set({ ...p, ...patch });
    say("");
  }
  const page = sections[tab][sub];
  function toggle(k: keyof Preferences, label: string, disabled = false) {
    return (
      <div className="setting" key={k}>
        <span>{t(label)}</span>
        <button
          type="button"
          role="switch"
          aria-label={label}
          aria-checked={!!p[k]}
          disabled={disabled}
          onClick={() =>
            change({
              [k]: !p[k],
              ...(["particles", "background", "shadows"].includes(k)
                ? { quality: "Custom" }
                : {}),
            })
          }
        >
          {t(p[k] ? "On" : "Off")}
        </button>
      </div>
    );
  }
  function slider(
    k: keyof Preferences,
    label: string,
    min = 0,
    max = 100,
    step = 1,
  ) {
    const n = Number(p[k]);
    return (
      <label className="setting" key={k}>
        <span>{t(label)}</span>
        <input
          type="range"
          aria-label={label}
          min={min}
          max={max}
          step={step}
          value={n}
          style={{ backgroundSize: ((n - min) * 100) / (max - min) + "% 100%" }}
          onChange={(e) =>
            change({
              [k]: +e.target.value,
              ...(k === "resolution" ? { quality: "Custom" } : {}),
            })
          }
        />
        <output>{n}%</output>
      </label>
    );
  }
  function keyButton(k: Action) {
    return (
      <div className="setting" key={k}>
        <span>{t(names[k])}</span>
        <button
          className="keycap"
          aria-label={names[k]}
          onClick={() => {
            bind(binding === k ? undefined : k);
            say("");
          }}
        >
          {binding === k ? "…" : shortKey(p.keys[k])}
        </button>
      </div>
    );
  }
  function choose(group: number, part = 0) {
    tabTo(group);
    subTo(part);
    bind(undefined);
    say("");
    ref.current?.querySelector(".setting-body")?.scrollTo(0, 0);
  }
  const reset = (all: boolean) => {
    const copy = { ...p };
    for (const k of Object.keys(defaults) as (keyof Preferences)[]) {
      const group = [
        "sound",
        "master",
        "effects",
        "jet",
        "ambience",
        "voice",
        "voiceVolume",
        "openMic",
        "mic",
      ].includes(k)
        ? 0
        : [
              "stickSize",
              "opacity",
              "sensitivity",
              "mouse",
              "lefty",
              "keys",
            ].includes(k)
          ? 1
          : ["remember", "language", "reduced"].includes(k)
            ? 3
            : 2;
      if (group === tab || all) Object.assign(copy, { [k]: defaults[k] });
    }
    set(copy);
    bind(undefined);
    say("Save to apply defaults");
  };
  return (
    <dialog
      ref={ref}
      className="options"
      lang={p.language === "বাংলা" ? "bn" : "en"}
      aria-label="Settings"
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (!binding) return;
        if (e.key === "Escape") {
          e.preventDefault();
          bind(undefined);
          return;
        }
        if (e.key === "Tab") {
          bind(undefined);
          return;
        }
        if (e.metaKey || e.altKey || e.ctrlKey || e.repeat) return;
        e.preventDefault();
        if (!/^(Key[A-Z]|Digit[0-9])$/.test(e.code)) return;
        const keys = { ...p.keys };
        const old = (Object.keys(keys) as Action[]).find(
          (k) => keys[k] === e.code,
        );
        if (old) keys[old] = keys[binding];
        keys[binding] = e.code;
        change({ keys });
        bind(undefined);
      }}
    >
      <header>
        <button aria-label="Back" onClick={close}>
          <ArrowLeft />
        </button>
        <h1>{t("Settings")}</h1>
        {playing && <small>{t("Match continues")}</small>}
      </header>
      <div className="settings-layout">
        <nav aria-label="Settings categories">
          {tabs.map(([title, Icon], i) => (
            <button
              key={title}
              aria-pressed={i === tab}
              onClick={() => choose(i)}
            >
              <Icon />
              {t(title)}
            </button>
          ))}
        </nav>
        <section className="settings-card">
          {sections[tab].length > 1 && (
            <div className="setting-pages">
              {sections[tab].map((title, i) => (
                <button
                  key={title}
                  aria-pressed={sub === i}
                  onClick={() => choose(tab, i)}
                >
                  {t(title)}
                </button>
              ))}
            </div>
          )}
          <div className="setting-body" data-page={page}>
            {page === "Volume" && (
              <>
                {toggle("sound", "Sound effects")}
                {slider("master", "Master volume")}
                {slider("effects", "Effects volume")}
                {slider("jet", "Jetpack")}
                {slider("ambience", "Ambience")}
              </>
            )}
            {page === "Voice chat" && (
              <>
                {toggle("voice", "Voice chat")}
                {slider("voiceVolume", "Voice volume")}
                <div className="setting">
                  <span>{t("Talk mode")}</span>
                  {["Push to talk", "Open mic"].map((mode, i) => (
                    <button
                      key={mode}
                      aria-pressed={p.openMic === !!i}
                      onClick={() => change({ openMic: !!i })}
                    >
                      {t(mode)}
                    </button>
                  ))}
                </div>
                {keyButton("talk")}
                <label className="setting">
                  <span>{t("Microphone")}</span>
                  <select
                    aria-label="Microphone"
                    value={p.mic}
                    onChange={(e) => change({ mic: e.target.value })}
                  >
                    <option value="">{t("System default")}</option>
                    {devices.map((d, i) => (
                      <option key={d.deviceId} value={d.deviceId}>
                        {d.label || "Microphone " + (i + 1)}
                      </option>
                    ))}
                    {p.mic && !devices.some((d) => d.deviceId === p.mic) && (
                      <option value={p.mic}>Saved input</option>
                    )}
                  </select>
                </label>
                <p>{t("Join muted. Use the mic button to speak.")}</p>
              </>
            )}
            {page === "Touch" && (
              <>
                {slider("stickSize", "Stick size", 50, 110)}
                {slider("opacity", "Opacity", 20)}
                {slider("sensitivity", "Sensitivity", 20, 100)}
                {toggle("lefty", "Left-handed")}
              </>
            )}
            {page === "Keyboard" && (
              <>
                {slider("mouse", "Mouse sensitivity", 50, 150)}
                <div className="key-grid">
                  {(Object.keys(names) as Action[]).map(keyButton)}
                </div>
              </>
            )}
            {page === "Display" && (
              <>
                <label className="setting">
                  <span>{t("Quality")}</span>
                  <select
                    aria-label="Quality"
                    value={p.quality}
                    onChange={(e) => {
                      const quality = e.target.value as keyof typeof presets;
                      change({ ...presets[quality], quality });
                    }}
                  >
                    {Object.keys(presets).map((q) => (
                      <option key={q} value={q}>
                        {t(q)}
                      </option>
                    ))}
                    {p.quality === "Custom" && (
                      <option value="Custom">{t("Custom")}</option>
                    )}
                  </select>
                </label>
                <label className="setting">
                  <span>{t("FPS limit")}</span>
                  <select
                    aria-label="FPS limit"
                    value={p.limit}
                    onChange={(e) => change({ limit: +e.target.value })}
                  >
                    {[30, 60, 90, 120, 0].map((n) => (
                      <option key={n} value={n}>
                        {n || t("Unlimited")}
                      </option>
                    ))}
                  </select>
                </label>
                {slider("resolution", "Resolution", 50, 100, 5)}
                <div className="setting">
                  <span>{t("Fullscreen")}</span>
                  <button
                    disabled={
                      !document.fullscreenEnabled || (!full && installed())
                    }
                    aria-label="Fullscreen"
                    onClick={async () => {
                      try {
                        if (full) await document.exitFullscreen();
                        else await document.documentElement.requestFullscreen();
                      } catch {
                        say("Fullscreen unavailable");
                      }
                    }}
                  >
                    <Maximize />
                    {t(full || installed() ? "On" : "Off")}
                  </button>
                </div>
              </>
            )}
            {page === "Effects" && (
              <>
                {toggle("particles", "Particles")}
                {toggle("background", "Animated scenery")}
                {toggle("shadows", "Shadows")}
                {toggle("shake", "Camera shake", p.reduced)}
                {toggle("fps", "Show FPS")}
                {toggle("ping", "Show latency")}
              </>
            )}
            {page === "General" && (
              <>
                <label className="setting">
                  <span>{t("Settings language")}</span>
                  <select
                    aria-label="Settings language"
                    value={p.language}
                    onChange={(e) => change({ language: e.target.value })}
                  >
                    <option>English</option>
                    <option>বাংলা</option>
                  </select>
                </label>
                {toggle("remember", "Remember name & character")}
                {toggle("reduced", "Reduce motion")}
                <div className="setting">
                  <button onClick={() => reset(true)}>
                    <RotateCcw />
                    {t("Reset all settings")}
                  </button>
                </div>
              </>
            )}
          </div>
          {(binding || (notice && notice !== "Saved")) && (
            <div role="status">
              {t(binding ? "Choose a letter or number" : notice)}
            </div>
          )}
          <div className="setting-actions">
            <button
              className="gold"
              onClick={() => {
                try {
                  save(p);
                  bind(undefined);
                  say("Saved");
                } catch {
                  say("Unable to save in this browser");
                }
              }}
            >
              <Check />
              <span aria-live="polite">
                {t(notice === "Saved" ? "Saved" : "Save")}
              </span>
            </button>
            <button onClick={() => reset(false)}>
              <RotateCcw />
              {t("Reset")}
            </button>
          </div>
        </section>
      </div>
    </dialog>
  );
}
