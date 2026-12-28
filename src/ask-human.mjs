import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import { messages } from "./messages.mjs";

// Two journals with addressable items: ASK-HUMAN (H-NN, questions and manual steps) and FEEDBACK
// (F-NN, observations about an implemented request, RFC-0012). An item is pending until its heading
// carries a closing status.
const JOURNALS = {
  "ASK-HUMAN": { prefix: "H", closed: new Set(["answered", "done", "declined", "cancelled"]), waiting: new Set(["open", "deferred"]), strict: true },
  FEEDBACK: { prefix: "F", closed: new Set(["done", "rejected", "duplicate"]), waiting: new Set(["open", "accepted"]), strict: false },
};

export const journalType = (name) => /^(?:\d{4}-)?FEEDBACK(?:-.*)?\.md$/i.test(name) ? "FEEDBACK"
  : /^(?:\d{4}-)?ASK-HUMAN(?:-.*)?\.md$/i.test(name) ? "ASK-HUMAN" : null;

// The item heading is the only source of status. Ambiguous entries stay visible for review.
// ASK-HUMAN is strict: every second-level heading must be an item. FEEDBACK also has a table of
// rounds, so only headings that start with "F-" are items there.
export function pendingItems(content, locale, type = "ASK-HUMAN") {
  const text = messages(locale).pending;
  const journal = JOURNALS[type];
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
    const title = line.trimStart().slice(2).trim();
    if (!journal.strict && !title.startsWith(`${journal.prefix}-`)) continue;
    found = true;
    const status = title.match(new RegExp(`^${journal.prefix}-\\d+ \\[([a-z]+)\\] \\S`))?.[1];
    if (!journal.closed.has(status)) {
      items.push({ line: index + 1, title: journal.waiting.has(status) ? title : `${text.review} ${title}` });
    }
  }
  if (!found && journal.strict) items.push({ line: 1, title: `${text.review} ${text.noHeadings}` });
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
      } else if (entry.isFile() && journalType(entry.name)) {
        const name = path.relative(root, file);
        for (const item of pendingItems(await readFile(file, "utf8"), locale, journalType(entry.name))) {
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
