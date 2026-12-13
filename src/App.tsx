import {
  useEffect,
  useRef,
  useState,
  useReducer,
  type PointerEvent,
} from "react";
import {
  Plus,
  DoorOpen,
  BookOpen,
  Shirt,
  Settings,
  Maximize,
  Minimize,
  Volume2,
  VolumeX,
  ArrowLeft,
  Check,
  Copy,
  Send,
  Users,
  Trophy,
  Heart,
  Zap,
  MessageCircle,
  X,
  Gamepad2,
  LogOut,
} from "lucide-react";
import { Room } from "./room";
import { rank } from "./game";
const skins = ["Ace", "Ember", "Zuri", "Finn", "Nova", "Echo", "Blaze", "Volt"];
function Avatar({ skin }: { skin: number }) {
  return (
    <span
      className="avatar"
      style={{
        backgroundPosition:
          ((skin % 4) * 100) / 3 + "% " + (skin < 4 ? 0 : 100) + "%",
      }}
    />
  );
}
import { clickSound as tone } from "./audio";
function Chat({ room, onSent }: { room: Room; onSent?: () => void }) {
  const [text, set] = useState("");
  const log = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [room.messages]);
  return (
    <section className="chat">
      <h3>Room chat</h3>
      <div ref={log} aria-live="polite">
        {room.messages.map((s, i) => (
          <p key={i}>{s}</p>
        ))}
      </div>
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          room.chat(text);
          onSent?.();
          set("");
        }}
      >
        <input
          maxLength={150}
          aria-label="Chat"
          placeholder="Type a message…"
          value={text}
          onChange={(e) => set(e.target.value)}
        />
        <button aria-label="Send" className="gold">
          <Send />
        </button>
      </form>
    </section>
  );
}
export function App({ invite = "" }: { invite?: string }) {
  const [page, go] = useState(invite ? "Join room" : "");
  const [name, setName] = useState("Ace"),
    [skin, select] = useState(0),
    [minutes, time] = useState(5),
    [code, setCode] = useState(invite.toUpperCase());
  const [sound, mute] = useState(true),
    [full, expand] = useState(false),
    [note, notify] = useState(""),
    [waiting, wait] = useState(false);
  const room = useRef<Room | null>(null);
  const [, render] = useReducer((n) => n + 1, 0);
  useEffect(() => {
    setName(localStorage.namePilot || "Ace");
    select(Number(localStorage.skinPilot) & 7);
    mute(localStorage.fx !== "off");
    const fs = () => expand(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", fs);
    return () => {
      document.removeEventListener("fullscreenchange", fs);
      room.current?.close();
    };
  }, []);
  function back() {
    room.current?.close();
    room.current = null;
    go("");
    wait(false);
    notify("");
    if (location.pathname !== "/") history.replaceState(null, "", "/");
  }
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !room.current) back();
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
  function connect() {
    const join = page === "Join room";
    if (join && !/^[A-Z2-9]{5}$/.test(code))
      return notify("Enter a five-character room code.");
    if (!name.trim()) return notify("Enter your pilot name.");
    localStorage.namePilot = name.trim();
    wait(true);
    notify("");
    room.current = new Room(
      { name: name.trim(), skin },
      minutes,
      join ? code : "",
      () => {
        wait(false);
        go("Lobby");
        render();
      },
      (s) => {
        room.current = null;
        wait(false);
        go(join ? "Join room" : "Create room");
        notify(s);
      },
    );
  }
  function toggle() {
    localStorage.fx = sound ? "off" : "on";
    mute(!sound);
    if (!sound) tone();
  }
  const r = room.current;
  if (r?.state && !r.state.over)
    return <Arena room={r} exit={back} sound={sound} />;
  const home = !page;
  return (
    <main
      className={home ? "home" : "inner"}
      onClick={(e) => {
        if (sound && (e.target as Element).closest("button")) tone();
      }}
    >
      {home ? (
        <>
          <nav className="tools flex gap-3">
            <button aria-label={sound ? "Mute" : "Unmute"} onClick={toggle}>
              {sound ? <Volume2 /> : <VolumeX />}
            </button>
            <button aria-label="Settings" onClick={() => go("Settings")}>
              <Settings />
            </button>
            {typeof document !== "undefined" && document.fullscreenEnabled && (
              <button
                aria-label="Fullscreen"
                onClick={() => {
                  if (full) document.exitFullscreen();
                  else document.documentElement.requestFullscreen();
                }}
              >
                {full ? <Minimize /> : <Maximize />}
              </button>
            )}
          </nav>
          <img className="logo" src="/logo.png" alt="reMiniMilitia" />
          <section className="actions">
            <button className="major gold" onClick={() => go("Create room")}>
              <Plus />
              Create room
            </button>
            <button className="major" onClick={() => go("Join room")}>
              <DoorOpen />
              Join room
            </button>
            <button className="link" onClick={() => go("Customize")}>
              <Shirt />
              Customize
            </button>
            <button className="link" onClick={() => go("How to play")}>
              <BookOpen />
              How to Play
            </button>
          </section>
          <footer>
            <i /> Local playtest
          </footer>
        </>
      ) : (
        <>
          <header className="flex items-center gap-4">
            <button aria-label="Back" onClick={back}>
              <ArrowLeft />
            </button>
            <h1>{r?.state ? "Match results" : page}</h1>
          </header>
          <div className="stage">
            {page === "Lobby" && r ? (
              <>
                <section className="panel">
                  <img className="strip" src="/vista.png" alt="Skyfall" />
                  <button
                    className="w-full"
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(
                          location.origin + "/join/" + r.code,
                        );
                        notify("Invite copied");
                      } catch {
                        notify("Share code " + r.code);
                      }
                    }}
                  >
                    <Copy /> {r.code} · Invite
                  </button>
                  <h3>Skyfall · Free For All · {r.minutes} min</h3>
                  <Chat room={r} />
                  {note && <p>{note}</p>}
                </section>
                <section className="panel">
                  <h2>
                    {r.state ? "Standings" : "Pilots " + r.pilots.length + "/6"}
                  </h2>
                  {r.state ? (
                    <>
                      <p>Eliminations / deaths</p>
                      {[...r.state.players].sort(rank).map((p) => (
                        <div className="row" key={p.id}>
                          <Avatar skin={p.skin} />
                          {p.name}
                          <b>
                            {p.k} / {p.d}
                          </b>
                        </div>
                      ))}
                      {r.id === 0 ? (
                        <button
                          className="major gold"
                          onClick={() => r.reset()}
                        >
                          Return to lobby
                        </button>
                      ) : (
                        <p>Waiting for the host</p>
                      )}
                    </>
                  ) : (
                    <>
                      {r.pilots.map((p) => (
                        <div key={p.id} className="row">
                          <Avatar skin={p.skin} />
                          {p.name}
                          {p.id === r.id ? " (you)" : ""}
                          <b>
                            {!p.id ? "Host" : p.ready ? "Ready" : "Waiting"}
                          </b>
                        </div>
                      ))}
                      {r.id === 0 ? (
                        <>
                          <button
                            className="major gold"
                            disabled={
                              r.pilots.length < 2 ||
                              !r.pilots.every((p) => p.ready)
                            }
                            onClick={() => r.play()}
                          >
                            Start match
                          </button>
                          {r.pilots.length < 2 && (
                            <>
                              <p>Open the invite in a second window to play.</p>
                              <button onClick={() => r.tryControls()}>
                                <Gamepad2 />
                                Try controls · 60s
                              </button>
                            </>
                          )}
                        </>
                      ) : (
                        <button
                          className="major gold"
                          onClick={() => r.ready()}
                        >
                          {r.pilots.find((p) => p.id === r.id)?.ready
                            ? "Unready"
                            : "Ready"}
                        </button>
                      )}
                    </>
                  )}
                </section>
              </>
            ) : page === "Customize" ? (
              <>
                <div className="preview">
                  <Avatar skin={skin} />
                </div>
                <section className="panel">
                  <h2>{skins[skin]}</h2>
                  {["Human", "Armored"].map((title, j) => (
                    <div key={title}>
                      <h3>{title}</h3>
                      <div className="grid grid-cols-4 gap-2">
                        {skins.slice(j * 4, j * 4 + 4).map((n, i) => (
                          <button
                            className={
                              "pick " + (skin === j * 4 + i ? "gold" : "")
                            }
                            aria-label={n}
                            key={n}
                            onClick={() => {
                              if (skins.includes(name)) setName(n);
                              select(j * 4 + i);
                            }}
                          >
                            <Avatar skin={j * 4 + i} />
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}
                  <button
                    className="gold major"
                    onClick={() => {
                      localStorage.skinPilot = skin;
                      back();
                    }}
                  >
                    <Check />
                    Save
                  </button>
                </section>
              </>
            ) : page === "Settings" ? (
              <section className="panel">
                <h2>Audio</h2>
                <button onClick={toggle}>
                  Sound effects · {sound ? "On" : "Off"}
                </button>
                <button className="gold" onClick={back}>
                  Done
                </button>
              </section>
            ) : page === "How to play" ? (
              <section className="panel help">
                <h2>
                  <Gamepad2 /> Skyfall
                </h2>
                <p>
                  Free For All · 2–6 players. Score the most eliminations before
                  time runs out.
                </p>
                <p>
                  A / D to move · W or Space to fly · S to descend faster. Aim
                  with the mouse and hold click to fire.
                </p>
                <p>
                  Touch the left stick to move and fly. Drag the right stick to
                  aim and fire.
                </p>
                <p>
                  Create a room and open the invite in another tab on this local
                  server. Keep the host visible.
                </p>
                <button className="gold" onClick={back}>
                  Got it
                </button>
              </section>
            ) : (
              <>
                <div className="map panel">
                  <img src="/vista.png" alt="Skyfall islands" />
                  <h2>Skyfall</h2>
                  <h3>
                    <Users /> Free For All · 2–6 players
                  </h3>
                </div>
                <form
                  className="panel"
                  onSubmit={(e) => {
                    e.preventDefault();
                    connect();
                  }}
                >
                  <label htmlFor="name">Pilot name</label>
                  <div className="flex items-center gap-3">
                    <Avatar skin={skin} />
                    <input
                      id="name"
                      required
                      maxLength={14}
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                    />
                  </div>
                  {page === "Create room" ? (
                    <>
                      <h3>Match length</h3>
                      <div className="grid grid-cols-3 gap-2">
                        {[3, 5, 10].map((n) => (
                          <button
                            type="button"
                            key={n}
                            className={n === minutes ? "selected" : ""}
                            onClick={() => time(n)}
                          >
                            {n} min
                          </button>
                        ))}
                      </div>
                    </>
                  ) : (
                    <>
                      <label htmlFor="code">Room code</label>
                      <input
                        id="code"
                        className="tracking-widest"
                        maxLength={5}
                        value={code}
                        placeholder="K7M4X"
                        onChange={(e) => setCode(e.target.value.toUpperCase())}
                      />
                    </>
                  )}
                  <button className="major gold" disabled={waiting}>
                    {waiting ? "Connecting…" : page}
                  </button>
                  <p role="status">{note || "Local server only · WebRTC"}</p>
                </form>
              </>
            )}
          </div>
        </>
      )}
    </main>
  );
}
function Arena({
  room,
  exit,
  sound,
}: {
  room: Room;
  exit: () => void;
  sound: boolean;
}) {
  const root = useRef<HTMLDivElement>(null);
  const [panel, show] = useState(""),
    [loaded, load] = useState(false);
  useEffect(() => {
    let live = true,
      dispose = () => {};
    import("./arena").then(({ mount }) => {
      if (live) {
        dispose = mount(root.current!, room, sound, () => load(true));
      }
    });
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") show((p) => (p ? "" : "exit"));
      if (e.target instanceof HTMLInputElement) return;
      if (e.key === "Tab") {
        e.preventDefault();
        show("scores");
      }
      if (
        e.key === "Enter" &&
        !e.repeat &&
        !(e.target instanceof HTMLButtonElement)
      ) {
        e.preventDefault();
        show("chat");
        requestAnimationFrame(() =>
          root.current?.parentElement?.querySelector("input")?.focus(),
        );
      }
    };
    const up = (e: KeyboardEvent) => {
      if (e.key === "Tab") show("");
    };
    window.addEventListener("keydown", key);
    window.addEventListener("keyup", up);
    return () => {
      live = false;
      dispose();
      window.removeEventListener("keydown", key);
      window.removeEventListener("keyup", up);
    };
  }, [room, sound]);
  const s = room.state!,
    p = s.players.find((p) => p.id === room.id)!,
    t = Math.ceil(s.time);
  function stick(left: boolean) {
    const move = (e: PointerEvent<HTMLDivElement>) => {
      const el = e.currentTarget;
      if (!el.hasPointerCapture(e.pointerId)) return;
      const rect = el.getBoundingClientRect(),
        r = rect.width / 2,
        x = (e.clientX - rect.left) / r - 1,
        y = (e.clientY - rect.top) / r - 1;
      const scale = 55 / Math.max(1, Math.hypot(x, y));
      el.style.setProperty(
        "--pos",
        "translate(" + x * scale + "%," + y * scale + "%)",
      );
      if (left)
        Object.assign(room.input, {
          x: Math.abs(x) < 0.15 ? 0 : Math.max(-1, Math.min(1, x)),
          up: y < -0.25,
          down: y > 0.4,
        });
      else
        Object.assign(room.input, {
          a: Math.atan2(y, x),
          fire: Math.hypot(x, y) > 0.12,
        });
    };
    return (
      <div
        className={"stick " + (left ? "left" : "right")}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          move(e);
        }}
        onPointerMove={move}
        onLostPointerCapture={(e) => {
          e.currentTarget.style.removeProperty("--pos");
          Object.assign(
            room.input,
            left ? { x: 0, up: false, down: false } : { fire: false },
          );
        }}
      >
        <div>{left ? "↑" : "◎"}</div>
      </div>
    );
  }
  return (
    <main className="arena">
      <div
        ref={root}
        tabIndex={-1}
        className="absolute inset-0 cursor-crosshair outline-none"
      />
      <div className="hud">
        <div className="meters">
          <Avatar skin={p.skin} />
          <div>
            <Heart />
            <progress aria-label="Health" value={p.hp} max={100} />
            <Zap />
            <progress aria-label="Jetpack fuel" value={p.f} max={100} />
          </div>
        </div>
        <strong>
          {s.overtime
            ? "Overtime"
            : Math.floor(t / 60) + ":" + String(t % 60).padStart(2, "0")}
        </strong>
        <section className="flex gap-2">
          {room.preview ? (
            <button onClick={() => room.reset()}>Back to lobby</button>
          ) : (
            <>
              <button aria-label="Scores" onClick={() => show("scores")}>
                <Trophy />
                {p.k}
              </button>
              <button aria-label="Chat" onClick={() => show("chat")}>
                <MessageCircle />
              </button>
              <button aria-label="Leave" onClick={() => show("exit")}>
                <LogOut />
              </button>
            </>
          )}
        </section>
      </div>
      {stick(true)}
      {stick(false)}
      {(!loaded || p.wait > 0) && (
        <h2 className="absolute top-1/2 left-1/2 -translate-x-1/2">
          {loaded ? "Respawn " + Math.ceil(p.wait) : "Loading Skyfall…"}
        </h2>
      )}
      {panel && (
        <section className={"panel overlay " + panel}>
          <button
            aria-label="Close"
            className="self-end"
            onClick={() => show("")}
          >
            <X />
          </button>
          {panel === "chat" ? (
            <Chat
              room={room}
              onSent={() => {
                show("");
                root.current?.focus();
              }}
            />
          ) : panel === "scores" ? (
            [...s.players].sort(rank).map((q) => (
              <div key={q.id} className="row">
                {q.name}
                <b>
                  {q.k} / {q.d}
                </b>
              </div>
            ))
          ) : (
            <>
              <h3>{room.id ? "Leave match?" : "End match for everyone?"}</h3>
              <button className="gold" onClick={exit}>
                Leave room
              </button>
            </>
          )}
        </section>
      )}
    </main>
  );
}
