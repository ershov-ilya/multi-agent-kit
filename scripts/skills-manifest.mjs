#!/usr/bin/env node
// Writes skills.sh.json: the list of pack folders with skills for "npx skills add <owner>/<repo>".
// Usage: node scripts/skills-manifest.mjs [--check]
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";
import { SKILLS_MANIFEST, manifestText, skillsManifest } from "../src/skills-manifest.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const file = path.join(root, SKILLS_MANIFEST);
const text = manifestText(await skillsManifest(root));
const current = await readFile(file, "utf8").catch(() => null);
if (process.argv.includes("--check")) {
  if (current !== text) {
    console.error(`${SKILLS_MANIFEST} is out of date: run "npm run skills:manifest"`);
    process.exit(1);
  }
  console.log(`${SKILLS_MANIFEST} is up to date`);
} else if (current === text) {
  console.log(`${SKILLS_MANIFEST} is up to date`);
} else {
  await writeFile(file, text, "utf8");
  console.log(`wrote ${SKILLS_MANIFEST}`);
}
