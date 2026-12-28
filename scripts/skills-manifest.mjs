#!/usr/bin/env node
// Writes skills.sh.json: the list of pack folders with skills for "npx skills add <owner>/<repo>".
// Usage: node scripts/skills-manifest.mjs [--check]
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";
import { SKILLS_MANIFEST, manifestText, skillsManifest } from "../src/skills-manifest.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
// One manifest per edition: the third-party CLI reads the one of the folder it is pointed at, so the
// root lists English skills and each locale package its own (ADR-0010, section 5.8).
const source = JSON.parse(await readFile(path.join(root, "multi-agent-kit.source.json"), "utf8"));
const roots = [root, ...Object.entries(source.locales || {}).map(([code, locale]) => path.join(root, locale.path || `preset-${code}`))];
let stale = false;
for (const sourceRoot of roots) {
  const file = path.join(sourceRoot, SKILLS_MANIFEST);
  const name = path.relative(root, file);
  const text = manifestText(await skillsManifest(sourceRoot));
  const current = await readFile(file, "utf8").catch(() => null);
  if (current === text) console.log(`${name} is up to date`);
  else if (process.argv.includes("--check")) {
    console.error(`${name} is out of date: run "npm run skills:manifest"`);
    stale = true;
  } else {
    await writeFile(file, text, "utf8");
    console.log(`wrote ${name}`);
  }
}
if (stale) process.exit(1);
