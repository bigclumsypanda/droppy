import { fileURLToPath } from "node:url";

import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, loadEnv } from "vite";

import { SAFE_FRONTEND_ENV_NAMES } from "./src/Views/Config/AppConfig/Config/FrontendEnvNames.ts";
import { AppConfigLoader } from "./src/Views/Config/AppConfig/Models/AppConfigLoader.ts";

// Tauri expects a fixed dev server port unless TAURI_DEV_HOST is set.
const host = process.env.TAURI_DEV_HOST;

export default defineConfig(({ mode }) => {
  // Read all env files so unsupported VITE_* names can be rejected before
  // Vite has a chance to embed them or create a frontend artifact.
  const loadedEnv = loadEnv(mode, process.cwd(), "");
  AppConfigLoader.validateFrontendEnv(loadedEnv);

  const frontendDefinitions = Object.fromEntries(SAFE_FRONTEND_ENV_NAMES.map((name) => [
    `import.meta.env.${name}`,
    JSON.stringify(loadedEnv[name]),
  ]));

  const debug = process.env.TAURI_ENV_DEBUG ?? loadedEnv.TAURI_ENV_DEBUG;

  return {
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: {
        "@": fileURLToPath(new URL("./src", import.meta.url)),
      },
    },
    // Prevent Vite from obscuring Rust errors.
    clearScreen: false,
    server: {
      port: 1420,
      strictPort: true,
      host: host || false,
      hmr: host ? { protocol: "ws", host, port: 1421 } : undefined,
      watch: {
        // Rust has its own watcher; a change to tests, scripts or docs would otherwise reload the running app.
        ignored: ["**/src-tauri/**", "**/voice-engines/**", "**/tests/**", "**/scripts/**", "**/coverage/**", "**/*.md"],
      },
    },
    // No broad prefix exposure: only the explicit values above are defined.
    envPrefix: [],
    define: frontendDefinitions,
    build: {
      target: "es2021",
      minify: !debug ? "esbuild" : false,
      sourcemap: !!debug,
      rolldownOptions: {
        // Content-hashed names only: the files are cached by content, and a
        // name derived from the source module adds nothing at runtime.
        output: {
          entryFileNames: "assets/[hash].js",
          chunkFileNames: "assets/[hash].js",
          assetFileNames: "assets/[hash][extname]",
        },
      },
    },
  };
});
