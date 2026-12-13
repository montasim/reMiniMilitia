// Map screen positions and deltas back to the clockwise-rotated game.
export function gameAxes(x: number, y: number) {
  return matchMedia("(pointer: coarse) and (orientation: portrait)").matches
    ? [y, -x]
    : [x, y];
}

export function installed() {
  return (
    matchMedia("(display-mode: standalone), (display-mode: fullscreen)")
      .matches ||
    !!(navigator as Navigator & { standalone?: boolean }).standalone
  );
}

// On iOS the installed viewport can be shorter than the CSS large viewport.
// Measure before the portrait rotation. Don't resize the whole game when
// typing or pinching, which would move the focused input out from under iOS.
export function trackViewport() {
  const root = document.documentElement;
  const viewport = window.visualViewport;
  const touch = matchMedia("(pointer: coarse)");
  const update = () => {
    if (!touch.matches || !installed()) {
      root.style.removeProperty("--visible-vh");
      return;
    }
    const height = viewport?.height || window.innerHeight;
    if ((viewport && viewport.scale !== 1) || height < window.innerHeight * 0.8)
      return;
    root.style.setProperty("--visible-vh", height / 100 + "px");
  };
  update();
  viewport?.addEventListener("resize", update);
  window.addEventListener("resize", update);
  window.addEventListener("pageshow", update);
  document.addEventListener("fullscreenchange", update);
  return () => {
    viewport?.removeEventListener("resize", update);
    window.removeEventListener("resize", update);
    window.removeEventListener("pageshow", update);
    document.removeEventListener("fullscreenchange", update);
    root.style.removeProperty("--visible-vh");
  };
}

export function syncFullscreen() {
  // Browser lock is optional. CSS keeps the same layout if it is unavailable.
  const orientation = screen.orientation as ScreenOrientation & {
    lock?: (mode: "landscape") => Promise<void>;
  };
  if (
    (document.fullscreenElement || installed()) &&
    matchMedia("(pointer: coarse)").matches
  )
    void orientation?.lock?.("landscape").catch(() => {});
}
