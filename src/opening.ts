import { useEffect, useState } from "react";
import logo from "./art/logo.webp";
import sunset from "./art/sunset.webp";
import flight from "./art/flight.webp";
import hangar from "./art/hangar.webp";
import sprites from "./art/sprites.webp";
import vista from "./art/vista.webp";

export { logo };
const homeArt = [sunset, flight, logo];
const roomArt = [hangar, sprites, vista];
// Netlify serves the same prerendered shell for home and invite URLs.
// Only build-time Vite asset URLs are interpolated into this early hint.
export const preloadOpening = `(location.pathname.startsWith("/join/") ? ${JSON.stringify(roomArt)} : ${JSON.stringify(homeArt)}).forEach(src => { new Image().src = src })`;

// Decode before mounting the menu so that the pilots and their animated
// exhaust appear in the same frame. A missing asset must never block play.
export function useOpeningArt(room: boolean) {
  const art = room ? roomArt : homeArt;
  const [ready, setReady] = useState<string[][]>([]);
  useEffect(() => {
    if (ready.includes(art)) return;
    let active = true;
    const show = () => {
      if (active) setReady((prev) => [...prev, art]);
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
    });
    return () => {
      active = false;
      clearTimeout(timeout);
    };
  }, [art, ready]);
  return ready.includes(art);
}
