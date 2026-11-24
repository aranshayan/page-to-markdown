import type { Options, Result, Scope } from "./convert.js";
import { filenameFor } from "./util.js";

const $ = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;
const status = $("status");
const preview = $<HTMLTextAreaElement>("preview");
const copyBtn = $<HTMLButtonElement>("copy");
const saveBtn = $<HTMLButtonElement>("save");
let current: Result | null = null;

function loadOptions(): Options {
  try {
    const saved = JSON.parse(localStorage.getItem("p2m-options") ?? "{}") as Partial<Options>;
    return { scope: saved.scope ?? "article", frontmatter: saved.frontmatter ?? false };
  } catch {
    return { scope: "article", frontmatter: false };
  }
}

function readOptions(): Options {
  const scope = (document.querySelector<HTMLInputElement>('input[name="scope"]:checked')?.value ?? "article") as Scope;
  const opts = { scope, frontmatter: $<HTMLInputElement>("frontmatter").checked };
  try {
    localStorage.setItem("p2m-options", JSON.stringify(opts));
  } catch {
    /* storage unavailable: options just won't persist */
  }
  return opts;
}

function show(message: string, error = false): void {
  status.textContent = message;
  status.className = error ? "error" : "";
}

async function run(): Promise<void> {
  current = null;
  copyBtn.disabled = saveBtn.disabled = true;
  preview.value = "";
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab?.id) throw new Error("No active tab.");
    await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ["content.js"] });
    const [injection] = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: (o: Options) => window.__p2m!(o),
      args: [readOptions()],
    });
    const result = injection?.result as Result | undefined;
    if (!result) throw new Error("Could not read this page.");
    current = result;
    preview.value = result.markdown;
    copyBtn.disabled = saveBtn.disabled = false;
    show(`${result.words.toLocaleString()} words · ${result.source}`);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    show(/Cannot access|extensions gallery|cannot be scripted|Missing host permission/i.test(msg) ? "This page can't be read (browser-internal or store page)." : msg, true);
  }
}

copyBtn.addEventListener("click", async () => {
  if (!current) return;
  try {
    await navigator.clipboard.writeText(current.markdown);
    show("Copied to clipboard");
  } catch {
    preview.select();
    show("Copy failed — press Ctrl/⌘+C to copy the selected text", true);
  }
});

saveBtn.addEventListener("click", () => {
  if (!current) return;
  const url = URL.createObjectURL(new Blob([current.markdown], { type: "text/markdown;charset=utf-8" }));
  const a = Object.assign(document.createElement("a"), { href: url, download: filenameFor(current.title) });
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  show(`Saved ${a.download}`);
});

const initial = loadOptions();
document.querySelector<HTMLInputElement>(`input[name="scope"][value="${initial.scope}"]`)!.checked = true;
$<HTMLInputElement>("frontmatter").checked = initial.frontmatter;
for (const el of document.querySelectorAll("input")) el.addEventListener("change", () => void run());
void run();
