import { readFile } from "node:fs/promises";
import path from "node:path";
import { CONFIG_FILE, loadConfig } from "./config.mjs";
import { externalItems, externalSession, nameConflicts, validateExternal } from "./external.mjs";
import { exists, filesRecursively, isDirectory, subdirectories, toPosix } from "./util.mjs";

// pack.json may hold defaults for {{vars.*}}: the project's multi-agent-kit.json overrides them.
export async function packMeta(directory) {
  const file = path.join(directory, "pack.json");
  if (!await exists(file)) return { vars: {} };
  const meta = JSON.parse(await readFile(file, "utf8"));
  if (meta.aliases !== undefined && (!Array.isArray(meta.aliases) ||
    !meta.aliases.every((name) => typeof name === "string" && /^[a-z0-9][a-z0-9-]*$/.test(name)))) {
    throw new Error(`${file}: aliases must be an array of pack names`);
  }
  validateExternal(meta.external, file);
  return { ...meta, vars: meta.vars || {} };
}

export const KINDS = ["skills", "agents", "commands", "rules", "context", "mcp"];

// Lists the items of one layer: a pack directory or the project's local directory.
export async function layerItems(layerRoot, origin) {
  const items = [];
  const add = (kind, name, files) => items.push({ id: `${kind}/${name}`, kind, name, files, origin });
  const relative = (kind, file) => toPosix(path.relative(path.join(layerRoot, kind), file));

  for (const name of await subdirectories(path.join(layerRoot, "skills"))) {
    const files = await filesRecursively(path.join(layerRoot, "skills", name));
    add("skills", name, files.map((file) => ({ absolute: file, relative: relative("skills", file) })));
  }
  for (const kind of ["agents", "commands"]) {
    const directory = path.join(layerRoot, kind);
    if (!await isDirectory(directory)) continue;
    for (const file of await filesRecursively(directory)) {
      const extension = path.extname(file);
      if (kind === "agents" ? ![".md", ".mdc"].includes(extension) : extension !== ".md") continue;
      add(kind, path.basename(file, extension), [{ absolute: file, relative: relative(kind, file) }]);
    }
  }
  for (const kind of ["rules", "context"]) {
    const directory = path.join(layerRoot, kind);
    if (!await isDirectory(directory)) continue;
    for (const file of await filesRecursively(directory)) {
      const name = relative(kind, file).replace(/\.(md|mdc)$/, "");
      add(kind, name, [{ absolute: file, relative: relative(kind, file) }]);
    }
  }
  const mcpDirectory = path.join(layerRoot, "mcp");
  if (await isDirectory(mcpDirectory)) {
    for (const file of await filesRecursively(mcpDirectory)) {
      if (path.extname(file) !== ".json") continue;
      add("mcp", relative("mcp", file).replace(/\.json$/, ""), [{ absolute: file, relative: relative("mcp", file) }]);
    }
  }
  return items;
}

export async function indexPacks(sources) {
  const packs = [];
  for (const [order, source] of sources.entries()) {
    for (const name of await subdirectories(path.join(source.directory, "packs"))) {
      const directory = path.join(source.directory, "packs", name);
      packs.push({ source, order, name, directory, meta: await packMeta(directory) });
    }
  }
  return packs;
}

// A pack alias belongs to its source. Unqualified names must still resolve unambiguously.
export function matchesPackReference(reference, source, name, aliases = []) {
  return [name, ...aliases].some((candidate) =>
    candidate && (reference === candidate || reference === `${source}:${candidate}`));
}

export function findPack(packs, reference) {
  const matches = packs.filter((pack) => matchesPackReference(reference, pack.source.id, pack.name, pack.meta.aliases));
  if (!matches.length) {
    const known = packs.map((pack) => `${pack.source.id}:${pack.name}`).join(", ") || "none";
    throw new Error(`Unknown pack "${reference}". Available: ${known}`);
  }
  if (matches.length > 1) {
    throw new Error(`Pack "${reference}" exists in several sources; write ${matches.map((pack) => `${pack.source.id}:${pack.name}`).join(" or ")}`);
  }
  return matches[0];
}

export const excluded = (item, patterns) => patterns.some((pattern) => pattern === item.id || pattern === item.name);

export async function subprojectLayers(root, config, warn = console.warn) {
  const layers = [];
  for (const subproject of config.subprojects) {
    const subRoot = path.join(root, subproject.path);
    if (!await exists(path.join(subRoot, CONFIG_FILE))) {
      if (subproject.optional) {
        warn(`multi-agent-kit: skipped optional subproject ${subproject.path}: no ${CONFIG_FILE}`);
        continue;
      }
      throw new Error(`Subproject ${subproject.path} has no ${CONFIG_FILE}`);
    }
    const subConfig = await loadConfig(subRoot);
    if (!subConfig.local) throw new Error(`Subproject ${subproject.path} has no "local" layer in its ${CONFIG_FILE}`);
    const directory = path.join(subRoot, subConfig.local);
    const label = `sub:${toPosix(path.join(subproject.path, subConfig.local))}`;
    layers.push({
      path: subproject.path,
      root: subRoot,
      directory,
      vars: subConfig.vars,
      origin: { source: "sub", pack: null, private: false, root: directory, label, writable: true, scope: subproject.scope === false ? null : subproject.path, project: subRoot },
    });
  }
  return layers;
}

// Later layers win: packs follow source order, then config order; single includes, subprojects and
// the local layer come last.
export async function collect(root, config, sources, { warn = console.warn, update = false, check = false } = {}) {
  const packs = await indexPacks(sources);
  const session = await externalSession(root, { update, check, warn });
  // A pack's own skills and its external ones (RFC-0007) are one list; a name may be taken only once.
  const packItems = async (pack, wanted) => {
    const origin = packOrigin(pack);
    const own = await layerItems(pack.directory, origin);
    const external = await externalItems(pack, origin, session, wanted);
    const conflicts = nameConflicts(origin.label, own.filter((item) => item.kind === "skills").map((item) => item.name),
      external.map((item) => ({ name: item.name, entry: item.external.entry })));
    if (conflicts.length) throw new Error(conflicts.join("\n"));
    return [...own, ...external];
  };
  const excludedName = (name) => excluded({ id: `skills/${name}`, name }, config.exclude);
  // Keep the last occurrence in config order when both names select the same pack.
  const selected = config.packs.map((reference) => findPack(packs, reference))
    .filter((pack, index, all) => all.lastIndexOf(pack) === index)
    .sort((left, right) => left.order - right.order);

  const items = new Map();
  const shadows = [];
  const put = (item) => {
    const previous = items.get(item.id);
    if (previous) {
      // A shared name would make the same path public in one checkout and private in another.
      if (item.origin.private !== previous.origin.private) {
        const [privateItem, publicItem] = item.origin.private ? [item, previous] : [previous, item];
        throw new Error(`Private item ${item.id} from ${privateItem.origin.label} collides with a public one from ${publicItem.origin.label}; rename it`);
      }
      shadows.push({ id: item.id, from: previous.origin.label, by: item.origin.label });
    }
    items.set(item.id, item);
  };
  const defaults = {};
  const layers = await subprojectLayers(root, config, warn);
  for (const pack of selected) {
    Object.assign(defaults, pack.meta.vars);
    for (const item of await packItems(pack, (name) => !excludedName(name))) {
      if (!excluded(item, config.exclude)) put(item);
    }
  }
  for (const reference of config.include) {
    const match = reference.match(/^(.+?)\/(skills|agents|commands|rules|context|mcp)\/(.+)$/);
    if (!match) throw new Error(`Include must look like pack/kind/name: ${reference}`);
    const pack = findPack(packs, match[1]);
    const item = (await packItems(pack, (name) => match[2] === "skills" && name === match[3])).find((candidate) => candidate.id === `${match[2]}/${match[3]}`);
    if (!item) throw new Error(`Include not found: ${reference}`);
    Object.assign(defaults, pack.meta.vars);
    put(item);
  }
  // Subprojects of a monorepo lend their local layer to the root, so tools started at the root see
  // every agent, skill, command and rule. Context stays with the subproject that owns it.
  for (const layer of layers) {
    Object.assign(defaults, layer.vars);
    for (const item of await layerItems(layer.directory, layer.origin)) {
      if (item.kind === "context") continue;
      const previous = items.get(item.id);
      if (previous?.origin.source === "sub") {
        throw new Error(`${item.id} is defined in both ${previous.origin.label} and ${item.origin.label}; rename one of them`);
      }
      put(item);
    }
  }
  if (config.local) {
    const localRoot = path.join(root, config.local);
    if (!await isDirectory(localRoot)) throw new Error(`Local layer not found: ${config.local}`);
    for (const item of await layerItems(localRoot, localOrigin(root, config))) put(item);
  }
  return { items, shadows, defaults, layers, externals: [...session.records.values()], externalNotes: session.notes, locks: session.locks };
}

export const packOrigin = (pack) => ({
  source: pack.source.id,
  pack: pack.name,
  private: pack.source.private,
  root: pack.directory,
  label: `${pack.source.id}:${pack.name}`,
  writable: pack.source.mode === "path",
});

export function localOrigin(root, config) {
  return { source: "local", pack: null, private: false, root: path.join(root, config.local), label: `local:${config.local}`, writable: true };
}

export function fileLabel(item, file) {
  // An external file names the pack and its first-party source; the commit lives only in the lock.
  if (item.external) return `${item.origin.label} ← ${file.upstream}`;
  return `${item.origin.label}/${item.kind}/${file.relative}`;
}
