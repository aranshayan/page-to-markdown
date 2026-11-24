import JSZip from "jszip";
import { readdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const dist = join(root, "dist");
const { version } = JSON.parse(await readFile(join(root, "manifest.json"), "utf8"));
const zip = new JSZip();
async function add(dir, prefix = "") {
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) await add(p, `${prefix}${e.name}/`);
    else zip.file(`${prefix}${e.name}`, await readFile(p));
  }
}
await add(dist);
const out = join(root, `page-to-markdown-${version}.zip`);
await writeFile(out, await zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE" }));
console.log(`wrote ${out}`);
