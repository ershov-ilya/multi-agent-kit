import path from "node:path";
import { indexPacks, layerItems } from "./collect.mjs";

// skills.sh.json tells the third-party "skills" CLI (npx skills add <owner>/<repo>) where skill folders
// live: it does not look into packs/ on its own (RFC-0006, part B).
export const SKILLS_MANIFEST = "skills.sh.json";

// The manifest a source should carry: every pack with at least one skill, in alphabetical order.
export async function skillsManifest(sourceRoot) {
  const paths = [];
  for (const pack of await indexPacks([{ id: "source", directory: sourceRoot }])) {
    const items = await layerItems(pack.directory, { label: pack.name });
    const hasSkill = items.some((item) => item.kind === "skills" && item.files.some((file) => file.relative === `${item.name}/SKILL.md`));
    if (hasSkill) paths.push(`./packs/${pack.name}/skills`);
  }
  return { paths: paths.sort() };
}

export const manifestText = (manifest) => `${JSON.stringify(manifest, null, 2)}\n`;

// What is wrong with the manifest on disk, as a list of messages; empty when it is current.
export async function manifestProblems(sourceRoot, text) {
  let current;
  try {
    current = JSON.parse(text);
  } catch (error) {
    return [`invalid JSON (${error.message})`];
  }
  if (!Array.isArray(current?.paths)) return ['"paths" must be an array'];
  const expected = (await skillsManifest(sourceRoot)).paths;
  const problems = [];
  const missing = expected.filter((entry) => !current.paths.includes(entry));
  const extra = current.paths.filter((entry) => !expected.includes(entry));
  if (missing.length) problems.push(`packs with skills are not listed: ${missing.join(", ")}`);
  if (extra.length) problems.push(`paths that are not a pack with skills: ${extra.join(", ")}`);
  if (!problems.length && manifestText(current) !== manifestText({ paths: expected })) problems.push("differs from the generated file (order or extra keys)");
  return problems;
}

export const sourceRootOf = (directory, hasPacks) => (hasPacks ? directory : path.basename(directory) === "packs" ? path.dirname(directory) : null);
