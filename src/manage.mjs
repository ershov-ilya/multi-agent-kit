import { mkdir, readFile, realpath, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { catalog, matchEntries } from "./catalog.mjs";
import { findPack, hiddenItems, indexPacks, localeOnlyMessage, packOrigin, subprojectLayers } from "./collect.mjs";
import { CONFIG_FILE, LOCALE_CODE, loadConfig } from "./config.mjs";
import { discover } from "./discover.mjs";
import { activeLocale, ownPackage, resolveSources } from "./sources.mjs";
import { plan, syncTree } from "./sync.mjs";
import { exists, parseFrontmatter } from "./util.mjs";

// JSON with short arrays and flat objects on one line, the way people write multi-agent-kit.json by hand.
export function format(value, indent = "") {
  const inner = `${indent}  `;
  if (Array.isArray(value)) {
    if (!value.length) return "[]";
    const flat = value.every((element) => element === null || typeof element !== "object");
    const inline = `[${value.map((element) => JSON.stringify(element)).join(", ")}]`;
    if (flat && indent.length + inline.length < 100) return inline;
    return `[\n${value.map((element) => `${inner}${format(element, inner)}`).join(",\n")}\n${indent}]`;
  }
  if (value && typeof value === "object") {
    const entries = Object.entries(value);
    if (!entries.length) return "{}";
    const flat = entries.every(([, element]) => element === null || typeof element !== "object");
    const inline = `{ ${entries.map(([key, element]) => `${JSON.stringify(key)}: ${JSON.stringify(element)}`).join(", ")} }`;
    if (indent && flat && indent.length + inline.length < 110) return inline;
    return `{\n${entries.map(([key, element]) => `${inner}${JSON.stringify(key)}: ${format(element, inner)}`).join(",\n")}\n${indent}}`;
  }
  return JSON.stringify(value);
}

async function editConfig(root, edit) {
  const file = path.join(root, CONFIG_FILE);
  const raw = JSON.parse(await readFile(file, "utf8"));
  for (const key of ["packs", "include", "exclude"]) raw[key] ??= key === "packs" ? ["core"] : [];
  edit(raw);
  for (const key of ["include", "exclude"]) if (!raw[key].length) delete raw[key];
  await writeFile(file, `${format(raw)}\n`, "utf8");
}

async function packsOf(root) {
  const config = await loadConfig(root);
  const sources = await resolveSources(root, config);
  return { config, sources, packs: await indexPacks(sources) };
}

function tryPack(packs, reference) {
  try {
    return findPack(packs, reference);
  } catch (error) {
    if (/exists in several sources|exists only in locale/.test(error.message)) throw error;
    return null;
  }
}

const packLabel = (pack) => `${pack.source.id}:${pack.name}`;
const sameLabel = (packs) => (reference) => {
  const pack = tryPack(packs, reference);
  return pack ? packLabel(pack) : reference;
};

function single(entries, reference, verb) {
  const candidates = entries.filter((entry) => entry.source !== "local");
  if (!candidates.length) throw new Error(`Nothing called "${reference}" in the configured sources; see "multi-agent-kit list"`);
  const layers = [...new Set(candidates.map((entry) => entry.layer))];
  if (layers.length > 1) {
    throw new Error(`"${reference}" exists in several packs; ${verb} one of: ${candidates.map((entry) => `${entry.layer}/${entry.id}`).join(", ")}`);
  }
  return candidates[0];
}

// Turns one pack or item on in multi-agent-kit.json; the caller syncs.
async function enableOne(root, reference) {
  const { config, sources, packs } = await packsOf(root);
  const pack = !reference.includes("/") && tryPack(packs, reference);
  if (pack) {
    const labels = config.packs.map(sameLabel(packs));
    if (labels.includes(packLabel(pack))) return { changed: false, message: `pack ${packLabel(pack)} is already enabled` };
    await editConfig(root, (raw) => raw.packs.push(reference));
    return { changed: true, message: `enabled pack ${packLabel(pack)}` };
  }
  const { entries } = await catalog(root);
  const matches = matchEntries(entries, reference);
  if (!matches.some((entry) => entry.source !== "local")) {
    // An item of a locale that is not active: say how to get it instead of "nothing called".
    const hidden = (await hiddenItems(sources)).find((item) => [item.name, item.id, `${item.pack}/${item.id}`, `${item.source}:${item.pack}/${item.id}`].includes(reference));
    if (hidden) throw new Error(localeOnlyMessage(`"${reference}"`, hidden.code));
  }
  const entry = single(matches, reference, "enable");
  if (entry.status === "on") return { changed: false, message: `${entry.layer}/${entry.id} is already on` };
  const packEnabled = config.packs.map(sameLabel(packs)).includes(entry.layer);
  await editConfig(root, (raw) => {
    raw.exclude = raw.exclude.filter((pattern) => pattern !== entry.id && pattern !== entry.name);
    if (!packEnabled) raw.include.push(`${entry.layer}/${entry.id}`);
  });
  return { changed: true, message: `enabled ${entry.layer}/${entry.id}` };
}

// Turns one pack or item off in multi-agent-kit.json; the caller syncs.
async function disableOne(root, reference) {
  const { config, packs } = await packsOf(root);
  const pack = !reference.includes("/") && tryPack(packs, reference);
  if (pack) {
    const label = packLabel(pack);
    if (!config.packs.map(sameLabel(packs)).includes(label)) return { changed: false, message: `pack ${label} is not enabled` };
    await editConfig(root, (raw) => {
      raw.packs = raw.packs.filter((candidate) => sameLabel(packs)(candidate) !== label);
    });
    return { changed: true, message: `disabled pack ${label}` };
  }
  const { entries } = await catalog(root);
  const matches = matchEntries(entries, reference);
  if (matches.some((entry) => entry.source === "local" && entry.status === "on")) {
    throw new Error(`"${reference}" lives in the local layer; remove it with "multi-agent-kit delete ${reference}"`);
  }
  const entry = single(matches.filter((candidate) => candidate.status === "on"), reference, "disable");
  await editConfig(root, (raw) => {
    const before = raw.include.length;
    raw.include = raw.include.filter((candidate) => {
      const match = candidate.match(/^(.+?)\/((?:skills|agents|commands|rules|context|mcp)\/.+)$/);
      return !(match && match[2] === entry.id && sameLabel(packs)(match[1]) === entry.layer);
    });
    if (raw.include.length === before && !raw.exclude.includes(entry.id)) raw.exclude.push(entry.id);
  });
  return { changed: true, message: `disabled ${entry.layer}/${entry.id}` };
}

// Applies every reference to the config, then syncs once. A reference that cannot be resolved leaves the
// config exactly as it was. Packs go first when enabling (an item of a pack enabled in the same call needs
// no "include") and last when disabling (their items are still on while the items are handled).
async function applyAll(root, references, one, packsFirst) {
  if (!references.length) throw new Error('name at least one pack or item, see "multi-agent-kit list"');
  const file = path.join(root, CONFIG_FILE);
  const { packs } = await packsOf(root);
  const before = await readFile(file, "utf8");
  const isPack = (reference) => !reference.includes("/") && Boolean(tryPack(packs, reference));
  const unique = [...new Set(references)];
  const ordered = [...unique.filter((reference) => isPack(reference) === packsFirst), ...unique.filter((reference) => isPack(reference) !== packsFirst)];
  const results = [];
  try {
    for (const reference of ordered) results.push(await one(root, reference));
  } catch (error) {
    await writeFile(file, before, "utf8");
    throw error;
  }
  const messages = results.map((result) => result.message);
  const synced = results.some((result) => result.changed) ? await syncTree(root) : null;
  return { message: messages.join("\n"), messages, synced };
}

// Turns packs or single items on in multi-agent-kit.json, then syncs once.
export const enable = (root, references) => applyAll(root, [references].flat(), enableOne, true);

// Turns packs or single items off in multi-agent-kit.json, then syncs once.
export const disable = (root, references) => applyAll(root, [references].flat(), disableOne, false);

async function resolveLayer(root, config, target) {
  if (!target || target === "local") {
    if (!config.local) {
      const hint = config.subprojects.length ? `--to <subproject> (${config.subprojects.map((entry) => entry.path).join(", ")}) or ` : "";
      throw new Error(`No local layer: set "local" in multi-agent-kit.json or pass ${hint}--to <source:pack>`);
    }
    return { label: `local:${config.local}`, directory: path.join(root, config.local), local: true };
  }
  // In a monorepo, a subproject path names that subproject's local layer.
  const layer = (await subprojectLayers(root, config, () => {})).find((candidate) => candidate.path === target.replace(/\/$/, ""));
  if (layer) return { label: layer.origin.label, directory: layer.directory, local: true };
  const sources = await resolveSources(root, config);
  const pack = findPack(await indexPacks(sources), target);
  if (!packOrigin(pack).writable) {
    throw new Error(`${packLabel(pack)} comes from an installed package or git cache; add "path" to that source to write into it`);
  }
  return { label: packLabel(pack), directory: pack.directory, local: false, origin: packOrigin(pack) };
}

function destination(layerDirectory, item, file) {
  if (item.kind === "skills") return path.join(layerDirectory, "skills", item.name, file.relative);
  if (item.kind === "rules") return path.join(layerDirectory, "rules", `${item.name}.mdc`);
  return path.join(layerDirectory, item.kind, `${item.name}.md`);
}

// Moves skills, agents, commands and rules that were added straight into platform folders into a layer,
// then syncs so every tool gets them.
export async function adoptNew(root, { to, from, names = [] } = {}) {
  const config = await loadConfig(root);
  const { outputs } = await plan(root);
  const discovered = (await discover(root, outputs, config.targets))
    .filter((item) => !names.length || names.includes(item.name) || names.includes(item.id));
  if (!discovered.length) return { adopted: [], skipped: [], layer: null };
  const layer = await resolveLayer(root, config, to || config.autoAdopt);
  const packs = layer.local ? null : (await packsOf(root)).packs;
  const enabledHere = layer.local || config.packs.map(sameLabel(packs)).includes(layer.label);

  const adopted = [];
  const skipped = [];
  for (const item of discovered) {
    const copy = from ? item.copies.find((candidate) => candidate.location.startsWith(from)) : item.identical ? item.copies[0] : null;
    if (!copy) {
      skipped.push({ id: item.id, reason: from ? `no copy in ${from}` : `copies differ in ${item.copies.map((candidate) => candidate.location).join(" and ")}; pick one with --from <folder>` });
      continue;
    }
    if (item.kind === "agents") {
      const { attributes } = parseFrontmatter(copy.contents[copy.files[0].relative]);
      if (!attributes.name || !attributes.description) {
        skipped.push({ id: item.id, reason: "agent needs name and description in its frontmatter" });
        continue;
      }
    }
    const targets = copy.files.map((file) => ({ file, target: destination(layer.directory, item, file) }));
    if ((await Promise.all(targets.map(({ target }) => exists(target)))).some(Boolean)) {
      skipped.push({ id: item.id, reason: `${layer.label} already has ${item.id}` });
      continue;
    }
    for (const { file, target } of targets) {
      await mkdir(path.dirname(target), { recursive: true });
      await writeFile(target, copy.contents[file.relative], "utf8");
    }
    for (const other of item.copies) {
      if (item.kind === "skills") {
        // For a linked copy this removes the link; the folder it points to goes too when it is inside
        // the project (the copy another installer keeps in .agents/skills/).
        await rm(path.join(root, other.location, item.name), { recursive: true, force: true });
        if (other.real && other.real.startsWith(`${await realpath(root)}${path.sep}`)) await rm(other.real, { recursive: true, force: true });
      } else for (const file of other.files) await rm(file.absolute, { force: true });
    }
    adopted.push({ id: item.id, from: copy.location, to: layer.label });
  }

  if (adopted.length && !enabledHere) {
    await editConfig(root, (raw) => {
      for (const item of adopted) raw.include.push(`${layer.label}/${item.id}`);
    });
  }
  if (adopted.length) await syncTree(root);
  return { adopted, skipped, layer: layer.label };
}

// Removes an item from every writable source, from this project's outputs and from hand-made copies.
export async function remove(root, reference, { yes = false } = {}) {
  const { config, entries } = await catalog(root);
  const { outputs } = await plan(root);
  const matches = matchEntries(entries, reference);
  const ids = new Set(matches.map((entry) => entry.id));
  const unmanaged = (await discover(root, outputs, config.targets))
    .filter((item) => ids.has(item.id) || item.name === reference || item.id === reference);
  if (!matches.length && !unmanaged.length) throw new Error(`Nothing called "${reference}"; see "multi-agent-kit list"`);
  if (new Set([...matches.map((entry) => entry.id), ...unmanaged.map((item) => item.id)]).size > 1) {
    throw new Error(`"${reference}" matches several kinds; write one of: ${[...new Set(matches.map((entry) => entry.id))].join(", ")}`);
  }

  const actions = [];
  const readOnly = [];
  for (const entry of matches) {
    if (entry.external) {
      // Only the reference in pack.json is ours to remove; the third-party repository is never touched.
      if (entry.writable) {
        actions.push({ type: "delete-external", label: `${entry.layer}/${entry.id} (the entry in pack.json; ${entry.external.repository} itself is not touched)`, packFile: path.join(entry.root, "pack.json"), external: entry.external, shared: true });
      } else readOnly.push(entry);
    } else if (entry.writable) {
      const target = entry.kind === "skills" ? path.join(entry.root, "skills", entry.name) : entry.files[0].absolute;
      actions.push({ type: "delete-source", label: `${entry.layer}/${entry.id}`, target, shared: !["local", "sub"].includes(entry.source) });
    } else {
      readOnly.push(entry);
    }
  }
  for (const item of unmanaged) {
    for (const copy of item.copies) {
      const target = item.kind === "skills" ? path.join(root, copy.location, item.name) : copy.files[0].absolute;
      actions.push({ type: "delete-copy", label: `${copy.location}/${item.name}`, target, shared: false });
    }
  }
  const id = matches[0]?.id || unmanaged[0].id;
  const exclude = readOnly.some((entry) => entry.status === "on" || entry.status === "overridden");
  if (exclude) actions.push({ type: "exclude", label: `exclude ${id} in ${CONFIG_FILE} (kept in ${readOnly.map((entry) => entry.layer).join(", ")}: read-only)` });

  if (!yes) return { dryRun: true, actions };
  for (const action of actions) {
    if (action.target) await rm(action.target, { recursive: true, force: true });
    if (action.packFile) {
      const meta = JSON.parse(await readFile(action.packFile, "utf8"));
      meta.external = (meta.external || []).filter((entry) => !(entry.git === action.external.git && entry.skill === action.external.skill && (entry.ref || null) === action.external.ref));
      if (!meta.external.length) delete meta.external;
      await writeFile(action.packFile, `${format(meta)}\n`, "utf8");
    }
  }
  await editConfig(root, (raw) => {
    raw.include = raw.include.filter((candidate) => !candidate.endsWith(`/${id}`));
    if (exclude && !raw.exclude.includes(id)) raw.exclude.push(id);
  });
  await syncTree(root);
  return { dryRun: false, actions };
}

// "npx -y multi-agent-kit@2" and the same line of a locale package: the form "add" writes into a project
// without package.json. Only this form is rewritten when the locale changes (ADR-0010, section 5.8).
const DEFAULT_CLI = /^npx -y ([a-z0-9-]+)@(\d+)$/;

// Sets, changes or removes the "locale" key, then syncs. "en" is an explicit choice of English, "none"
// removes the key. At a monorepo root the key also goes to every subproject that has none.
export async function setLocale(root, code, { syncAfter = true } = {}) {
  if (!["none", "en"].includes(code) && !LOCALE_CODE.test(code)) throw new Error(`locale needs a language code ("ru"), "en" or "none"; got "${code}"`);
  const config = await loadConfig(root);
  const roots = [root];
  for (const subproject of config.subprojects) {
    const subRoot = path.join(root, subproject.path);
    if (!await exists(path.join(subRoot, CONFIG_FILE))) continue;
    const raw = JSON.parse(await readFile(path.join(subRoot, CONFIG_FILE), "utf8"));
    if (raw.locale === undefined || code === "none") roots.push(subRoot);
  }
  const wanted = code === "none" ? null : code;
  let localePackage = null;
  if (wanted && wanted !== "en") {
    // Fails with the install command when a source declares this locale and it is not on disk.
    const sources = await resolveSources(root, { ...config, locale: wanted }, { warn: () => {} });
    const found = sources.filter((source) => source.locale);
    if (!found.length) {
      const known = [...new Set(sources.flatMap((source) => [...Object.keys(source.locales), ...source.missingLocales.map((entry) => entry.code)]))];
      throw new Error(`no source of this project has locale "${wanted}"${known.length ? `; available: ${known.join(", ")}` : ""}`);
    }
    localePackage = found.find((source) => source.locale.package)?.locale.package ?? null;
  }
  const before = new Map();
  for (const project of roots) before.set(project, await readFile(path.join(project, CONFIG_FILE), "utf8"));
  const major = ownPackage.version.split(".")[0];
  for (const project of roots) {
    const raw = JSON.parse(before.get(project));
    const previous = raw.locale ?? null;
    if (wanted) {
      // After "name", where a person looks first.
      const { name, locale: _old, ...rest } = raw;
      for (const key of Object.keys(raw)) delete raw[key];
      Object.assign(raw, name !== undefined ? { name } : {}, { locale: wanted }, rest);
    } else delete raw.locale;
    const cli = typeof raw.cli === "string" ? raw.cli.match(DEFAULT_CLI) : null;
    if (cli) {
      if (localePackage && cli[1] === ownPackage.name) raw.cli = `npx -y ${localePackage}@${major}`;
      else if ((!wanted || wanted === "en") && cli[1] !== ownPackage.name && cli[1].startsWith(`${ownPackage.name}-`)) raw.cli = `npx -y ${ownPackage.name}@${cli[2]}`;
    }
    if (previous !== wanted || raw.cli !== JSON.parse(before.get(project)).cli) await writeFile(path.join(project, CONFIG_FILE), `${format(raw)}\n`, "utf8");
  }
  const changed = roots.filter((project) => (JSON.parse(before.get(project)).locale ?? null) !== wanted);
  let synced = null;
  if (syncAfter) {
    try {
      // A locale-only pack that is still enabled stops the switch here, before anything is written.
      synced = await syncTree(root);
    } catch (error) {
      for (const [project, text] of before) await writeFile(path.join(project, CONFIG_FILE), text, "utf8");
      throw error;
    }
  }
  return { locale: wanted, changed: changed.map((project) => path.relative(root, project) || "."), synced, active: Boolean(activeLocale({ locale: wanted })) };
}
