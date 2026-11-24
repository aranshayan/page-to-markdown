import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { JSDOM } from "jsdom";
import { beforeAll, describe, expect, it } from "vitest";
import { absolutize, convert, yamlString } from "../src/convert.js";
import { filenameFor, slugify } from "../src/util.js";

const root = fileURLToPath(new URL("..", import.meta.url));
const URL_ = "https://example.com/blog/post";
const html = `<!doctype html><html><head><title>My "Great" Post | Example</title></head><body>
<header><nav><a href="/">Home</a><a href="/about">About</a></nav></header>
<main><article><h1>My Great Post</h1>
<p>${"This paragraph is real article content with enough words to pass the threshold. ".repeat(8)}</p>
<p>Read the <a href="/docs/start">docs</a>, an <a href="#frag">anchor</a> and <a href="mailto:a@b.c">mail</a>.</p>
<img src="img/pic.png" alt="Pic">
<pre><code>const x = 1;</code></pre>
<table><tr><th>A</th><th>B</th></tr><tr><td>1</td><td>2</td></tr></table>
<svg><text>ICON</text></svg><script>alert('evil')</script><button>Share</button>
</article></main><footer>Cookie banner junk</footer></body></html>`;

const doc = () => new JSDOM(html, { url: URL_ }).window.document;

describe("convert", () => {
  it("extracts the article without chrome, scripts or svg", () => {
    const r = convert(doc(), URL_, { scope: "article", frontmatter: false });
    expect(r.source).toBe("readability");
    expect(r.markdown).toContain("real article content");
    expect(r.markdown).not.toMatch(/Cookie banner|alert\(|ICON|Share/);
    expect(r.markdown.startsWith('# My "Great" Post | Example')).toBe(true);
  });

  it("keeps links absolute, anchors and mailto untouched, code and tables as Markdown", () => {
    const md = convert(doc(), URL_, { scope: "article", frontmatter: false }).markdown;
    expect(md).toContain("[docs](https://example.com/docs/start)");
    expect(md).toContain("![Pic](https://example.com/blog/img/pic.png)");
    expect(md).toContain("](#frag)");
    expect(md).toContain("](mailto:a@b.c)");
    expect(md).toContain("```\nconst x = 1;\n```");
    expect(md).toContain("| A | B |");
  });

  it("converts the full page when asked", () => {
    const r = convert(doc(), URL_, { scope: "page", frontmatter: false });
    expect(r.source).toBe("page");
    expect(r.markdown).toContain("Cookie banner junk");
    expect(r.markdown).toContain("[Home](https://example.com/)");
  });

  it("converts a selection and errors when empty", () => {
    const r = convert(doc(), URL_, { scope: "selection", frontmatter: false }, "<p>Just <b>this</b> bit</p>");
    expect(r).toMatchObject({ source: "selection", markdown: "Just **this** bit" });
    expect(() => convert(doc(), URL_, { scope: "selection", frontmatter: false }, "  ")).toThrow(/Nothing is selected/);
  });

  it("adds safe YAML front matter", () => {
    const r = convert(doc(), URL_, { scope: "article", frontmatter: true }, undefined, new Date("2026-01-02T03:04:05Z"));
    expect(r.markdown.startsWith('---\ntitle: "My \\"Great\\" Post | Example"\nsource: "https://example.com/blog/post"\nclipped: 2026-01-02T03:04:05.000Z\n---\n\n# My "Great" Post | Example')).toBe(true);
    expect(yamlString('He said "hi"\nthere \\')).toBe('"He said \\"hi\\" there \\\\"');
  });

  it("does not mutate the page and falls back for non-articles", () => {
    const d = doc();
    const before = d.documentElement.outerHTML;
    convert(d, URL_, { scope: "article", frontmatter: false });
    expect(d.documentElement.outerHTML).toBe(before);
    const tiny = new JSDOM("<title>T</title><body><p>short</p></body>", { url: URL_ }).window.document;
    expect(convert(tiny, URL_, { scope: "article", frontmatter: false })).toMatchObject({ source: "page", markdown: "# T\n\nshort" });
  });

  it("absolutize ignores bad URLs", () => {
    expect(absolutize('<a href="http://[bad">x</a>', URL_, doc())).toContain("http://[bad");
  });
});

describe("util", () => {
  it("slugifies titles into safe file names", () => {
    expect(slugify("My “Great” Post — Éclair!")).toBe("my-great-post-eclair");
    expect(slugify("../../etc/passwd")).toBe("etc-passwd");
    expect(slugify("???")).toBe("page");
    expect(slugify("x".repeat(200)).length).toBeLessThanOrEqual(60);
    expect(filenameFor("Hello World")).toBe("hello-world.md");
    expect(slugify("سلام دنیا")).toBe("سلام-دنیا");
  });
});

describe("built extension", () => {
  beforeAll(() => void execFileSync("node", ["scripts/build.mjs"], { cwd: root, stdio: "ignore" }), 60_000);

  it("the real content.js bundle runs in a DOM and converts a page", () => {
    const { window } = new JSDOM(html, { url: URL_, runScripts: "outside-only" });
    window.eval(readFileSync(join(root, "dist/content.js"), "utf8"));
    const r = (window as unknown as { __p2m: (o: unknown) => { markdown: string; source: string } }).__p2m({ scope: "article", frontmatter: false });
    expect(r.source).toBe("readability");
    expect(r.markdown).toContain("[docs](https://example.com/docs/start)");
  });

  it("selection works through the bundle", () => {
    const dom = new JSDOM(html, { url: URL_, runScripts: "outside-only" });
    const w = dom.window;
    w.eval(readFileSync(join(root, "dist/content.js"), "utf8"));
    const range = w.document.createRange();
    range.selectNodeContents(w.document.querySelector("h1")!);
    w.getSelection()!.removeAllRanges();
    w.getSelection()!.addRange(range);
    const r = (w as unknown as { __p2m: (o: unknown) => { markdown: string } }).__p2m({ scope: "selection", frontmatter: false });
    expect(r.markdown).toBe("My Great Post"); // the selection is the h1's contents, not the h1 element
  });

  it("manifest is minimal and consistent", () => {
    const m = JSON.parse(readFileSync(join(root, "dist/manifest.json"), "utf8"));
    const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
    expect(m.manifest_version).toBe(3);
    expect(m.version).toBe(pkg.version);
    expect(m.permissions.sort()).toEqual(["activeTab", "clipboardWrite", "scripting"]);
    for (const k of ["host_permissions", "content_scripts", "background", "web_accessible_resources", "externally_connectable", "content_security_policy"]) expect(m[k], k).toBeUndefined();
    for (const f of [m.action.default_popup, ...Object.values(m.icons), ...Object.values(m.action.default_icon)] as string[]) expect(existsSync(join(root, "dist", f)), f).toBe(true);
  });

  it("ships no remote code, eval or inline script", () => {
    const popupHtml = readFileSync(join(root, "dist/popup.html"), "utf8");
    expect(popupHtml).not.toMatch(/<script(?![^>]*\bsrc=)/);
    expect(popupHtml).not.toMatch(/(src|href)="https?:/);
    for (const f of ["content.js", "popup.js"]) {
      const js = readFileSync(join(root, "dist", f), "utf8");
      expect(js, f).not.toMatch(/\beval\(|new Function\(/);
      expect(js, f).not.toMatch(/fetch\(|XMLHttpRequest|sendBeacon|WebSocket/);
    }
  });
});
