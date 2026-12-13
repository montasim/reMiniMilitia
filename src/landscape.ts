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
