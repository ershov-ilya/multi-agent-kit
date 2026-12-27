import { readFile } from "node:fs/promises";
import path from "node:path";
import { collect, excluded, findPack, indexPacks, layerItems, localOrigin, matchesPackReference, packOrigin, packOwnItems, subprojectLayers } from "./collect.mjs";
import { loadConfig } from "./config.mjs";
import { externalKey, externalOffers, repositoryLabel } from "./external.mjs";
import { resolveSources } from "./sources.mjs";
import { isDirectory, parseFrontmatter } from "./util.mjs";

async function describeItem(item) {
  const file = item.kind === "skills" ? item.files.find((candidate) => candidate.relative === `${item.name}/SKILL.md`) : item.files[0];
  if (!file || !/\.mdc?$/.test(file.absolute)) return { description: "", version: null };
  const { attributes, metadata } = parseFrontmatter(await readFile(file.absolute, "utf8"));
  return { description: attributes.description || "", version: metadata.version || null };
}

// Everything the configured sources offer, with the state of each pack and item in this project.
export async function catalog(root, options = {}) {
  const config = await loadConfig(root);
  const sources = await resolveSources(root, config, options);
  const { items, locks } = await collect(root, config, sources, options);
  const packs = await indexPacks(sources);
  const enabled = new Set(config.packs.map((reference) => {
    const pack = findPack(packs, reference);
    return `${pack.source.id}:${pack.name}`;
  }));
  const included = new Set(config.include.map((reference) => {
    const match = reference.match(/^(.+?)\/(skills|agents|commands|rules|context|mcp)\/(.+)$/);
    const pack = match && findPack(packs, match[1]);
    return pack ? `${pack.source.id}:${pack.name}/${match[2]}/${match[3]}` : reference;
  }));

  const entries = [];
  const add = async (item, packEnabled, aliases) => {
    const winner = items.get(item.id);
    let status;
    if (winner && winner.origin.label === item.origin.label && Boolean(winner.external) === Boolean(item.external)) status = "on";
    else if (winner && (packEnabled || included.has(`${item.origin.label}/${item.id}`))) status = "overridden";
    else if (packEnabled && excluded(item, config.exclude)) status = "excluded";
    else status = "off";
    const { description, version } = await describeItem(item);
    entries.push({
      id: item.id,
      kind: item.kind,
      name: item.name,
      layer: item.origin.label,
      source: item.origin.source,
      pack: item.origin.pack,
      ...(aliases?.length ? { aliases } : {}),
      private: item.origin.private,
      writable: item.origin.writable,
      root: item.origin.root,
      files: item.files,
      status,
      overriddenBy: status === "overridden" ? winner.origin.label : null,
      description,
      ...(version ? { version } : {}),
      // The language the item comes from; "fallback" marks an English item under an active locale.
      ...(item.language ? { language: item.language } : {}),
      ...(item.language && item.fallback && item.language === "en" ? { fallback: true } : {}),
      // An external skill (RFC-0007): where it comes from and the commit the lock pins, when installed.
      ...(item.external ? { external: item.external } : {}),
    });
  };

  const packList = [];
  for (const pack of packs) {
    const label = `${pack.source.id}:${pack.name}`;
    const { meta } = pack;
    packList.push({ label, source: pack.source.id, name: pack.name, enabled: enabled.has(label), private: pack.source.private, description: meta.description || "", ...(pack.localeOnly ? { locale: pack.localeOnly.code } : {}) });
    for (const item of await packOwnItems(pack)) await add(item, enabled.has(label), meta.aliases);
    for (const offer of await externalOffers(pack, locks)) {
      const { entry } = offer;
      const winner = items.get(`skills/${offer.name}`);
      const installed = winner?.external?.key === externalKey(entry) && winner.origin.label === label ? winner : null;
      await add({
        id: `skills/${offer.name}`,
        kind: "skills",
        name: offer.name,
        files: installed?.files ?? [],
        origin: packOrigin(pack),
        external: {
          git: entry.git,
          repository: repositoryLabel(entry.git),
          ref: entry.ref || null,
          skill: entry.skill,
          sha: installed?.external.sha ?? offer.sha,
          commit: entry.commit !== false,
          // Without "as" the name is known only after the first fetch: until then the folder name stands in.
          named: offer.named,
        },
      }, enabled.has(label), meta.aliases);
    }
  }
  for (const layer of await subprojectLayers(root, config, () => {})) {
    for (const item of await layerItems(layer.directory, layer.origin)) {
      if (item.kind !== "context") await add(item, true);
    }
  }
  if (config.local && await isDirectory(path.join(root, config.local))) {
    for (const item of await layerItems(path.join(root, config.local), localOrigin(root, config))) await add(item, true);
  }
  // Packs of a locale that is on disk but not active: named so that an agent can decide to switch.
  const localeOnly = packs.hidden.map(({ source, name, code }) => ({ source, name, locale: code }));
  return { config, sources, packs: packList, entries, localeOnly };
}

// Finds catalog entries for a reference: "nudge", "skills/nudge", "pack/skills/nudge" or "source:pack/skills/nudge".
export function matchEntries(entries, reference) {
  const qualified = reference.match(/^(.+?)\/(skills|agents|commands|rules|context|mcp)\/(.+)$/);
  if (qualified) {
    const [, pack, kind, name] = qualified;
    return entries.filter((entry) => entry.id === `${kind}/${name}` && (entry.layer === pack || matchesPackReference(pack, entry.source, entry.pack, entry.aliases)));
  }
  if (/^(skills|agents|commands|rules|context|mcp)\//.test(reference)) return entries.filter((entry) => entry.id === reference);
  const skills = entries.filter((entry) => entry.id === `skills/${reference}`);
  return skills.length ? skills : entries.filter((entry) => entry.name === reference);
}
