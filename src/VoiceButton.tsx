import { useEffect, useRef, useState } from "react";
import { Mic, MicOff } from "lucide-react";
import { shortKey, type Preferences } from "./preferences";
import type { Room } from "./room";
export function VoiceButton({
  room,
  prefs,
}: {
  room: Room;
  prefs: Preferences;
}) {
  const [label, set] = useState("");
  const current = useRef<symbol | null>(null);
  function stop() {
    current.current = null;
    room.voice.mute();
    set("");
  }
  function press() {
    if (current.current) {
      if (prefs.openMic) stop();
      return;
    }
    const token = (current.current = Symbol());
    set("Connecting");
    room.voice
      .talk(prefs.mic, stop)
      .then((ok) => {
        if (ok && current.current === token) set("Live");
      })
      .catch(() => {
        if (current.current === token) {
          stop();
          set("Check mic access");
        }
      });
  }
  function release() {
    if (!prefs.openMic && current.current) stop();
  }
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (
        e.code !== prefs.keys.talk ||
        e.repeat ||
        e.ctrlKey ||
        e.metaKey ||
        e.altKey ||
        document.querySelector("dialog[open]") ||
        e.target instanceof HTMLInputElement
      )
        return;
      e.preventDefault();
      press();
    };
    const up = (e: KeyboardEvent) => {
      if (e.code === prefs.keys.talk) release();
    };
    const events = new AbortController(),
      opts = { signal: events.signal };
    window.addEventListener("keydown", down, opts);
    window.addEventListener("keyup", up, opts);
    window.addEventListener("blur", stop, opts);
    window.addEventListener("settingsopen", stop, opts);
    document.addEventListener("visibilitychange", stop, opts);
    return () => {
      events.abort();
      stop();
    };
  }, [room, prefs]);
  return (
    <button
      className="voice-key"
      aria-label="Microphone"
      aria-pressed={label === "Live"}
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        press();
      }}
      onPointerUp={release}
      onLostPointerCapture={release}
      onPointerCancel={stop}
      onKeyDown={(e) => {
        if (!e.repeat && ["Space", "Enter"].includes(e.code)) {
          e.stopPropagation();
          e.preventDefault();
          press();
        }
      }}
      onKeyUp={(e) => {
        if (["Space", "Enter"].includes(e.code)) release();
      }}
    >
      {label === "Live" ? <Mic /> : <MicOff />}
      {label || (
        <>
          {prefs.openMic ? "Mic off" : "Hold to talk"}
          <span className="keyboard-hint"> · {shortKey(prefs.keys.talk)}</span>
        </>
      )}
    </button>
  );
}
