import { defineConfig } from "vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// The Timmylist v3: a TanStack Start app built as a static single-page site (SPA mode), served by
// Cloudflare Pages next to the existing Pages Functions in ../functions (the API, Discord login, embeds).
export default defineConfig({
  server: { port: 3000 },
  build: { assetsDir: "_app" },
  plugins: [
    tailwindcss(),
    tanstackStart({ spa: { enabled: true, prerender: { outputPath: "/index.html" } } }),
    viteReact(),
  ],
});
