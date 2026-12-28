import { readFile } from "node:fs/promises";
import path from "node:path";
import { KINDS, layerItems, packMeta } from "./collect.mjs";
import { nameConflicts } from "./external.mjs";
import { SKILLS_MANIFEST, manifestProblems, sourceRootOf } from "./skills-manifest.mjs";
import { exists, isDirectory, isMarkdown, parseFrontmatter, subdirectories, toPosix } from "./util.mjs";

const SECRET_PATTERNS = [
  [/-----BEGIN [A-Z ]*PRIVATE KEY-----/, "private key"],
  [/\b(ghp|gho|ghs|ghu|github_pat)_[A-Za-z0-9_]{20,}/, "GitHub token"],
  [/\bAKIA[0-9A-Z]{16}\b/, "AWS access key"],
  [/\bxox[abprs]-[A-Za-z0-9-]{10,}/, "Slack token"],
  [/\bsk-(ant-)?[A-Za-z0-9_-]{24,}/, "API key"],
  [/\b(postgres(ql)?|mysql|mongodb(\+srv)?|redis|amqp):\/\/[^\s:@/]+:[^\s@/]+@/, "connection string with password"],
];

function denyMatchers(lines) {
  return lines
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith("#"))
    .map((line) => {
      const regex = line.match(/^\/(.+)\/([a-z]*)$/);
      return regex ? new RegExp(regex[1], regex[2].includes("i") ? regex[2] : `${regex[2]}i`) : new RegExp(line.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
    });
}

// Accepts a source root (with packs/), a packs directory, or a single pack / local layer.
async function layers(directory) {
  const packsDirectory = await isDirectory(path.join(directory, "packs")) ? path.join(directory, "packs") : directory;
  const children = await subdirectories(packsDirectory);
  if (packsDirectory === directory && children.some((name) => KINDS.includes(name))) {
    return [{ name: path.basename(directory), root: directory }];
  }
  if (!children.length) throw new Error(`No packs found in ${directory}`);
  return children.map((name) => ({ name, root: path.join(packsDirectory, name) }));
}

const SOURCE_FILE = "multi-agent-kit.source.json";
const readJson = async (file) => {
  try {
    return JSON.parse(await readFile(file, "utf8"));
  } catch {
    return null;
  }
};

// The two editions of a source, when the linted folder belongs to one that has locales (ADR-0010):
// the base source declares "locales", a locale source says "localeOf".
async function editions(sourceRoot) {
  if (!sourceRoot) return [];
  const meta = await readJson(path.join(sourceRoot, SOURCE_FILE));
  if (!meta) return [];
  if (meta.locales) {
    const found = [];
    for (const [code, entry] of Object.entries(meta.locales)) {
      const localeRoot = path.resolve(sourceRoot, entry?.path || `preset-${code}`);
      if (localeRoot && await isDirectory(path.join(localeRoot, "packs"))) found.push({ code, baseRoot: sourceRoot, localeRoot, linted: "base" });
    }
    return found;
  }
  if (meta.localeOf && meta.locale) {
    // The base source is the nearest folder above whose declaration points back here.
    for (let parent = path.dirname(sourceRoot); parent !== path.dirname(parent); parent = path.dirname(parent)) {
      const base = await readJson(path.join(parent, SOURCE_FILE));
      const declared = base?.locales?.[meta.locale] && (base.locales[meta.locale].path || `preset-${meta.locale}`);
      if (declared && path.resolve(parent, declared) === sourceRoot) return [{ code: meta.locale, baseRoot: parent, localeRoot: sourceRoot, linted: "locale" }];
    }
  }
  return [];
}

const VERSION = /^\d+\.\d+\.\d+$/;
const minor = (version) => version.split(".").slice(0, 2).map(Number);

async function skillVersion(file) {
  if (!await exists(file)) return undefined;
  return parseFrontmatter(await readFile(file, "utf8")).metadata.version ?? null;
}

// GitHub-style anchors of the headings of a markdown file.
function anchorsOf(markdown) {
  const seen = new Map();
  const anchors = new Set();
  for (const line of markdown.replace(/^```[\s\S]*?^```/gm, "").split("\n")) {
    const heading = line.match(/^#{1,6}\s+(.+?)\s*#*$/);
    if (!heading) continue;
    const slug = heading[1].toLowerCase().replace(/<[^>]+>/g, "").replace(/[^\p{L}\p{N}\s_-]/gu, "").trim().replace(/\s/g, "-");
    const count = seen.get(slug) ?? 0;
    seen.set(slug, count + 1);
    anchors.add(count ? `${slug}-${count}` : slug);
  }
  return anchors;
}

export async function lint(directory, { deny = [], strictTranslations = false } = {}) {
  const problems = [];
  const report = (level, file, message) => problems.push({ level, file: toPosix(path.relative(process.cwd(), file)), message });
  const denied = denyMatchers(deny);
  const allLayers = await layers(directory);
  // A source with skills.sh.json offers its skills to "npx skills", which copies the files as they are:
  // the manifest must be current and skills may not rely on variables (RFC-0006, part B).
  const sourceRoot = sourceRootOf(directory, await isDirectory(path.join(directory, "packs")));
  const manifestFile = sourceRoot && path.join(sourceRoot, SKILLS_MANIFEST);
  const standalone = Boolean(manifestFile) && await exists(manifestFile);
  if (standalone) {
    for (const problem of await manifestProblems(sourceRoot, await readFile(manifestFile, "utf8"))) {
      report("error", manifestFile, `${problem}; regenerate it (in multi-agent-kit: npm run skills:manifest)`);
    }
  }
  // Skills from every pack end up side by side in skills/, so links to sibling skills resolve after sync.
  const skillNames = new Set();
  const pairs = await editions(sourceRoot);
  // Under a locale the English skills without a translation are still there, next to the translated ones.
  for (const pair of pairs.filter((candidate) => candidate.linted === "locale")) {
    for (const pack of await subdirectories(path.join(pair.baseRoot, "packs"))) {
      for (const name of await subdirectories(path.join(pair.baseRoot, "packs", pack, "skills"))) skillNames.add(name);
      for (const entry of (await readJson(path.join(pair.baseRoot, "packs", pack, "pack.json")))?.external || []) if (entry.as) skillNames.add(entry.as);
    }
  }
  // Versions keep the two languages in step (ADR-0010, section 2.7): only frontmatter is compared.
  for (const pair of pairs) {
    const localePacks = await subdirectories(path.join(pair.localeRoot, "packs"));
    const basePacks = await subdirectories(path.join(pair.baseRoot, "packs"));
    for (const pack of localePacks) {
      const localePack = path.join(pair.localeRoot, "packs", pack);
      const basePack = path.join(pair.baseRoot, "packs", pack);
      if (pair.linted === "locale" && (await readJson(path.join(localePack, "pack.json")))?.external) {
        report("error", path.join(localePack, "pack.json"), 'a locale pack may not declare "external": external skills belong to the base pack');
      }
      if (!basePacks.includes(pack)) continue;
      const translated = await layerItems(localePack, { label: pack });
      const originals = await layerItems(basePack, { label: pack });
      for (const item of translated) {
        const original = originals.find((candidate) => candidate.id === item.id);
        if (!original) continue;
        const inner = (files) => files.map((file) => file.relative).sort().join("\n");
        if (pair.linted === "locale" && inner(item.files) !== inner(original.files)) {
          report("error", path.join(localePack, item.kind, item.name), `the file list differs from the original ${pack}/${item.id}: a translation has the same files with the same names`);
        }
        if (item.kind !== "skills") continue;
        const localeVersion = await skillVersion(path.join(localePack, "skills", item.name, "SKILL.md"));
        const baseVersion = await skillVersion(path.join(basePack, "skills", item.name, "SKILL.md"));
        if (!VERSION.test(localeVersion || "") || !VERSION.test(baseVersion || "")) continue;
        const [left, right] = [minor(localeVersion), minor(baseVersion)];
        const ahead = left[0] - right[0] || left[1] - right[1];
        const where = toPosix(path.relative(process.cwd(), path.join(basePack, "skills", item.name)));
        if (ahead > 0) {
          report(strictTranslations ? "error" : "warning", path.join(basePack, "skills", item.name, "SKILL.md"), `${item.name}: translation is behind (${pair.code} ${left.join(".")}, en ${right.join(".")}); update ${where}`);
        } else if (ahead < 0) {
          report("warning", path.join(basePack, "skills", item.name, "SKILL.md"), `${item.name}: the English text is ahead of its source (en ${right.join(".")}, ${pair.code} ${left.join(".")}): bring the change into the ${pair.code} original or lower the version`);
        }
      }
      if (pair.linted === "locale") {
        const missing = originals.filter((item) => !translated.some((candidate) => candidate.id === item.id)).map((item) => item.id);
        if (missing.length) report("info", localePack, `no ${pair.code} translation, the English item is used: ${missing.join(", ")}`);
      }
    }
  }
  const versioned = pairs.length > 0;
  // pack.json is read once per layer; a broken one is a problem of that pack, not a crash of the run.
  const metas = new Map();
  for (const layer of allLayers) {
    const own = await subdirectories(path.join(layer.root, "skills"));
    for (const name of own) skillNames.add(name);
    try {
      metas.set(layer, await packMeta(layer.root));
    } catch (error) {
      metas.set(layer, { vars: {} });
      report("error", path.join(layer.root, "pack.json"), error.message.replace(/^.*pack\.json: /, ""));
      continue;
    }
    // External skills (RFC-0007) land next to the own ones. lint never asks the network, so it knows the
    // name of an external skill only from "as": a link to it and a name clash are checked only then.
    const named = (metas.get(layer).external || []).filter((entry) => entry.as).map((entry) => ({ name: entry.as, entry }));
    for (const { name } of named) skillNames.add(name);
    for (const problem of nameConflicts(layer.name, own, named)) report("error", path.join(layer.root, "pack.json"), problem);
  }
  const siblingSkill = (target) => {
    const match = target.match(/^(?:\.\.\/)+([a-z0-9-]+)\/SKILL\.md$/);
    return match && skillNames.has(match[1]);
  };

  for (const layer of allLayers) {
    const { vars } = metas.get(layer);
    for (const item of await layerItems(layer.root, { label: layer.name })) {
      if (item.kind === "skills") {
        const skillFile = item.files.find((file) => file.relative === `${item.name}/SKILL.md`);
        if (!skillFile) {
          report("error", path.join(layer.root, "skills", item.name), "missing SKILL.md");
        } else {
          const { attributes } = parseFrontmatter(await readFile(skillFile.absolute, "utf8"));
          if (attributes.name !== item.name) report("error", skillFile.absolute, `frontmatter name must be "${item.name}"`);
          if (!attributes.description) report("error", skillFile.absolute, "frontmatter description is required");
          else if (attributes.description.length > 1024) report("error", skillFile.absolute, "description is longer than 1024 characters");
          if (versioned) {
            const { version } = parseFrontmatter(await readFile(skillFile.absolute, "utf8")).metadata;
            if (!version) report("warning", skillFile.absolute, 'no version: add metadata.version ("1.0.0") to the frontmatter, it keeps the translation in step');
            else if (!VERSION.test(version)) report("warning", skillFile.absolute, `metadata.version "${version}" must look like "1.2.0"`);
          }
        }
      }
      if (item.kind === "agents" && item.files[0].relative.endsWith(".md")) {
        const { attributes } = parseFrontmatter(await readFile(item.files[0].absolute, "utf8"));
        if (!attributes.name || !attributes.description) report("error", item.files[0].absolute, "agent needs name and description");
      }
      if (["commands", "rules"].includes(item.kind) || (item.kind === "agents" && item.files[0].relative.endsWith(".mdc"))) {
        const { attributes } = parseFrontmatter(await readFile(item.files[0].absolute, "utf8"));
        if (!attributes.description) report(item.kind === "commands" ? "error" : "warning", item.files[0].absolute, "description is missing");
      }

      for (const file of item.files) {
        const content = await readFile(file.absolute, "utf8");
        const lines = content.split("\n");
        lines.forEach((line, index) => {
          for (const [pattern, name] of SECRET_PATTERNS) {
            if (pattern.test(line)) report("error", `${file.absolute}:${index + 1}`, `looks like a ${name}`);
          }
          for (const pattern of denied) {
            if (pattern.test(line)) report("error", `${file.absolute}:${index + 1}`, `matches deny pattern ${pattern}`);
          }
        });
        for (const match of content.matchAll(/\{\{\s*vars\.([A-Za-z0-9_-]+)\s*\}\}/g)) {
          if (!(match[1] in vars)) report("warning", file.absolute, `{{vars.${match[1]}}} has no default in ${layer.name}/pack.json`);
        }
        if (standalone && item.kind === "skills" && isMarkdown(file.relative)) {
          for (const variable of new Set([...content.matchAll(/\{\{\s*(?:vars|mak)\.[A-Za-z0-9_-]+\s*\}\}/g)].map((match) => match[0]))) {
            report("warning", file.absolute, `${variable}: the skill will not work when installed with "npx skills", which copies files without rendering variables; write the value out or move the text to a rule, agent or command`);
          }
        }
        const prose = content.replace(/^```[\s\S]*?^```/gm, "").replace(/`[^`\n]*`/g, "");
        for (const match of prose.matchAll(/\]\(([^)\s]+)\)/g)) {
          const target = match[1];
          if (/^([a-z]+:|#|\{\{)/i.test(target) || siblingSkill(target)) continue;
          let resolved;
          try {
            resolved = path.resolve(path.dirname(file.absolute), decodeURI(target.split("#")[0]));
          } catch {
            // A stray "%" in third-party text is not a reason to stop the whole run.
            report("warning", file.absolute, `link ${target} cannot be decoded (a "%" that is not an escape)`);
            continue;
          }
          if (!await exists(resolved)) report("warning", file.absolute, `broken link ${target}`);
          else if (target.includes("#") && target.split("#")[1] && isMarkdown(resolved) && !anchorsOf(await readFile(resolved, "utf8")).has(decodeURIComponent(target.split("#")[1]).toLowerCase())) {
            report(versioned ? "error" : "warning", file.absolute, `link ${target}: no heading for #${target.split("#")[1]} in the target file`);
          }
          // Generated copies live in other folders: only links inside the layer are rewritten by sync.
          else if (!resolved.startsWith(`${layer.root}${path.sep}`)) report("warning", file.absolute, `link ${target} leaves ${layer.name}; start links to project files with {{mak.root}}`);
        }
      }
    }
  }
  return problems;
}
