// Optional offline asset build. Deployments use the checked-in WebP and AVIF files.
// Always encode from the original PNG, never from an earlier WebP.
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const art = {
  sunset: [86],
  flight: [90],
  logo: [94],
  hangar: [80],
  "hangar-hd": [93],
  vista: [82],
  harbor: [84],
  sprites: [83],
  "sprites-hd": [94],
  // Keep the 4 x 2 sheets aligned to whole pixels per frame.
  base: [90, 1024, 512],
  supplies: [90, 768, 384],
  ledge: [88, 1152, 384],
  spring: [88, 1152, 384],
};
const names = process.argv.slice(2);
for (const name of names.length ? names : [...Object.keys(art), "loading"]) {
  if (name === "loading") {
    execFileSync(
      "ffmpeg",
      [
        "-v",
        "error",
        "-nostdin",
        "-y",
        "-i",
        "design/concepts-02/loading.png",
        "-vf",
        "scale=1024:576:flags=lanczos",
        "-c:v",
        "libaom-av1",
        "-pix_fmt",
        "yuv420p",
        "-crf",
        "40",
        "-still-picture",
        "1",
        "-cpu-used",
        "5",
        "src/art/loading.avif",
      ],
      { cwd: fileURLToPath(new URL("../", import.meta.url)), stdio: "inherit" },
    );
    continue;
  }
  if (!Object.hasOwn(art, name)) throw Error("Unknown asset " + name);
  const [quality, width, height] = art[name];
  const scale = width ? ["-vf", `scale=${width}:${height}:flags=lanczos`] : [];
  execFileSync(
    "ffmpeg",
    [
      "-v",
      "error",
      "-nostdin",
      "-y",
      "-i",
      `design/production/${name.replace(/-hd$/, "")}.png`,
      ...scale,
      "-c:v",
      "libwebp",
      "-compression_level",
      "6",
      "-quality",
      String(quality),
      `src/art/${name}.webp`,
    ],
    { cwd: fileURLToPath(new URL("../", import.meta.url)), stdio: "inherit" },
  );
}
