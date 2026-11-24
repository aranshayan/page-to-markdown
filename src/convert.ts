import { Readability } from "@mozilla/readability";
import TurndownService from "turndown";
import { gfm } from "turndown-plugin-gfm";

export type Scope = "article" | "page" | "selection";

export interface Options {
  scope: Scope;
  frontmatter: boolean;
}

export interface Result {
  title: string;
  url: string;
  markdown: string;
  /** Which strategy produced the content. */
  source: "readability" | "page" | "selection";
  words: number;
}

const clean = (s: string): string => s.replace(/\r/g, "").replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();

function makeTurndown(): TurndownService {
  const td = new TurndownService({ headingStyle: "atx", codeBlockStyle: "fenced", bulletListMarker: "-", linkStyle: "inlined" });
  td.use(gfm);
  td.remove(["script", "style", "noscript", "iframe", "form", "button", "template"]);
  td.addRule("dropSvg", { filter: (node) => node.nodeName.toLowerCase() === "svg", replacement: () => "" });
  return td;
}

/** Rewrites relative links and images to absolute URLs so they still work once pasted elsewhere. */
export function absolutize(html: string, base: string, doc: Document): string {
  const holder = doc.implementation.createHTMLDocument("");
  holder.body.innerHTML = html;
  for (const [selector, attr] of [["a[href]", "href"], ["img[src]", "src"]] as const) {
    holder.body.querySelectorAll(selector).forEach((el) => {
      const raw = el.getAttribute(attr) ?? "";
      if (raw.startsWith("#") || /^(javascript|data|mailto|tel):/i.test(raw)) return;
      try {
        el.setAttribute(attr, new URL(raw, base).href);
      } catch {
        /* leave as is */
      }
    });
  }
  return holder.body.innerHTML;
}

export function yamlString(s: string): string {
  return `"${s.replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/\s+/g, " ").trim()}"`;
}

export function convert(doc: Document, url: string, opts: Options, selectionHtml?: string, now: Date = new Date()): Result {
  const td = makeTurndown();
  const pageTitle = doc.title?.trim() || url;
  let title = pageTitle;
  let html: string;
  let source: Result["source"];

  if (opts.scope === "selection") {
    if (!selectionHtml?.trim()) throw new Error("Nothing is selected on this page.");
    html = selectionHtml;
    source = "selection";
  } else if (opts.scope === "article") {
    // Readability mutates the document it is given, so work on a clone.
    const article = new Readability(doc.cloneNode(true) as Document, { charThreshold: 200 }).parse();
    if (article?.content && (article.textContent ?? "").trim().length > 200) {
      html = article.content;
      title = article.title?.trim() || pageTitle;
      source = "readability";
    } else {
      html = doc.body?.innerHTML ?? "";
      source = "page";
    }
  } else {
    html = doc.body?.innerHTML ?? "";
    source = "page";
  }

  let markdown = clean(td.turndown(absolutize(html, url, doc)));
  if (source !== "selection" && !/^#\s/.test(markdown)) markdown = `# ${title}\n\n${markdown}`;
  if (opts.frontmatter) {
    markdown = `---\ntitle: ${yamlString(title)}\nsource: ${yamlString(url)}\nclipped: ${now.toISOString()}\n---\n\n${markdown}`;
  }
  return { title, url, markdown, source, words: (markdown.match(/\S+/g) ?? []).length };
}
