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

// pack.json of a locale pack may change the description and the defaults of variables, nothing else
// (ADR-0010, rule 2.3.5): external skills are upstream text and belong to the base pack.
async function localeMeta(directory) {
  const meta = await packMeta(directory);
  if (meta.external) throw new Error(`${path.join(directory, "pack.json")}: a locale pack may not declare "external"`);
  return meta;
}

// Packs of every source. With an active locale a pack carries its overlay (the same pack of the locale
// source) and packs that exist only there are listed too; without it such packs are remembered in
// "hidden", so that a config naming one gets a clear message instead of "unknown pack".
export async function indexPacks(sources) {
  const packs = [];
  packs.hidden = [];
  packs.missingLocales = sources.some((source) => source.missingLocales?.length);
  for (const [order, source] of sources.entries()) {
    const names = await subdirectories(path.join(source.directory, "packs"));
    for (const name of names) {
      const directory = path.join(source.directory, "packs", name);
      const pack = { source, order, name, directory, meta: await packMeta(directory), overlay: null, localeOnly: null };
      const overlayDirectory = source.locale && path.join(source.locale.directory, "packs", name);
      if (overlayDirectory && await isDirectory(overlayDirectory)) {
        const meta = await localeMeta(overlayDirectory);
        pack.overlay = { directory: overlayDirectory, source: source.locale };
        pack.meta = { ...pack.meta, ...(meta.description ? { description: meta.description } : {}), vars: { ...pack.meta.vars, ...meta.vars } };
      }
      packs.push(pack);
    }
    for (const locale of Object.values(source.locales || {})) {
      for (const name of await subdirectories(path.join(locale.directory, "packs"))) {
        if (names.includes(name)) continue;
        const directory = path.join(locale.directory, "packs", name);
        if (locale === source.locale) packs.push({ source, order, name, directory, meta: await localeMeta(directory), overlay: null, localeOnly: locale });
        else packs.hidden.push({ source: source.id, name, code: locale.code, directory });
      }
    }
  }
  return packs;
}

export const localeOnlyMessage = (what, code) => `${what} exists only in locale "${code}": run "multi-agent-kit locale ${code}"`;

// Items of a pack, own skills first as they are on disk: with an active locale an item of the locale
// pack replaces the English one whole, an item without a translation stays English (rule 2.3.3).
export async function packOwnItems(pack) {
  if (pack.localeOnly) {
    return (await layerItems(pack.directory, packOrigin(pack))).map((item) => ({ ...item, language: pack.localeOnly.code }));
  }
  const translatable = Boolean(pack.source.locales && (Object.keys(pack.source.locales).length || pack.source.missingLocales?.length));
  const base = (await layerItems(pack.directory, packOrigin(pack)))
    .map((item) => ({ ...item, ...(translatable ? { language: "en" } : {}), ...(pack.source.locale ? { fallback: true } : {}) }));
  if (!pack.overlay) return base;
  const { code } = pack.overlay.source;
  const translated = (await layerItems(pack.overlay.directory, overlayOrigin(pack))).map((item) => ({ ...item, language: code }));
  const merged = base.map((item) => translated.find((candidate) => candidate.id === item.id) ?? item);
  return [...merged, ...translated.filter((item) => !base.some((candidate) => candidate.id === item.id))];
}

// The locale that has an item the active configuration cannot see, or null.
export async function hiddenItemLocale(packs, pack, id) {
  for (const locale of Object.values(pack.source.locales || {})) {
    if (locale === pack.source.locale) continue;
    const directory = path.join(locale.directory, "packs", pack.name);
    if (await isDirectory(directory) && (await layerItems(directory, {})).some((item) => item.id === id)) return locale.code;
  }
  return null;
}

// Items that exist only in a locale that is not active, by name: for the message of "enable" and "add".
export async function hiddenItems(sources) {
  const found = [];
  for (const source of sources) {
    for (const locale of Object.values(source.locales || {})) {
      if (locale === source.locale) continue;
      for (const name of await subdirectories(path.join(locale.directory, "packs"))) {
        const baseDirectory = path.join(source.directory, "packs", name);
        const base = await isDirectory(baseDirectory) ? await layerItems(baseDirectory, {}) : [];
        for (const item of await layerItems(path.join(locale.directory, "packs", name), {})) {
          if (!base.some((candidate) => candidate.id === item.id)) found.push({ id: item.id, name: item.name, pack: name, source: source.id, code: locale.code });
        }
      }
    }
  }
  return found;
}

// A pack alias belongs to its source. Unqualified names must still resolve unambiguously.
export function matchesPackReference(reference, source, name, aliases = []) {
  return [name, ...aliases].some((candidate) =>
    candidate && (reference === candidate || reference === `${source}:${candidate}`));
}

export function findPack(packs, reference) {
  const matches = packs.filter((pack) => matchesPackReference(reference, pack.source.id, pack.name, pack.meta.aliases));
  if (!matches.length) {
    const hidden = (packs.hidden || []).find((pack) => matchesPackReference(reference, pack.source, pack.name));
    if (hidden) throw new Error(localeOnlyMessage(`pack "${hidden.name}"`, hidden.code));
    const known = packs.map((pack) => `${pack.source.id}:${pack.name}`).join(", ") || "none";
    throw new Error(`Unknown pack "${reference}". Available: ${known}`
      + (packs.missingLocales ? '; if it belongs to a locale, install it and run "multi-agent-kit locale <code>"' : ""));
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
    const own = await packOwnItems(pack);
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
    if (!item) {
      const code = await hiddenItemLocale(packs, pack, `${match[2]}/${match[3]}`);
      throw new Error(code ? localeOnlyMessage(`${reference}`, code) : `Include not found: ${reference}`);
    }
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

// "label" names the pack the way a config selects it, always with the id of the base source, so a config
// does not change when a pack gets its English version. "sourceLabel" names where the text really comes
// from: it goes into the Source: marker and tells "adopt" where to write (ADR-0010, rules 2.3.4 and 2.3.8).
export const packOrigin = (pack) => ({
  source: pack.source.id,
  pack: pack.name,
  private: pack.source.private,
  root: pack.directory,
  label: `${pack.source.id}:${pack.name}`,
  writable: (pack.localeOnly ?? pack.source).mode === "path",
  ...(pack.localeOnly ? { sourceLabel: `${pack.localeOnly.id}:${pack.name}`, locale: pack.localeOnly.code } : {}),
  ...(pack.overlay ? { mirror: pack.overlay.directory } : {}),
});

const overlayOrigin = (pack) => ({
  ...packOrigin(pack),
  root: pack.overlay.directory,
  writable: pack.overlay.source.mode === "path",
  sourceLabel: `${pack.overlay.source.id}:${pack.name}`,
  locale: pack.overlay.source.code,
  mirror: pack.directory,
});

export function localOrigin(root, config) {
  return { source: "local", pack: null, private: false, root: path.join(root, config.local), label: `local:${config.local}`, writable: true };
}

export function fileLabel(item, file) {
  // An external file names the pack and its first-party source; the commit lives only in the lock.
  if (item.external) return `${item.origin.label} ← ${file.upstream}`;
  return `${item.origin.sourceLabel ?? item.origin.label}/${item.kind}/${file.relative}`;
}
