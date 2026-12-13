import { useEffect, useState } from "react";
import logo from "./art/logo.webp";
import sunset from "./art/sunset.webp";
import flight from "./art/flight.webp";
import hangar from "./art/hangar.webp";
import sprites from "./art/sprites.webp";
import hangarHD from "./art/hangar-hd.webp";
import spritesHD from "./art/sprites-hd.webp";
import vista from "./art/vista.webp";
import harbor from "./art/harbor.webp";

export { logo };
const homeArt = [sunset, flight, logo];
const standard = [hangar, sprites, vista];
const sharp = [hangarHD, spritesHD, vista];
const highDensity = "(min-resolution: 2dppx)";
const roomArt =
  typeof window !== "undefined" && matchMedia(highDensity).matches
    ? sharp
    : standard;
const pickerArt = [...roomArt, harbor];
const dockArt = [roomArt[0], roomArt[1], harbor];
// Netlify serves the same prerendered shell for home and invite URLs.
// Only build-time Vite asset URLs are interpolated into this early hint.
export const preloadOpening = `(location.pathname.startsWith("/join/") ?
  (matchMedia("${highDensity}").matches ? ${JSON.stringify(sharp)} : ${JSON.stringify(standard)}) :
  ${JSON.stringify(homeArt)}).forEach(src => { new Image().src = src })`;

// Decode before mounting the menu so that the pilots and their animated
// exhaust appear in the same frame. A missing asset must never block play.
export function useOpeningArt(page: string, map?: string) {
  const art =
    page === "Create room"
      ? pickerArt
      : page === "Join room" || page === "Lobby"
        ? map === "harbor"
          ? dockArt
          : roomArt
        : homeArt;
  const [ready, setReady] = useState<string[][]>([]);
  useEffect(() => {
    if (ready.includes(art)) return;
    let active = true;
    const show = () => {
      if (active)
        setReady((prev) =>
          art === pickerArt ? [...prev, art, roomArt, dockArt] : [...prev, art],
        );
      active = false;
    };
    const timeout = window.setTimeout(show, 15000);
    const images = art.map((src) => {
      const image = new Image();
      image.src = src;
      return image.decode();
    });
    void Promise.allSettled([
      ...images,
      document.fonts.load('italic 900 24px "Barlow Condensed"'),
      document.fonts.load('700 16px "Barlow"'),
    ]).then(() => {
      clearTimeout(timeout);
      show();
      if (
        import.meta.env.PROD &&
        "serviceWorker" in navigator &&
        navigator.onLine
      ) {
        void navigator.serviceWorker.ready.then(({ active }) =>
          active?.postMessage({ art }),
        );
      }
    });
    return () => {
      active = false;
      clearTimeout(timeout);
    };
  }, [art, ready]);
  // Editing or pasting a code must not unmount the focused input while a
  // different map image decodes.
  return (
    ready.includes(art) ||
    (page === "Join room" &&
      (ready.includes(roomArt) || ready.includes(dockArt)))
  );
}
