import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

for (const size of [32, 180, 192, 512]) {
  const name = size === 180 ? "apple-touch-icon" : "icon-" + size;
  execFileSync(
    "ffmpeg",
    [
      "-v",
      "error",
      "-nostdin",
      "-y",
      "-i",
      "design/production/app-icon.png",
      "-vf",
      `scale=${size}:${size}:flags=lanczos`,
      "-pix_fmt",
      "rgb24",
      "-compression_level",
      "9",
      `public/${name}.png`,
    ],
    { cwd: fileURLToPath(new URL("../", import.meta.url)), stdio: "inherit" },
  );
}
