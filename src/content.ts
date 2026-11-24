import { convert, type Options, type Result } from "./convert.js";

declare global {
  interface Window {
    __p2m?: (opts: Options) => Result;
  }
}

function selectionHtml(): string {
  const sel = window.getSelection();
  if (!sel || sel.rangeCount === 0 || sel.isCollapsed) return "";
  const box = document.createElement("div");
  for (let i = 0; i < sel.rangeCount; i++) box.appendChild(sel.getRangeAt(i).cloneContents());
  return box.innerHTML;
}

// Injected on demand by the popup (activeTab); it does nothing until called.
window.__p2m = (opts: Options): Result => convert(document, location.href, opts, opts.scope === "selection" ? selectionHtml() : undefined);
