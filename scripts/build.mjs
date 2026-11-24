import { build } from "esbuild";
import { cp, mkdir, rm } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const dist = `${root}dist`;
await rm(dist, { recursive: true, force: true });
await mkdir(dist, { recursive: true });

await build({
  entryPoints: { content: `${root}src/content.ts`, popup: `${root}src/popup.ts` },
  outdir: dist,
  bundle: true,
  format: "iife",
  target: ["chrome110", "firefox128"],
  minify: true,
  legalComments: "none",
  logLevel: "warning",
});
for (const f of ["manifest.json", "popup.html", "popup.css", "LICENSE"]) await cp(`${root}${f}`, `${dist}/${f}`);
await cp(`${root}icons`, `${dist}/icons`, { recursive: true });
console.log("built dist/");
