import { gameAxes } from "./landscape";
import { useEffect, useRef } from "react";

// Keep each pilot and its two exhaust plumes in the same local coordinate space.
export function Flight({
  solo = false,
  reduced = false,
}: {
  solo?: boolean;
  reduced?: boolean;
}) {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const scene = root.current!;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)");
    const pilots = Array.from(
      scene.querySelectorAll<HTMLElement>(".flyer"),
    ).map((el, index) => ({
      el,
      ctx: el.querySelector("canvas")!.getContext("2d")!,
      wing: index === 0,
    }));
    let tx = 0,
      ty = 0,
      x = 0,
      y = 0,
      frame = 0,
      last = 0;
    const pointer = (e: PointerEvent) => {
      if (e.pointerType === "mouse") {
        [tx, ty] = gameAxes(
          e.clientX / innerWidth - 0.5,
          e.clientY / innerHeight - 0.5,
        );
      }
    };
    const reset = () => {
      tx = ty = 0;
    };
    function render(ms: number) {
      const still = reduced || reduce.matches,
        t = still ? 0 : ms * 0.001;
      const blend = 1 - Math.exp(-Math.min(60, ms - last) * 0.005);
      last = ms;
      x += (tx - x) * blend;
      y += (ty - y) * blend;
      for (const { el, ctx: c, wing } of pilots) {
        const phase = wing ? t * 1.84 + 1 : t * 1.45;
        const dx =
          (wing ? 2.9 : 1.45) * Math.sin(phase * 0.71) + x * (wing ? 3 : 6);
        const dy = (wing ? 5 : 2.4) * Math.sin(phase) + y * (wing ? 5 : 8);
        el.style.transform = still
          ? "none"
          : `translate(${dx}%,${dy}%) rotate(${Math.cos(phase) * (wing ? 3 : 1.65) + x * 2}deg)`;
        c.clearRect(0, 0, 440, 460);
        for (const [u, v] of wing
          ? [
              [219, 201],
              [242, 211],
            ]
          : [
              [219, 204],
              [247, 221],
            ]) {
          c.save();
          c.translate(u, v);
          c.rotate(0.54 + 0.035 * Math.cos(phase));
          const length = wing ? 203 : 241;
          const gradient = c.createLinearGradient(0, 0, 0, length);
          gradient.addColorStop(0, "#ffffff");
          gradient.addColorStop(0.27, "#65ffff");
          gradient.addColorStop(1, "#00cdff00");
          c.fillStyle = gradient;
          c.shadowColor = "#04eaff";
          c.shadowBlur = 13;
          c.beginPath();
          c.moveTo(-9, -5);
          c.lineTo(-20, 52);
          c.lineTo(-11, 46);
          c.lineTo(-7, length);
          c.lineTo(14, 45);
          c.lineTo(19, 58);
          c.lineTo(10, -5);
          c.fill();
          c.shadowBlur = 0;
          c.fillStyle = "#e9ffff";
          c.beginPath();
          c.moveTo(-6, 0);
          c.lineTo(0, 90 + 16 * Math.sin(32 * t + v));
          c.lineTo(7, 0);
          c.fill();
          for (let k = 0; k < 12; k++) {
            const f = (k * 0.381 + t * (1.5 + (k % 4) * 0.15)) % 1;
            c.globalAlpha = 1 - f;
            c.fillRect(
              (k % 2 ? 1 : -1) * (14 + f * (k % 5) * 8),
              10 + f * length,
              1.7,
              5 + k,
            );
          }
          c.restore();
        }
      }
      if (!still) frame = requestAnimationFrame(render);
    }
    function restart() {
      cancelAnimationFrame(frame);
      render(performance.now());
    }
    restart();
    reduce.addEventListener("change", restart);
    window.addEventListener("pointermove", pointer);
    window.addEventListener("blur", reset);
    return () => {
      cancelAnimationFrame(frame);
      reduce.removeEventListener("change", restart);
      window.removeEventListener("pointermove", pointer);
      window.removeEventListener("blur", reset);
    };
  }, [reduced]);
  return (
    <div
      ref={root}
      className={"flight" + (solo ? " solo" : "")}
      aria-hidden="true"
    >
      {["wing", "lead"].slice(0, solo ? 1 : 2).map((name) => (
        <div key={name} className={"flyer " + name}>
          <canvas width="440" height="460" />
          <div className="cutout" />
        </div>
      ))}
    </div>
  );
}
