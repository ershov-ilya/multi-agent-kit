import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import { messages } from "./messages.mjs";

const closed = new Set(["answered", "done", "declined", "cancelled"]);

// The item heading is the only source of status. Ambiguous entries stay visible for review.
export function pendingItems(content, locale) {
  const text = messages(locale).pending;
  const items = [];
  let fence;
  let found = false;
  for (const [index, line] of content.split(/\r?\n/).entries()) {
    if (fence) {
      if (fence.test(line)) fence = undefined;
      continue;
    }
    const start = line.match(/^ {0,3}(`{3,}|~{3,})/);
    if (start) {
      fence = new RegExp(`^ {0,3}${start[1][0]}{${start[1].length},}\\s*$`);
      continue;
    }
    if (!/^ {0,3}##\s+/.test(line)) continue;
    found = true;
    const title = line.trimStart().slice(2).trim();
    const status = title.match(/^H-\d+ \[([a-z]+)\] \S/)?.[1];
    if (!closed.has(status)) {
      const review = status !== "open" && status !== "deferred";
      items.push({ line: index + 1, title: review ? `${text.review} ${title}` : title });
    }
  }
  if (!found) items.push({ line: 1, title: `${text.review} ${text.noHeadings}` });
  return items;
}

// Read files directly, including nested phases. Never refresh an index during an audit.
export async function pendingReport(root, directory, locale) {
  const rows = [];
  async function visit(folder) {
    const entries = await readdir(folder, { withFileTypes: true });
    for (const entry of entries) {
      const file = path.join(folder, entry.name);
      if (entry.isDirectory()) {
        if (entry.name !== ".git" && entry.name !== "node_modules") await visit(file);
      } else if (entry.isFile() && /^(?:\d{4}-)?ASK-HUMAN(?:-.*)?\.md$/i.test(entry.name)) {
        const name = path.relative(root, file);
        for (const item of pendingItems(await readFile(file, "utf8"), locale)) {
          rows.push(`${name}:${item.line} ${item.title}`);
        }
      }
    }
  }
  try {
    await visit(directory);
  } catch (error) {
    if (error.code !== "ENOENT" || error.path !== directory) throw error;
  }
  return rows.sort().join("\n") || messages(locale).pending.empty;
}
