import { mkdir, readdir, rm, stat } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";

export async function exists(filePath) {
  try {
    await stat(filePath);
    return true;
  } catch {
    return false;
  }
}

export async function isDirectory(filePath) {
  try {
    return (await stat(filePath)).isDirectory();
  } catch {
    return false;
  }
}

const ignoredNames = new Set([".DS_Store", "Thumbs.db"]);

export async function filesRecursively(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = [];
  for (const entry of entries.sort((left, right) => left.name.localeCompare(right.name))) {
    if (ignoredNames.has(entry.name)) continue;
    const entryPath = path.join(directory, entry.name);
    if (entry.isDirectory()) files.push(...await filesRecursively(entryPath));
    if (entry.isFile()) files.push(entryPath);
  }
  return files;
}

export async function subdirectories(directory) {
  if (!await isDirectory(directory)) return [];
  const entries = await readdir(directory, { withFileTypes: true });
  return entries.filter((entry) => entry.isDirectory()).map((entry) => entry.name).sort();
}

export const toPosix = (filePath) => filePath.split(path.sep).join("/");

// Markdown gets a generated marker and template variables; every other file is copied byte for byte.
export const isMarkdown = (filePath) => /\.(md|mdc)$/i.test(filePath);

export function expandHome(filePath) {
  if (filePath === "~") return os.homedir();
  if (filePath.startsWith("~/")) return path.join(os.homedir(), filePath.slice(2));
  return filePath;
}

export function parseFrontmatter(markdown) {
  if (!markdown.startsWith("---\n")) return { attributes: {}, metadata: {}, body: markdown };
  const end = markdown.indexOf("\n---\n", 4);
  if (end === -1) return { attributes: {}, metadata: {}, body: markdown };
  const attributes = {};
  // The nested "metadata" block of the Agent Skills format (metadata.version, ADR-0010 section 2.7).
  const metadata = {};
  const lines = markdown.slice(4, end).split("\n");
  for (let index = 0; index < lines.length; index += 1) {
    const match = lines[index].match(/^([A-Za-z][A-Za-z0-9_-]*):\s*(.*)$/);
    if (!match) continue;
    let value = match[2].trim();
    if (match[1] === "metadata" && !value) {
      while (index + 1 < lines.length && /^\s+\S/.test(lines[index + 1])) {
        const nested = lines[index + 1].match(/^\s+([A-Za-z][A-Za-z0-9_-]*):\s*(.*)$/);
        if (nested) metadata[nested[1]] = nested[2].trim().replace(/^['"]|['"]$/g, "");
        index += 1;
      }
    }
    // YAML block scalar (description: >- / |): collect the indented lines that follow.
    const block = value.match(/^([>|])[+-]?$/);
    if (block) {
      const parts = [];
      while (index + 1 < lines.length && /^\s+\S/.test(lines[index + 1])) {
        parts.push(lines[index + 1].trim());
        index += 1;
      }
      value = parts.join(block[1] === ">" ? " " : "\n");
    }
    attributes[match[1]] = value.replace(/^['"]|['"]$/g, "");
  }
  return { attributes, metadata, body: markdown.slice(end + 5) };
}

export function git(cwd, args, options = {}) {
  return spawnSync("git", args, {
    cwd,
    encoding: "utf8",
    env: { ...process.env, GIT_TERMINAL_PROMPT: "0" },
    ...options,
  });
}

const sleep = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds));

// An exclusive lock folder: a watcher, a session hook and a git hook may sync the same project at once.
// A lock older than a minute is left over from a crashed run and is taken over.
export async function withLock(lock, action, { timeout = 15000 } = {}) {
  await mkdir(path.dirname(lock), { recursive: true });
  const started = Date.now();
  for (;;) {
    try {
      await mkdir(lock);
      break;
    } catch (error) {
      if (error.code !== "EEXIST") throw error;
      const age = Date.now() - (await stat(lock).catch(() => ({ mtimeMs: Date.now() }))).mtimeMs;
      if (age > 60000) {
        await rm(lock, { recursive: true, force: true });
        continue;
      }
      if (Date.now() - started > timeout) throw new Error(`another sync is running (lock ${lock})`);
      await sleep(100);
    }
  }
  try {
    return await action();
  } finally {
    await rm(lock, { recursive: true, force: true });
  }
}
