import { readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { CONFIG_FILE, DEFAULT_TARGETS, LOCALE_CODE, TARGETS } from "./config.mjs";
import { projectDefaults } from "./init.mjs";
import { enable, format, setLocale } from "./manage.mjs";
import { ownPackage } from "./sources.mjs";
import { syncTree } from "./sync.mjs";
import { exists } from "./util.mjs";

// Files and folders that show a tool is already used in the project (RFC-0006, section 4.4). A bare
// .agents/ or .github/ says nothing: several tools share the first, the second belongs to the project.
const TARGET_SIGNS = {
  cursor: [".cursor"],
  claude: [".claude", "CLAUDE.md"],
  codex: [".codex", "AGENTS.md"],
  hermes: [".hermes", ".hermes.md"],
  copilot: [".github/copilot-instructions.md", ".github/instructions", ".github/agents"],
  opencode: [".opencode", "opencode.json", "opencode.jsonc"],
  kimi: [".kimi-code"],
  openclaw: [".openclaw"],
};

// The tools a project already uses, in the order of TARGETS; the three default ones when none is found.
export async function detectTargets(root) {
  const found = [];
  for (const target of TARGETS) {
    for (const sign of TARGET_SIGNS[target]) {
      if (await exists(path.join(root, sign))) {
        found.push(target);
        break;
      }
    }
  }
  return found.length ? found : [...DEFAULT_TARGETS];
}

function parseTargets(value) {
  const targets = [...new Set(value.split(",").map((target) => target.trim()).filter(Boolean))];
  const unknown = targets.filter((target) => !TARGETS.includes(target));
  if (!targets.length || unknown.length) {
    throw new Error(`--targets: unknown ${unknown.join(", ") || "(empty)"}; allowed: ${TARGETS.join(", ")}`);
  }
  return targets;
}

// Folders the generated items landed in, without manifests: ".claude/skills", ".agents/skills", "AGENTS.md".
function placesOf(outputs) {
  const places = new Set();
  for (const [relative, output] of outputs) {
    if (!output.origin) continue;
    places.add(relative.split("/").slice(0, 2).join("/"));
  }
  return [...places].sort();
}

// Installs packs or single items with one command. In a project without multi-agent-kit.json it writes a
// minimal config ("packs": [] plus what was asked for) and syncs; with a config it equals "enable".
export async function add(root, references, { targets, locale } = {}) {
  const file = path.join(root, CONFIG_FILE);
  if (locale && !LOCALE_CODE.test(locale)) throw new Error(`--locale needs a language code such as "ru"; got "${locale}"`);
  if (await exists(file)) {
    if (targets) {
      throw new Error(`--targets only applies when "add" creates ${CONFIG_FILE}; this project already has one: edit "targets" there and run "multi-agent-kit sync"`);
    }
    // An explicit --locale switches an existing project; the default of a locale package does not.
    const before = await readFile(file, "utf8");
    const switched = Boolean(locale) && (JSON.parse(before).locale ?? null) !== locale;
    try {
      if (switched) await setLocale(root, locale, { syncAfter: false });
      const result = await enable(root, references);
      return { created: false, ...result, synced: result.synced ?? (switched ? await syncTree(root) : null) };
    } catch (error) {
      if (switched) await writeFile(file, before, "utf8");
      throw error;
    }
  }
  // A locale package run as the CLI ("npx -y multi-agent-kit-ru@2 add …") sets its language by default.
  const wanted = locale || process.env.MULTI_AGENT_KIT_LOCALE || null;
  if (!references.length) throw new Error('add needs at least one pack or item, for example "multi-agent-kit add seogeo"');
  const defaults = await projectDefaults(root);
  const config = {
    name: defaults.name,
    targets: targets ? parseTargets(targets) : await detectTargets(root),
    sources: ["multi-agent-kit"],
    // An explicit empty list: without the key the engine would enable "core".
    packs: [],
  };
  if (defaults.local) config.local = defaults.local;
  // Without the dependency the project has no pinned version, so the generated text names one.
  if (!defaults.dependsOnKit) config.cli = `npx -y multi-agent-kit@${ownPackage.version.split(".")[0]}`;
  await writeFile(file, `${format(config)}\n`, "utf8");
  try {
    // Writes the key after "name" and, without the dependency, the command of the locale package.
    if (wanted) {
      await setLocale(root, wanted, { syncAfter: false });
      const written = JSON.parse(await readFile(file, "utf8"));
      for (const key of Object.keys(config)) delete config[key];
      Object.assign(config, written);
    }
    const result = await enable(root, references);
    const synced = result.synced ?? await syncTree(root);
    return {
      created: true,
      ...result,
      synced,
      config,
      places: placesOf(synced.at(-1).result.outputs),
      cli: config.cli ?? "npx multi-agent-kit",
      suggestDependency: defaults.hasPackage && !defaults.dependsOnKit,
    };
  } catch (error) {
    // Nothing was generated yet (sync checks every path before it writes), so the project stays untouched.
    await rm(file, { force: true });
    if (/^Refusing to /.test(error.message)) {
      error.message += `\nnothing was installed and ${CONFIG_FILE} was not kept. Move or delete the files above and run "add" again.`
        + ` To keep them instead, create the config first ("multi-agent-kit init"), then run "multi-agent-kit sync --take-over"`
        + ' (copies that equal the kit source) or "multi-agent-kit adopt --new" (your own versions)';
    }
    throw error;
  }
}
