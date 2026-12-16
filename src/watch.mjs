import { watch as watchPath } from "node:fs";
import { readdir, realpath } from "node:fs/promises";
import path from "node:path";
import { CONFIG_FILE, loadConfig } from "./config.mjs";
import { resolveSources } from "./sources.mjs";
import { exists, isDirectory } from "./util.mjs";

// Every project of a tree: the subprojects first, then the root (the order sync uses).
export async function projectsOf(root) {
  const config = await loadConfig(root);
  const projects = [];
  for (const subproject of config.subprojects) {
    const subRoot = path.join(root, subproject.path);
    if (await exists(path.join(subRoot, CONFIG_FILE))) projects.push(subRoot);
  }
  projects.push(root);
  return projects;
}

// What a change can come from: each project's config, its local layer and every source connected by
// "path". Installed packages and git caches change only through "sync --update".
export async function watchedPaths(root) {
  const entries = [];
  for (const project of await projectsOf(root)) {
    const config = await loadConfig(project);
    entries.push({ directory: project, file: CONFIG_FILE, project });
    if (config.local) entries.push({ directory: path.join(project, config.local), project });
    for (const source of await resolveSources(project, config, { warn: () => {} })) {
      if (source.mode === "path") entries.push({ directory: path.join(source.directory, "packs"), project });
    }
  }
  return entries;
}

// True when a file edited by a tool can change generated files: session hooks skip every other edit.
export async function affects(root, file) {
  const absolute = await canonical(path.resolve(root, file));
  for (const entry of await watchedPaths(root)) {
    const directory = await canonical(entry.directory);
    if (entry.file ? absolute === path.join(directory, entry.file) : absolute.startsWith(`${directory}${path.sep}`)) return true;
  }
  return false;
}

// Tools may report a path through a symlink (/var and /private/var on macOS): compare real paths, using
// the nearest existing parent for a file that is already gone.
async function canonical(file) {
  try {
    return await realpath(file);
  } catch {
    const parent = path.dirname(file);
    return parent === file ? file : path.join(await canonical(parent), path.basename(file));
  }
}

async function directoriesBelow(directory) {
  const found = [directory];
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    if (entry.isDirectory() && entry.name !== ".git" && entry.name !== "node_modules") found.push(...await directoriesBelow(path.join(directory, entry.name)));
  }
  return found;
}

// Recursive fs.watch is not available on Linux in Node.js 20: there every folder is watched by itself.
async function watchTree(directory, onChange) {
  if (process.platform !== "linux") return [watchPath(directory, { recursive: true }, onChange)];
  return (await directoriesBelow(directory)).map((folder) => watchPath(folder, onChange));
}

// Runs regenerate(projects) about 300 ms after the last change, for the projects the change touched and
// the root. Watchers are rebuilt after each run, so new folders and a changed config are picked up.
export async function watch(root, { regenerate, onError = () => {}, debounce = 300 }) {
  let watchers = [];
  let timer = null;
  let running = false;
  const pending = new Set();
  let closed = false;

  const close = () => {
    for (const watcher of watchers) watcher.close();
    watchers = [];
  };
  const start = async () => {
    close();
    const entries = await watchedPaths(root);
    for (const entry of entries) {
      if (!await isDirectory(entry.directory)) continue;
      const changed = (event, name) => {
        if (entry.file && name !== entry.file) return;
        pending.add(entry.project);
        schedule();
      };
      try {
        watchers.push(...(entry.file ? [watchPath(entry.directory, changed)] : await watchTree(entry.directory, changed)));
      } catch (error) {
        onError(error);
      }
    }
    return entries;
  };
  const run = async () => {
    if (running || closed) return;
    running = true;
    const projects = [...pending];
    pending.clear();
    try {
      const order = await projectsOf(root);
      await regenerate(order.filter((project) => projects.includes(project) || project === root));
      await start();
    } catch (error) {
      onError(error);
    } finally {
      running = false;
      if (pending.size) schedule();
    }
  };
  function schedule() {
    clearTimeout(timer);
    timer = setTimeout(run, debounce);
  }

  const entries = await start();
  return {
    entries,
    stop: () => {
      closed = true;
      clearTimeout(timer);
      close();
    },
  };
}
