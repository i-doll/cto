import { build } from "esbuild";
import { cpSync, mkdirSync } from "fs";
import { dirname } from "path";
import { fileURLToPath } from "url";

const __dirname = dirname(fileURLToPath(import.meta.url));

await build({
  entryPoints: ["src/service-worker.ts"],
  bundle: true,
  outfile: "dist/service-worker.js",
  format: "esm",
  target: "chrome116",
  platform: "browser",
  sourcemap: true,
  minify: false,
});

// Copy static assets to dist/
mkdirSync("dist/icons", { recursive: true });
cpSync("manifest.json", "dist/manifest.json");
cpSync("icons", "dist/icons", { recursive: true });

console.log("Extension built to dist/");
