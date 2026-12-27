#!/usr/bin/env node
// The Russian edition as a command: the engine of multi-agent-kit with the locale "ru" as the default
// for a new config ("add", "init", "create", "new-kit"). An existing config keeps its own "locale".
// Usage: npx -y multi-agent-kit-ru@2 add seogeo
import { existsSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import process from "node:process";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
process.env.MULTI_AGENT_KIT_LOCALE ||= "ru";

function engine() {
  try {
    // Installed from npm: the kit is a dependency in the same node_modules.
    const manifest = createRequire(import.meta.url).resolve("multi-agent-kit/package.json");
    return path.join(path.dirname(manifest), "bin", "multi-agent-kit.mjs");
  } catch {
    // A checkout of the repository: this package is a folder inside the kit.
    const local = path.resolve(here, "..", "..", "bin", "multi-agent-kit.mjs");
    if (existsSync(local)) return local;
    throw new Error('multi-agent-kit is not installed next to multi-agent-kit-ru: run "npm i -D multi-agent-kit multi-agent-kit-ru"');
  }
}

try {
  await import(pathToFileURL(engine()).href);
} catch (error) {
  console.error(`multi-agent-kit-ru: ${error.message}`);
  process.exitCode = 1;
}
