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

export async function lint(directory, { deny = [] } = {}) {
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
          // Generated copies live in other folders: only links inside the layer are rewritten by sync.
          else if (!resolved.startsWith(`${layer.root}${path.sep}`)) report("warning", file.absolute, `link ${target} leaves ${layer.name}; start links to project files with {{mak.root}}`);
        }
      }
    }
  }
  return problems;
}
