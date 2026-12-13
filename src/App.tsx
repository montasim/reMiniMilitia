import { logo, useOpeningArt } from "./opening";
import vista from "./art/vista.webp";
import { gameAxes, syncFullscreen } from "./landscape";
import { SettingsPanel } from "./SettingsPanel";
import {
  defaults,
  persist,
  readPreferences,
  shortKey,
  type Preferences,
} from "./preferences";
import { VoiceButton } from "./VoiceButton";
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
import { Flight } from "./Flight";
import {
  ChevronLeft,
  ChevronRight,
  ChevronsUp,
  Crosshair,
  RotateCw,
  Crown,
} from "lucide-react";
import { Room } from "./room";
import { models, capacity, reloadTime } from "./loot";
import { nearbyBlaster, rank } from "./game";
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
function Portrait({ skin }: { skin: number }) {
  return (
    <span className="portrait" data-character={skins[skin]}>
      <Avatar skin={skin} />
    </span>
  );
}
function PilotPicker({
  skin,
  choose,
  waiting,
}: {
  skin: number;
  choose: (index: number) => void;
  waiting: boolean;
}) {
  return (
    <section className="pilot-deck" aria-label="Choose character">
      <div className="pilot-showcase">
        <button
          type="button"
          disabled={waiting}
          aria-label="Previous character"
          onClick={() => choose((skin + skins.length - 1) % skins.length)}
        >
          <ChevronLeft />
        </button>
        <div className="preview" key={skin}>
          <Avatar skin={skin} />
        </div>
        <button
          type="button"
          disabled={waiting}
          aria-label="Next character"
          onClick={() => choose((skin + 1) % skins.length)}
        >
          <ChevronRight />
        </button>
      </div>
      <h2 aria-live="polite">
        {skins[skin]} <small>{skin < 4 ? "Human" : "Armored"}</small>
      </h2>
      <div className="pilot-options">
        {skins.map((title, i) => (
          <button
            type="button"
            key={title}
            disabled={waiting}
            aria-label={title}
            aria-pressed={skin === i}
            title={title}
            onClick={() => choose(i)}
          >
            <Portrait skin={i} />
            {skin === i && <Check aria-hidden="true" />}
          </button>
        ))}
      </div>
    </section>
  );
}
function Standings({ room }: { room: Room }) {
  return (
    <>
      <div className="scoregrid heading">
        <span>#</span>
        <span>Pilot</span>
        <span>KOs</span>
        <span>Deaths</span>
      </div>
      {[...room.state!.players].sort(rank).map((q, i) => (
        <div
          key={q.id}
          className={
            "row scoregrid" +
            (q.id === room.id ? " mine" : "") +
            (i === 0 && room.state!.over ? " winner" : "")
          }
        >
          <span>{i === 0 ? <Crown /> : i + 1}</span>
          <span className="roster-name">
            <Portrait skin={q.skin} />
            {q.name}
            {q.id === room.id ? " (you)" : ""}
          </span>
          <span>{q.k}</span>
          <span>{q.d}</span>
        </div>
      ))}
    </>
  );
}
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
  const ready = useOpeningArt(
    page === "Create room" || page === "Join room" || page === "Lobby",
  );
  const [name, setName] = useState("Ace"),
    [skin, select] = useState(0),
    [minutes, time] = useState(5),
    [code, setCode] = useState(invite.toUpperCase());
  const [prefs, setPrefs] = useState(defaults),
    [options, openOptions] = useState(false),
    sound = prefs.sound,
    [full, expand] = useState(false),
    [note, notify] = useState(""),
    [waiting, wait] = useState(false);
  const room = useRef<Room | null>(null);
  const inLobby = page === "Lobby" && !room.current?.state;
  useEffect(() => {
    if (!inLobby) return;
    const connection = (
      navigator as Navigator & { connection?: { saveData?: boolean } }
    ).connection;
    if (connection?.saveData) return;
    let active = true;
    void import("./arena")
      .then(({ warmArena }) => {
        if (active) warmArena(prefs);
      })
      .catch(() => {
        /* Optional warmup. The match loads its own assets. */
      });
    return () => {
      active = false;
    };
  }, [inLobby, prefs]);
  const [, render] = useReducer((n) => n + 1, 0);
  useEffect(() => {
    const saved = readPreferences();
    setPrefs(saved);
    if (saved.remember) {
      setName(localStorage.namePilot || "Ace");
      select(Number(localStorage.skinPilot) & 7);
    }
    const fs = () => {
      expand(!!document.fullscreenElement);
      syncFullscreen();
    };
    document.addEventListener("fullscreenchange", fs);
    return () => {
      document.removeEventListener("fullscreenchange", fs);
      room.current?.close();
    };
  }, []);
  useEffect(() => {
    document.documentElement.classList.toggle("reduced", prefs.reduced);
  }, [prefs.reduced]);
  function save(p: Preferences) {
    persist(p);
    setPrefs(p);
    room.current?.configure(p);
  }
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
    if (prefs.remember) {
      localStorage.namePilot = name.trim();
      localStorage.skinPilot = String(skin);
    }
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
    room.current.configure(prefs);
  }
  function toggle() {
    save({ ...prefs, sound: !sound });
    if (!sound) tone(prefs);
  }
  if (!ready) return null;
  const r = room.current;
  const playing = !!r?.state && !r.state.over;
  const modal = options ? (
    <SettingsPanel
      playing={playing}
      value={prefs}
      save={save}
      close={() => openOptions(false)}
    />
  ) : null;
  const gear = (
    <button aria-label="Settings" onClick={() => openOptions(true)}>
      <Settings />
    </button>
  );
  const mic =
    r && prefs.voice && !r.preview && page === "Lobby" ? (
      <VoiceButton room={r} prefs={prefs} />
    ) : null;
  if (r?.state && !r.state.over)
    return (
      <>
        <Arena
          room={r}
          exit={back}
          prefs={prefs}
          settings={() => openOptions(true)}
        />
        {mic}
        {modal}
      </>
    );
  const home = !page;
  return (
    <>
      <main
        className={home ? "home" : "inner"}
        onClick={(e) => {
          if (sound && (e.target as Element).closest("button")) tone(prefs);
        }}
      >
        {home ? (
          <>
            <Flight reduced={prefs.reduced} />
            <nav className="tools flex gap-3">
              <button aria-label={sound ? "Mute" : "Unmute"} onClick={toggle}>
                {sound ? <Volume2 /> : <VolumeX />}
              </button>
              <button aria-label="Settings" onClick={() => openOptions(true)}>
                <Settings />
              </button>
              {typeof document !== "undefined" &&
                document.fullscreenEnabled && (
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
            <img
              className="logo"
              src={logo}
              width={2172}
              height={724}
              alt="reMiniMilitia"
            />
            <section className="actions">
              <button className="major gold" onClick={() => go("Create room")}>
                <Plus />
                Create room
              </button>
              <button className="major" onClick={() => go("Join room")}>
                <DoorOpen />
                Join room
              </button>

              <button className="link" onClick={() => go("How to play")}>
                <BookOpen />
                How to Play
              </button>
            </section>
            <footer>
              <i />{" "}
              {import.meta.env.PROD ? "Online playtest" : "Local playtest"}
            </footer>
          </>
        ) : (
          <>
            <header className="flex items-center gap-4">
              <button aria-label="Back" onClick={back}>
                <ArrowLeft />
              </button>
              <h1>{r?.state ? "Match results" : page}</h1>
              {r && gear}
            </header>
            <div
              key={page}
              className={page === "Lobby" ? "stage lobby-stage" : "stage"}
            >
              {page === "Lobby" && r ? (
                <>
                  {r.state ? (
                    <div className="podium">
                      <Trophy />
                      <h2>
                        {[...r.state.players].sort(rank)[0].id === r.id
                          ? "Victory!"
                          : "Place #" +
                            ([...r.state.players]
                              .sort(rank)
                              .findIndex((p) => p.id === r.id) +
                              1)}
                      </h2>
                      <Avatar skin={r.profile.skin} />
                    </div>
                  ) : (
                    <section className="panel">
                      <img className="strip" src={vista} alt="Skyfall" />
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
                  )}
                  <section className="panel roster">
                    <h2>
                      {r.state
                        ? "Standings"
                        : "Pilots " + r.pilots.length + "/6"}
                    </h2>
                    {r.state ? (
                      <>
                        <Standings room={r} />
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
                        <div className="seats">
                          {r.pilots.map((p) => (
                            <div
                              key={p.id}
                              className={"row" + (p.id === r.id ? " mine" : "")}
                            >
                              <Portrait skin={p.skin} />
                              {p.name}
                              {p.id === r.id ? " (you)" : ""}
                              <b
                                className={
                                  !p.id ? "captain" : p.ready ? "" : "pending"
                                }
                              >
                                {!p.id ? "Host" : p.ready ? "Ready" : "Waiting"}
                              </b>
                            </div>
                          ))}
                          {Array.from(
                            { length: Math.max(0, 6 - r.pilots.length) },
                            (_, i) => (
                              <div key={"seat" + i} className="row vacant">
                                <Users />
                                Open slot
                              </div>
                            ),
                          )}
                        </div>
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
                                <p>Share the invite with a friend to play.</p>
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
              ) : page === "How to play" ? (
                <section className="panel help">
                  <h2>
                    <Gamepad2 /> Skyfall
                  </h2>
                  <p>
                    Free For All · 2–6 players. Score the most eliminations
                    before time runs out.
                  </p>
                  <p>
                    {shortKey(prefs.keys.left)} / {shortKey(prefs.keys.right)}{" "}
                    to move · {shortKey(prefs.keys.up)} or Space to fly ·{" "}
                    {shortKey(prefs.keys.down)} to descend faster. Aim with the
                    mouse and hold click to fire.
                  </p>
                  <p>
                    Touch the {prefs.lefty ? "right" : "left"} stick to move and
                    fly. Drag the {prefs.lefty ? "left" : "right"} stick to aim
                    and fire.
                  </p>
                  <p>
                    {shortKey(prefs.keys.swap)} swaps a nearby blaster.{" "}
                    {shortKey(prefs.keys.toss)} throws a Starburst. Blue shields
                    absorb damage. Pulse fires quickly. Echo bounces once. Comet
                    hits harder. Collect gold ammo and press{" "}
                    {shortKey(prefs.keys.reload)} or tap Reload. Find another
                    blaster when empty. Ride the cyan updrafts or follow the
                    arrows underground.
                  </p>
                  <button className="gold" onClick={back}>
                    Got it
                  </button>
                </section>
              ) : (
                <>
                  <PilotPicker skin={skin} choose={select} waiting={waiting} />
                  <form
                    className="panel room-form"
                    onSubmit={(e) => {
                      e.preventDefault();
                      connect();
                    }}
                  >
                    <div className="room-summary">
                      <h2>Skyfall</h2>
                      <h3>
                        <Users />
                        Free For All · 2–6
                      </h3>
                    </div>
                    <label htmlFor="name">Pilot name</label>
                    <div className="flex items-center gap-3">
                      <Portrait skin={skin} />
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
                        <div className="code-field">
                          <div className="cells" aria-hidden="true">
                            {Array.from({ length: 5 }, (_, i) => (
                              <span className={code[i] ? "typed" : ""} key={i}>
                                {code[i] || "K7M4X"[i]}
                              </span>
                            ))}
                          </div>
                          <input
                            id="code"
                            autoComplete="off"
                            spellCheck={false}
                            className="tracking-widest"
                            maxLength={5}
                            value={code}
                            placeholder="K7M4X"
                            onChange={(e) =>
                              setCode(e.target.value.toUpperCase())
                            }
                            onPaste={(e) => {
                              const match = e.clipboardData
                                .getData("text")
                                .trim()
                                .match(/(?:^|\/join\/)([A-Z2-9]{5})\/?$/i);
                              if (match) {
                                e.preventDefault();
                                setCode(match[1].toUpperCase());
                              }
                            }}
                          />
                        </div>
                      </>
                    )}
                    <button className="major gold" disabled={waiting}>
                      {waiting ? "Connecting…" : page}
                    </button>
                    <p role="status">
                      {note ||
                        (import.meta.env.PROD
                          ? "Direct connection · WebRTC"
                          : "Local server only · WebRTC")}
                    </p>
                  </form>
                </>
              )}
            </div>
          </>
        )}
      </main>
      {mic}
      {modal}
    </>
  );
}
function Arena({
  room,
  exit,
  prefs,
  settings,
}: {
  room: Room;
  exit: () => void;
  prefs: Preferences;
  settings: () => void;
}) {
  const root = useRef<HTMLDivElement>(null);
  const [panel, show] = useState(""),
    [loaded, load] = useState(false),
    [progress, setProgress] = useState(0);
  const panelOpen = useRef(panel);
  panelOpen.current = panel;
  useEffect(() => {
    let live = true,
      dispose = () => {};
    import("./arena").then(({ mount }) => {
      if (live) {
        dispose = mount(
          root.current!,
          room,
          prefs,
          () => load(true),
          setProgress,
        );
      }
    });
    const key = (e: KeyboardEvent) => {
      if (document.querySelector("dialog[open]")) return;
      if (e.key === "Escape") {
        e.preventDefault();
        if (panelOpen.current) show("");
        else if (!e.repeat) settings();
        return;
      }
      if (e.target instanceof HTMLInputElement) return;
      if (
        e.code === prefs.keys.reload &&
        !e.repeat &&
        !e.ctrlKey &&
        !e.metaKey &&
        !panelOpen.current
      )
        room.input.reload = true;
      if (
        !e.repeat &&
        !e.ctrlKey &&
        !e.metaKey &&
        !e.altKey &&
        !panelOpen.current
      ) {
        if (e.code === prefs.keys.swap) room.input.swap = true;
        if (e.code === prefs.keys.toss) room.input.toss = true;
      }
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
  }, [room, prefs]);
  const s = room.state!,
    p = s.players.find((p) => p.id === room.id)!,
    target = nearbyBlaster(s, p),
    t = Math.ceil(s.time);
  function stick(left: boolean) {
    const move = (e: PointerEvent<HTMLDivElement>) => {
      const el = e.currentTarget;
      if (!el.hasPointerCapture(e.pointerId)) return;
      const rect = el.getBoundingClientRect(),
        r = rect.width / 2,
        [dx, dy] = gameAxes(
          e.clientX - rect.left - r,
          e.clientY - rect.top - r,
        ),
        x = ((dx / r) * prefs.sensitivity) / 60,
        y = ((dy / r) * prefs.sensitivity) / 60;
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
        <div>{left ? <ChevronsUp /> : <Crosshair />}</div>
      </div>
    );
  }
  return (
    <main
      className={prefs.lefty ? "arena southpaw" : "arena"}
      style={
        {
          "--stick-width": `min(calc(${prefs.stickSize * 0.375} * var(--game-vh)), calc(${prefs.stickSize * 0.35} * var(--game-vw)))`,
          "--stick-opacity": prefs.opacity / 100,
        } as React.CSSProperties
      }
    >
      <div
        ref={root}
        tabIndex={-1}
        className="absolute inset-0 cursor-crosshair outline-none"
      />
      <div className="metrics">
        {prefs.fps && room.fps + " FPS "}
        {prefs.ping &&
          (room.id === 0
            ? "Host"
            : room.ping == null
              ? "…"
              : room.ping + " ms")}
      </div>
      <div className="hud">
        <div className={"meters" + (p.hp <= 30 ? " danger" : "")}>
          <Portrait skin={p.skin} />
          <div className="rails">
            {(
              [
                ["Health", p.hp, Heart],
                ["Jetpack fuel", p.f, Zap],
              ] as const
            ).map(([label, value, Icon]) => (
              <div className="gauge" key={label}>
                <Icon />
                <div
                  className="track"
                  role="progressbar"
                  aria-label={label}
                  aria-valuenow={Math.round(value)}
                  aria-valuemin={0}
                  aria-valuemax={100}
                >
                  <div style={{ transform: "scaleX(" + value / 100 + ")" }} />
                </div>
              </div>
            ))}
          </div>
        </div>
        <div className={"round-clock" + (t <= 10 ? " final-seconds" : "")}>
          <strong>
            {s.overtime
              ? "Overtime"
              : String(Math.floor(t / 60)).padStart(2, "0") +
                ":" +
                String(t % 60).padStart(2, "0")}
          </strong>
          <small>{room.preview ? "Practice" : "Free For All"}</small>
        </div>
        <section className="flex gap-2">
          <button aria-label="Settings" onClick={settings}>
            <Settings />
          </button>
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
      {!p.wait && (
        <button
          className="supply"
          aria-label="Reload"
          disabled={
            !p.magazine ||
            p.magazine === capacity ||
            !p.reserve ||
            !!p.reloading
          }
          onClick={(e) => {
            room.input.reload = true;
            e.currentTarget.blur();
          }}
        >
          {p.magazine || p.reloading ? (
            <>
              <span style={{ color: models[p.model].color }}>{p.model}</span>
              <span className="charges">
                {Array.from({ length: capacity }, (_, n) => (
                  <i key={n} className={n < p.magazine ? "lit" : ""} />
                ))}
              </span>
              <b>
                {p.magazine} / {p.reserve}
              </b>
              <RotateCw />
              <small>
                {p.reloading
                  ? "Reloading"
                  : !p.reserve
                    ? "Find ammo"
                    : "Reload · " + shortKey(prefs.keys.reload)}
              </small>
              {p.reloading > 0 && (
                <i
                  className="loadbar"
                  style={{ width: 100 * (1 - p.reloading / reloadTime) + "%" }}
                />
              )}
            </>
          ) : (
            <span className="finder">
              Find a blaster{" "}
              {s.drops
                .filter((d) => d.kind === "blaster" && !d.wait)
                .sort(
                  (a, b) =>
                    Math.hypot(a.x - p.x, a.y - p.y) -
                    Math.hypot(b.x - p.x, b.y - p.y),
                )
                .slice(0, 1)
                .map((d) => (
                  <b
                    key={d.x}
                    style={{
                      display: "inline-block",
                      transform:
                        "rotate(" + Math.atan2(d.y - p.y, d.x - p.x) + "rad)",
                    }}
                  >
                    ➜
                  </b>
                ))}
            </span>
          )}
        </button>
      )}
      {!p.wait && p.magazine > 0 && (
        <button
          className="touch-reload"
          aria-label="Reload magazine"
          disabled={p.magazine === capacity || !p.reserve || !!p.reloading}
          onClick={() => {
            room.input.reload = true;
            root.current?.focus();
          }}
        >
          <RotateCw />
        </button>
      )}
      {p.shield > 0 && !p.wait && (
        <div className="shield-count">
          <i />
          {p.shield}
        </div>
      )}
      {!p.wait && (
        <button
          className="toss"
          aria-label="Throw Starburst"
          title="Throw Starburst (G)"
          disabled={!p.orbs}
          onClick={() => {
            room.input.toss = true;
            root.current?.focus();
          }}
        >
          <i />
          <kbd>{shortKey(prefs.keys.toss)}</kbd>
          {p.orbs}
        </button>
      )}
      {!p.wait && target && !!(p.magazine || p.reloading) && (
        <button
          className="swap"
          aria-label="Swap blaster"
          onClick={() => {
            room.input.swap = true;
            root.current?.focus();
          }}
        >
          <kbd>{shortKey(prefs.keys.swap)}</kbd>Swap · {target.model}
        </button>
      )}
      {stick(true)}
      {stick(false)}
      {!loaded && (
        <div className="launch" role="status">
          {room.id === 0 ? (
            <>
              <Flight reduced={prefs.reduced} />
              <img src={logo} width={2172} height={724} alt="reMiniMilitia" />
            </>
          ) : (
            <Avatar skin={room.profile.skin} />
          )}
          <div
            className="loading-track"
            role="progressbar"
            aria-label="Loading"
            aria-valuenow={Math.round(progress * 100)}
          >
            <i style={{ width: progress * 100 + "%" }} />
          </div>
          <h3>Loading</h3>
        </div>
      )}
      {loaded && p.wait > 0 && (
        <div className="respawn">Respawn in {Math.ceil(p.wait)}</div>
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
            <>
              <h2>Scoreboard</h2>
              <h3>Skyfall · Free For All</h3>
              <Standings room={room} />
            </>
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
