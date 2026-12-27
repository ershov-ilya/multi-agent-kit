import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { CONFIG_FILE, LOCALE_CODE } from "./config.mjs";
import { exists, isDirectory } from "./util.mjs";

// What an existing project already says about itself: its name, whether it depends on the kit, and a
// legacy agent-kit folder that becomes the local layer. Shared by "init" and "add".
export async function projectDefaults(root) {
  const defaults = { name: path.basename(root), hasPackage: false, dependsOnKit: false, local: null, decisions: null };
  const packageFile = path.join(root, "package.json");
  if (await exists(packageFile)) {
    const manifest = JSON.parse(await readFile(packageFile, "utf8"));
    defaults.hasPackage = true;
    if (manifest.name) defaults.name = manifest.name.replace(/^@[^/]+\//, "");
    defaults.dependsOnKit = ["dependencies", "devDependencies", "optionalDependencies", "peerDependencies"]
      .some((key) => manifest[key] && "multi-agent-kit" in manifest[key]);
  }
  for (const candidate of ["workspace/agent-kit", "agent-kit"]) {
    if (!await isDirectory(path.join(root, candidate))) continue;
    defaults.local = candidate;
    const legacy = path.join(root, candidate, "project.json");
    if (await exists(legacy)) {
      const project = JSON.parse(await readFile(legacy, "utf8"));
      if (project.name) defaults.name = project.name;
      if (project.decisionsDirectory && Array.isArray(project.scopes)) {
        defaults.decisions = { directory: project.decisionsDirectory, scopes: project.scopes };
      }
    }
    break;
  }
  return defaults;
}

// Writes multi-agent-kit.json for an existing project, reusing a legacy agent-kit folder as the local layer.
export async function init(root, { locale } = {}) {
  const file = path.join(root, CONFIG_FILE);
  if (await exists(file)) throw new Error(`${CONFIG_FILE} already exists`);
  const defaults = await projectDefaults(root);
  const wanted = locale || process.env.MULTI_AGENT_KIT_LOCALE || null;
  if (wanted && !LOCALE_CODE.test(wanted)) throw new Error(`--locale needs a language code such as "ru"; got "${wanted}"`);
  const config = { name: defaults.name, ...(wanted ? { locale: wanted } : {}), sources: ["multi-agent-kit"], packs: ["core"] };
  if (defaults.local) config.local = defaults.local;
  if (defaults.decisions) {
    config.packs.push("development");
    config.decisions = defaults.decisions;
  }
  await writeFile(file, `${JSON.stringify(config, null, 2)}\n`, "utf8");
  return config;
}
