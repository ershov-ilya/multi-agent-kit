import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { CONFIG_FILE, LOCALE_CODE, loadConfig } from "./config.mjs";
import { decisions } from "./decisions.mjs";
import { setLocale } from "./manage.mjs";
import { ownPackage, packageRoot, resolveSources } from "./sources.mjs";
import { sync } from "./sync.mjs";
import { exists, filesRecursively, git, isDirectory, toPosix } from "./util.mjs";

// npm drops .gitignore files from published packages, so the template stores them as _gitignore.
// __project__ in a file name becomes the project name.
const renamed = (relative, projectName) => relative
  .split("/")
  .map((part) => (part === "_gitignore" ? ".gitignore" : part.replaceAll("__project__", projectName)))
  .join("/");

async function emptyTarget(target, name) {
  const directory = path.resolve(target);
  if (await isDirectory(directory) && (await readdir(directory)).length) throw new Error(`Directory is not empty: ${directory}`);
  const resolvedName = name || path.basename(directory);
  if (!/^[a-z0-9][a-z0-9-]*$/.test(resolvedName)) throw new Error(`Name must be kebab-case: ${resolvedName}`);
  return { directory, resolvedName };
}

async function copyTemplate(templateName, directory, name, replacements, templateRoot = path.join(packageRoot, templateName)) {
  for (const file of await filesRecursively(templateRoot)) {
    const relative = renamed(toPosix(path.relative(templateRoot, file)), name);
    const destination = path.join(directory, relative);
    let content = await readFile(file, "utf8");
    for (const [placeholder, value] of Object.entries(replacements)) content = content.replaceAll(placeholder, value);
    await mkdir(path.dirname(destination), { recursive: true });
    await writeFile(destination, content, "utf8");
  }
}

function initRepository(directory, initGit) {
  if (initGit && git(directory, ["rev-parse", "--is-inside-work-tree"]).status !== 0) {
    git(directory, ["init", "-q", "-b", "main"]);
  }
}

// Starts a private or team source: packs/ with an example skill, lint deny list and CI.
// Template folders of the locale, one per source that has it: they go over the base template file by
// file (ADR-0010, section 2.5). The kit itself is the only source a new project or kit starts with.
async function localeTemplates(root, templateName, sources, locale) {
  if (!locale || locale === "en") return [];
  const found = [];
  for (const source of await resolveSources(root, { sources, locale })) {
    const overlay = source.locale && path.join(source.locale.directory, templateName);
    if (overlay && await isDirectory(overlay)) found.push(overlay);
  }
  return found;
}

const wantedLocale = (locale) => {
  const wanted = locale || process.env.MULTI_AGENT_KIT_LOCALE || null;
  if (wanted && !LOCALE_CODE.test(wanted)) throw new Error(`--locale needs a language code such as "ru"; got "${wanted}"`);
  return wanted;
};

export async function createKit(target, { id, publicKit = false, initGit = true, locale } = {}) {
  const wanted = wantedLocale(locale);
  const { directory, resolvedName } = await emptyTarget(target, id);
  const replacements = {
    "{{kit.id}}": resolvedName,
    "{{kit.private}}": String(!publicKit),
    "{{kit.version}}": ownPackage.version,
  };
  await copyTemplate("kit-template", directory, resolvedName, replacements);
  for (const overlay of await localeTemplates(directory, "kit-template", [ownPackage.name], wanted)) {
    await copyTemplate("kit-template", directory, resolvedName, replacements, overlay);
  }
  initRepository(directory, initGit);
  return { directory, id: resolvedName };
}

export async function create(target, { name, install = false, initGit = true, locale } = {}) {
  const wanted = wantedLocale(locale);
  const { directory, resolvedName: projectName } = await emptyTarget(target, name);
  const replacements = { "{{project.name}}": projectName, "{{kit.version}}": ownPackage.version };
  await copyTemplate("template", directory, projectName, replacements);
  if (!await exists(path.join(directory, CONFIG_FILE))) throw new Error(`Template has no ${CONFIG_FILE}`);
  for (const overlay of await localeTemplates(directory, "template", (await loadConfig(directory)).sources, wanted)) {
    await copyTemplate("template", directory, projectName, replacements, overlay);
  }
  if (wanted) await setLocale(directory, wanted, { syncAfter: false });

  initRepository(directory, initGit);
  await decisions(directory, ["index"]);
  const result = await sync(directory);
  if (install) {
    const npm = spawnSync("npm", ["install"], { cwd: directory, stdio: "inherit" });
    if (npm.status !== 0) throw new Error("npm install failed");
  }
  return { directory, projectName, generated: result.outputs.size };
}
