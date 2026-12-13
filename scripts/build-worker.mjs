import { createHash } from "node:crypto";
import { readFileSync, readdirSync, writeFileSync } from "node:fs";

const out = "dist/client";
const core = readdirSync(out + "/assets")
  .filter(
    (name) =>
      /\.(css|woff2|avif)$/.test(name) ||
      /^(App|index|routes|join\._code)-.+\.js$/.test(name),
  )
  .map((name) => "/assets/" + name);
const worker = readFileSync("scripts/service-worker.js", "utf8");
const version = createHash("sha256")
  .update(readFileSync(out + "/_shell.html"))
  .update(JSON.stringify(core))
  .update(worker)
  .digest("hex")
  .slice(0, 16);
writeFileSync(
  out + "/sw.js",
  `const CACHE = "remini-shell-${version}";\nconst CORE = ${JSON.stringify(core)};\n` +
    worker,
);
