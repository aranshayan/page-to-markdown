/** Safe, readable file name from a page title. */
export function slugify(title: string, max = 60): string {
  const s = title
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, max)
    .replace(/-+$/g, "");
  return s || "page";
}

export const filenameFor = (title: string): string => `${slugify(title)}.md`;
