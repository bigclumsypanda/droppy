import { existsSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig, loadEnv, type Plugin } from "vite";

const here = dirname(fileURLToPath(import.meta.url));

/**
 * The site draws the real companion from the app's own source. In the repository the site lives in `site/` beside
 * `src/`; elsewhere set DROPPY_APP_SRC to the app's `src` folder.
 */
function appSource(env: Record<string, string>): string
{
  const marker = "Views/Models/Voice/CompanionRenderer.ts";
  const candidates = [env["DROPPY_APP_SRC"], process.env["DROPPY_APP_SRC"], resolve(here, "../src")].filter((path): path is string => Boolean(path));
  const found = candidates.find((path) => existsSync(resolve(path, marker)));

  if (found === undefined) {
    throw new Error(`The app's source was not found (looked in ${candidates.join(", ")}). Set DROPPY_APP_SRC to the app's src folder.`);
  }

  return resolve(found);
}

const BASE = "/droppy/";

/** Links and pictures in the pages are written from the site's root; they are served under the base path. */
function basePaths(): Plugin
{
  const rooted = new RegExp(String.raw`\b(href|src|poster)="/(?!/|droppy/)`, "g");

  return {
    name: "droppy-base-paths",
    transformIndexHtml: {
      order: "post",
      handler: (html) => html.replace(rooted, `$1="${BASE}`),
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, here, "");

  return {
    base: BASE,
    plugins: [basePaths()],
    // The promo film shows only once its render is placed in public/film/ (droppy.mp4 and poster.jpg).
    define: { __HAS_FILM__: JSON.stringify(existsSync(resolve(here, "public/film/droppy.mp4"))) },
    resolve: { alias: { "@": appSource(env) } },
    server: { port: 4310, strictPort: true, fs: { allow: [here, appSource(env)] } },
    preview: { port: 4311, strictPort: true },
    build: {
      target: "es2022",
      rollupOptions: {
        input: {
          home: resolve(here, "index.html"),
          meet: resolve(here, "meet/index.html"),
          inside: resolve(here, "inside/index.html"),
          download: resolve(here, "download/index.html"),
        },
      },
    },
  };
});
