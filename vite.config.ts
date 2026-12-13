import { defineConfig } from "vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";
import { signal } from "./signaling.ts";
export default defineConfig({
  server: { port: 3000 },
  // Skyfall uses its own simulation and doesn't need Phaser's Matter engine.
  resolve: {
    alias: [
      { find: /^phaser$/, replacement: "phaser/dist/phaser-arcade-physics.js" },
    ],
  },
  plugins: [
    {
      name: "local-signal",
      configureServer(server) {
        if (server.httpServer)
          signal(server.httpServer as import("node:http").Server);
      },
    },
    tailwind(),
    tanstackStart({ spa: { enabled: true } }),
    react(),
  ],
});
