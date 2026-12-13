import { maps, type MapId } from "./maps.ts";
import { activity, type Activity } from "./wildlife.ts";

export type MatchInfo = { map: MapId; minutes: number; mode: Activity };
export const validCode = (code: string) => /^[A-Z2-9]{5}$/.test(code);
export const invitePath = (code: string) => "/join/" + code;

// Old links remain usable. The room code is the only input taken from the URL.
export function readInvite(text: string) {
  const value = text.trim();
  if (validCode(value.toUpperCase())) return value.toUpperCase();
  try {
    return new URL(value, "https://game.invalid").pathname
      .match(/^\/join\/([A-Z2-9]{5})\/?$/i)?.[1]
      .toUpperCase();
  } catch {
    return;
  }
}

export function matchInfo(value: unknown): MatchInfo | undefined {
  if (!value || typeof value !== "object") return;
  const { map, mode, minutes } = value as MatchInfo;
  if (
    typeof map === "string" &&
    Object.hasOwn(maps, map) &&
    typeof mode === "string" &&
    Object.hasOwn(activity, mode) &&
    [3, 5, 10].includes(minutes)
  )
    return { map, mode, minutes };
}
