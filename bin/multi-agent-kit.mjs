#!/usr/bin/env node
import { readFile } from "node:fs/promises";
import path from "node:path";
import process from "node:process";
import { add } from "../src/add.mjs";
import { adopt } from "../src/adopt.mjs";
import { catalog } from "../src/catalog.mjs";
import { discover } from "../src/discover.mjs";
import { adoptNew, disable, enable, remove, setLocale } from "../src/manage.mjs";
import { CONFIG_FILE, loadConfig } from "../src/config.mjs";
import { exists } from "../src/util.mjs";
import { installGitHooks } from "../src/hooks.mjs";
import { affects, projectsOf, watch } from "../src/watch.mjs";
import { create, createKit } from "../src/create.mjs";
import { decisions, DECISIONS_USAGE } from "../src/decisions.mjs";
import { init } from "../src/init.mjs";
import { lint } from "../src/lint.mjs";
import { ownPackage } from "../src/sources.mjs";
import { plan, sync } from "../src/sync.mjs";

const HELP = `multi-agent-kit ${ownPackage.version}

Usage:
  multi-agent-kit sync [--check] [--update] [--take-over] [--quiet]
                                              generate agent files from multi-agent-kit.json;
                                              --update fetches git sources and moves external skills
                                              (pack.json "external") to the head of their branch; without
                                              it they stay on the commit in multi-agent-kit.lock.json;
                                              --take-over adopts hand-made copies equal to their source;
                                              --quiet prints one line only when something changed and
                                              never fails (for hooks)
  multi-agent-kit check [--strict]            same as sync --check; --strict also fails on items added
                                              by hand in tool folders
  multi-agent-kit watch                       regenerate whenever the config, the local layer or a source
                                              connected by "path" changes
  multi-agent-kit hooks install|uninstall     add or remove the git hooks: check --strict before a commit,
                                              sync after a merge or checkout
  multi-agent-kit list [--enabled] [--long] [--json]
                                              catalog of all sources (public, team, private), packs and
                                              items with their state in this project
  multi-agent-kit add <pack|item>... [--targets cursor,claude,...] [--locale ru]
                                              install packs or single skills/agents/rules with one command:
                                              without multi-agent-kit.json it creates a minimal one
                                              ("packs": [], tools found in the project) and syncs; with a
                                              config it equals enable; --locale also sets the language
  multi-agent-kit locale <code|en|none>       language of the kit in this project: "ru" puts the Russian
                                              edition over the English one (items without a translation
                                              stay English), "en" confirms English, "none" removes the key;
                                              then syncs
  multi-agent-kit remove <pack|item>...       same as disable
  multi-agent-kit enable <pack|item>...       turn packs or single skills/agents/rules on, then sync once
  multi-agent-kit disable <pack|item>...      turn them off, then sync once
  multi-agent-kit adopt <file>...             copy hand edits of generated files back to their source
  multi-agent-kit adopt --new [name...] [--to local|source:pack] [--from .claude]
                                              move skills/agents/rules added by hand into a layer and
                                              generate them for every tool
  multi-agent-kit delete <item> [--yes]       remove an item from writable sources, outputs and copies;
                                              without --yes only shows what would be removed
  multi-agent-kit lint [dir] [--deny file] [--strict-translations]
                                              validate packs (default: ./packs or the local layer); a
                                              source with locales also gets its translations checked by
                                              version, --strict-translations makes a lagging one an error
  multi-agent-kit ${DECISIONS_USAGE}
  multi-agent-kit init [--locale ru]          create multi-agent-kit.json in this project
  multi-agent-kit create <dir> [--name n] [--install] [--no-git] [--locale ru]
                                              start a new project from the template
  multi-agent-kit new-kit <dir> [--id id] [--public] [--no-git] [--locale ru]
                                              start a private (default) or team source of packs

Options:
  --root <dir>   project root (default: current directory)
`;

function takeOption(args, name) {
  const index = args.indexOf(name);
  if (index === -1) return undefined;
  const value = args[index + 1];
  if (!value || value.startsWith("--")) throw new Error(`${name} needs a value`);
  args.splice(index, 2);
  return value;
}

function takeFlag(args, name) {
  const index = args.indexOf(name);
  if (index === -1) return false;
  args.splice(index, 1);
  return true;
}

function assertNoOptions(args) {
  const unknown = args.filter((argument) => argument.startsWith("--"));
  if (unknown.length) throw new Error(`Unknown option: ${unknown.join(", ")}`);
}

function truncate(text, length) {
  return text.length > length ? `${text.slice(0, length - 1)}…` : text;
}

function printCatalog({ sources, packs, entries, localeOnly }, discovered, { enabledOnly, long }) {
  const mark = { on: "on ", off: "   ", excluded: "ex ", overridden: "ovr" };
  for (const source of sources) {
    console.log(`\n${source.id} — ${source.private ? "private" : "public"}, ${source.mode} ${source.directory}${source.locale ? `, locale ${source.locale.code} from ${source.locale.directory}` : ""}`);
    for (const pack of packs.filter((candidate) => candidate.source === source.id)) {
      const items = entries.filter((entry) => entry.layer === pack.label && (!enabledOnly || entry.status === "on"));
      if (enabledOnly && !pack.enabled && !items.length) continue;
      console.log(`  [${pack.enabled ? "x" : " "}] ${pack.name}${pack.description ? ` — ${truncate(pack.description, 90)}` : ""}`);
      for (const entry of items) {
        const origin = entry.external ? ` [external: ${entry.external.repository}${entry.external.sha ? ` @${entry.external.sha.slice(0, 7)}` : ""}${entry.external.commit ? "" : ", not committed"}${entry.external.named ? "" : ", name known after the first sync"}]` : "";
        // The language is shown where it tells something: under an active locale, and always with --long.
        const language = entry.language && (long || source.locale) ? ` [${entry.language}${entry.fallback ? ", not translated" : ""}${long && entry.version ? ` v${entry.version}` : ""}]` : long && entry.version ? ` [v${entry.version}]` : "";
        const note = `${language}${origin}${entry.status === "overridden" ? ` (replaced by ${entry.overriddenBy})` : ""}`;
        const description = long && entry.description ? ` — ${truncate(entry.description, 110)}` : "";
        console.log(`        ${mark[entry.status]} ${entry.id}${note}${description}`);
      }
    }
  }
  const own = entries.filter((entry) => entry.source === "local" || entry.source === "sub");
  for (const layer of [...new Set(own.map((entry) => entry.layer))]) {
    console.log(`\n${layer} — ${layer.startsWith("sub:") ? "subproject layer" : "this project's own layer"}`);
    for (const entry of own.filter((candidate) => candidate.layer === layer)) {
      const note = entry.status === "overridden" ? ` (replaced by ${entry.overriddenBy})` : "";
      console.log(`        ${mark[entry.status]} ${entry.id}${note}${long && entry.description ? ` — ${truncate(entry.description, 110)}` : ""}`);
    }
  }
  if (discovered.length) {
    console.log("\nnot managed yet (added by hand):");
    for (const item of discovered) console.log(`        new ${item.id} — ${item.copies.map((copy) => copy.location).join(", ")}`);
  }
  const codes = [...new Set((localeOnly || []).map((pack) => pack.locale))];
  for (const code of codes) {
    const count = localeOnly.filter((pack) => pack.locale === code).length;
    console.log(`\n${count} more pack${count === 1 ? "" : "s"} with locale "${code}" (multi-agent-kit locale ${code})`);
  }
  console.log("\non = in use, ex = excluded, ovr = replaced by a later layer, [x] = pack enabled");
  console.log('change: multi-agent-kit enable|disable <pack|item>; take new ones: multi-agent-kit adopt --new');
}

function reportDiscovered(discovered, config) {
  if (!discovered.length) return;
  console.log(`found ${discovered.length} item(s) added by hand: ${discovered.map((item) => item.id).join(", ")}`);
  if (config.local) {
    console.log(`move them to the local layer (${config.local}) and generate them for every tool: multi-agent-kit adopt --new`);
  } else if (config.subprojects.length) {
    const names = config.subprojects.map((entry) => entry.path).join(", ");
    console.log(`move them to a subproject (${names}) or a pack and generate them for every tool: multi-agent-kit adopt --new --to <subproject|source:pack>`);
  } else {
    console.log("move them to a pack and generate them for every tool: multi-agent-kit adopt --new --to <source:pack>");
  }
}

function reportAdoption({ adopted, skipped }) {
  for (const item of adopted) console.log(`adopted  ${item.id}: ${item.from} -> ${item.to}`);
  for (const item of skipped) console.log(`skipped  ${item.id}: ${item.reason}`);
}

// External skills (RFC-0007) that were installed or moved to another commit in this run, with what a
// person should know about the third-party files that came with them.
function reportExternal(result, label = "") {
  for (const event of result.externalEvents) {
    console.log(`${label}external skill ${event.line ?? `${event.name}: installed from ${event.repository} at ${event.to.slice(0, 7)} (${event.label})`}`);
    for (const warning of event.warnings) console.warn(`${label}warning: external skill ${event.name}: ${warning}`);
  }
}

const reportSynced = (synced) => {
  for (const entry of synced || []) reportExternal(entry.result, entry.label ? `${entry.label}: ` : "");
};

const LANGUAGE_SWITCHED = 'generated files switched from Russian to English; run "multi-agent-kit locale ru" to keep Russian, or "multi-agent-kit locale en" to confirm English';

// Syncs or checks one project and prints its report; returns false when something needs attention.
async function syncProject(root, label, { check, update, takeOver, strict = false, quiet = false }) {
  const warn = quiet ? () => {} : console.warn;
  let result = await sync(root, { check, update, takeOver, warn });
  const adoption = { adopted: [], skipped: [] };
  if (!check && result.config.autoAdopt && result.discovered.length) {
    Object.assign(adoption, await adoptNew(root, { to: result.config.autoAdopt }));
    result = { ...await sync(root, { check, takeOver, warn }), externalEvents: result.externalEvents, languageSwitched: result.languageSwitched };
  }
  if (quiet) {
    // One line, and only when something happened.
    const parts = [];
    if (adoption.adopted.length) parts.push(`adopted ${adoption.adopted.map((item) => item.id).join(", ")}`);
    // The only signal that new third-party text has entered the project (RFC-0007).
    for (const event of result.externalEvents) if (event.line) console.log(`${label}multi-agent-kit: external skill ${event.line}`);
    if (result.changed.length || result.stale.length) parts.push(`${result.changed.length} files updated, ${result.stale.length} removed`);
    if (result.gitHooks.length) parts.push(`git hooks ${result.gitHooks.join(", ")} installed`);
    if (result.languageSwitched) parts.push(LANGUAGE_SWITCHED);
    if (result.discovered.length) {
      parts.push(`${result.discovered.length} item(s) added by hand: ${result.discovered.map((item) => item.id).join(", ")}; move them with "${result.config.cli} adopt --new"`);
    }
    if (parts.length) console.log(`${label}multi-agent-kit: ${parts.join("; ")}`);
    return true;
  }
  reportAdoption(adoption);
  if (result.takenOver.length && !check) console.log(`${label}took over ${result.takenOver.length} hand-made copies that equal their source`);
  if (result.languageSwitched && !check) console.warn(`${label}${LANGUAGE_SWITCHED}`);
  reportDiscovered(result.discovered, result.config);
  for (const shadow of result.shadows) console.log(`${label}overrides ${shadow.id}: ${shadow.by} replaces ${shadow.from}`);
  for (const note of result.hookNotes) console.log(`${label}${note}`);
  for (const note of result.externalNotes) console.log(`${label}${note}`);
  if (!check) reportExternal(result, label);
  // One warning per source item, not per generated copy.
  const broken = new Map();
  for (const link of result.brokenLinks) if (!broken.has(`${link.label} ${link.link}`)) broken.set(`${link.label} ${link.link}`, link);
  for (const link of broken.values()) console.warn(`${label}warning: ${link.label}: link ${link.link} does not resolve from ${link.file}; use {{mak.root}} for project files`);
  if (result.gitHooks.length) console.log(`${label}git hooks installed: ${result.gitHooks.join(", ")}`);
  const problems = [];
  if (result.trackedPrivate.length) {
    problems.push(`private files are tracked by git (run git rm --cached): ${result.trackedPrivate.join(", ")}`);
  }
  if (check) {
    if (result.changed.length || result.stale.length) {
      problems.push(`agent files are out of date: ${[...result.changed, ...result.stale].join(", ")}`);
      problems.push(`run "multi-agent-kit sync"; if you edited a generated file by hand, run "multi-agent-kit adopt <file>" first`);
      if (result.languageSwitched) problems.push(LANGUAGE_SWITCHED.replace("switched", "will switch"));
    }
    if (strict && result.discovered.length) {
      problems.push(`items added by hand are not in any layer: ${result.discovered.map((item) => item.id).join(", ")}; run "multi-agent-kit adopt --new"`);
    }
    if (problems.length) console.error(problems.map((problem) => `${label}${problem}`).join("\n"));
    else console.log(`${label}multi-agent-kit: up to date`);
    return !problems.length;
  }
  const privateCount = [...result.outputs.values()].filter((output) => output.private).length;
  console.log(`${label}multi-agent-kit: ${result.outputs.size} files (${result.changed.length} changed, ${result.stale.length} removed${privateCount ? `, ${privateCount} private` : ""})`);
  if (problems.length) console.error(problems.map((problem) => `${label}${problem}`).join("\n"));
  return !problems.length;
}

async function readStdin() {
  if (process.stdin.isTTY) return "";
  let text = "";
  for await (const chunk of process.stdin) text += chunk;
  return text;
}

// A session hook after a file edit passes the edit as JSON on stdin (Claude Code: tool_input.file_path,
// Cursor: file_path). Edits outside the layers cannot change generated files, so they are skipped.
async function editedOutsideLayers(root) {
  let payload;
  try {
    payload = JSON.parse(await readStdin());
  } catch {
    return false;
  }
  const file = payload?.tool_input?.file_path ?? payload?.file_path ?? payload?.tool_input?.path;
  if (typeof file !== "string") return false;
  return !await affects(root, file);
}

function labelFor(root, project, many) {
  if (!many) return "";
  return project === root ? "(root) " : `${path.relative(root, project)}: `;
}

async function main() {
  const args = process.argv.slice(2);
  const command = args.shift();
  const root = path.resolve(takeOption(args, "--root") || process.cwd());

  if (!command || command === "help" || command === "--help" || command === "-h") {
    console.log(HELP);
    return;
  }
  if (command === "--version" || command === "-v") {
    console.log(ownPackage.version);
    return;
  }

  if (command === "sync" || command === "check") {
    const check = command === "check" || takeFlag(args, "--check");
    takeFlag(args, "--write"); // accepted for compatibility with the old sync script
    const update = takeFlag(args, "--update");
    const takeOver = takeFlag(args, "--take-over");
    const strict = takeFlag(args, "--strict");
    const quiet = takeFlag(args, "--quiet");
    const fromHook = takeFlag(args, "--from-hook");
    assertNoOptions(args);
    if (quiet) {
      // Hooks must never block a session or a commit: errors go to stderr and the exit code stays 0.
      try {
        if (fromHook && await editedOutsideLayers(root)) return;
        const projects = await projectsOf(root);
        // No network at session start: hooks never pass --update, so git sources are not fetched and
        // external skills stay on their pinned commits.
        for (const project of projects) await syncProject(project, labelFor(root, project, projects.length > 1), { check: false, update, takeOver: false, quiet: true });
      } catch (error) {
        console.error(`multi-agent-kit: ${error.message}`);
      }
      return;
    }
    // In a monorepo every subproject is synced with its own config first, then the root.
    const projects = await projectsOf(root);
    let failed = false;
    for (const project of projects) {
      failed = !await syncProject(project, labelFor(root, project, projects.length > 1), { check, update, takeOver, strict }) || failed;
    }
    if (failed) process.exitCode = 1;
    return;
  }

  if (command === "watch") {
    assertNoOptions(args);
    const projects = await projectsOf(root);
    const many = projects.length > 1;
    const regenerate = async (changed) => {
      for (const project of changed) await syncProject(project, labelFor(root, project, many), { check: false, update: false, takeOver: false, quiet: true });
    };
    const onError = (error) => console.error(`multi-agent-kit: ${error.message}`);
    await regenerate(projects).catch(onError);
    const watcher = await watch(root, { regenerate, onError });
    console.log(`multi-agent-kit: watching ${watcher.entries.length} paths; stop with Ctrl+C`);
    await new Promise((resolve) => {
      for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, resolve);
    });
    watcher.stop();
    return;
  }

  if (command === "hooks") {
    const action = args.shift();
    assertNoOptions(args);
    if (!["install", "uninstall"].includes(action) || args.length) throw new Error("usage: multi-agent-kit hooks install|uninstall");
    // In a monorepo every subproject may be a repository of its own.
    for (const project of await projectsOf(root)) {
      const config = await loadConfig(project);
      const result = await installGitHooks(project, config, { uninstall: action === "uninstall" });
      const label = project === root ? "" : `${path.relative(root, project)}: `;
      if (result.status !== "ok") {
        console.log(`${label}${result.message}`);
        for (const line of result.lines || []) console.log(`  ${line}`);
      } else {
        console.log(`${label}${result.changed.length ? `${action === "install" ? "installed" : "removed"} ${result.changed.join(", ")} in ${result.directory}` : "git hooks already up to date"}`);
      }
    }
    return;
  }

  if (command === "list") {
    const enabledOnly = takeFlag(args, "--enabled");
    const long = takeFlag(args, "--long");
    const json = takeFlag(args, "--json");
    assertNoOptions(args);
    const result = await catalog(root);
    const { outputs } = await plan(root);
    const discovered = await discover(root, outputs, result.config.targets);
    if (json) {
      const entries = result.entries.map(({ files, root: _root, ...entry }) => entry);
      console.log(JSON.stringify({ locale: result.config.locale, sources: result.sources.map(({ id, private: hidden, mode, directory, locale }) => ({ id, private: hidden, mode, directory, ...(locale ? { locale: { id: locale.id, code: locale.code, mode: locale.mode, directory: locale.directory } } : {}) })), packs: result.packs, localeOnly: result.localeOnly, entries, new: discovered.map(({ id, copies, identical }) => ({ id, locations: copies.map((copy) => copy.location), identical })) }, null, 2));
      return;
    }
    printCatalog(result, discovered, { enabledOnly, long });
    return;
  }

  if (command === "add") {
    const targets = takeOption(args, "--targets");
    const locale = takeOption(args, "--locale");
    assertNoOptions(args);
    if (!args.length) throw new Error('add needs at least one pack or item, for example "multi-agent-kit add seogeo"');
    const result = await add(root, args, { targets, locale });
    if (result.created) console.log(`created ${CONFIG_FILE} for ${result.config.name} (targets: ${result.config.targets.join(", ")}${result.config.locale ? `, locale: ${result.config.locale}` : ""})`);
    console.log(result.message);
    reportSynced(result.synced);
    if (result.created) {
      console.log(`installed into: ${result.places.join(", ") || "nothing to generate for these targets"}`);
      console.log(`see what else is available: ${result.cli} list --long`);
      console.log(`add a whole pack: ${result.cli} add <pack>`);
      if (result.suggestDependency) {
        const packages = ["multi-agent-kit", ...(/^npx -y multi-agent-kit-[a-z-]+@/.test(result.config.cli || "") ? [result.config.cli.split(" ")[2].split("@")[0]] : [])];
        console.log(`package.json has no multi-agent-kit dependency: "npm i -D ${packages.join(" ")}" pins one version for the team (then drop "cli" from the config)`);
      }
    }
    return;
  }

  if (["enable", "disable", "remove"].includes(command)) {
    assertNoOptions(args);
    if (!args.length) throw new Error(`${command} needs at least one pack or item, see "multi-agent-kit list"`);
    const result = await (command === "enable" ? enable : disable)(root, args);
    console.log(result.message);
    reportSynced(result.synced);
    return;
  }

  if (command === "locale") {
    assertNoOptions(args);
    if (args.length !== 1) throw new Error('usage: multi-agent-kit locale <code|en|none>, for example "multi-agent-kit locale ru"');
    const result = await setLocale(root, args[0]);
    const where = result.changed.length ? ` in ${result.changed.map((project) => (project === "." ? CONFIG_FILE : `${project}/${CONFIG_FILE}`)).join(", ")}` : "";
    if (!result.changed.length) console.log(result.locale ? `locale is already "${result.locale}"` : "no locale is set");
    else console.log(result.locale ? `locale set to "${result.locale}"${where}` : `locale removed${where}: the kit is in English`);
    const projects = result.synced || [];
    for (const entry of projects) {
      const label = projects.length > 1 ? (entry.label ? `${entry.label}: ` : "(root) ") : "";
      console.log(`${label}multi-agent-kit: ${entry.result.outputs.size} files (${entry.result.changed.length} changed, ${entry.result.stale.length} removed)`);
    }
    reportSynced(result.synced);
    return;
  }

  if (command === "delete") {
    const yes = takeFlag(args, "--yes");
    assertNoOptions(args);
    if (args.length !== 1) throw new Error("delete needs one item, see \"multi-agent-kit list\"");
    const result = await remove(root, args[0], { yes });
    for (const action of result.actions) {
      const verb = action.type === "exclude" ? "" : action.type === "delete-source" ? "delete source " : action.type === "delete-external" ? "remove external " : "delete copy   ";
      console.log(`${result.dryRun ? "would " : ""}${verb}${action.label}${action.packFile ? ` (${path.relative(root, action.packFile) || action.packFile})` : ""}${action.target ? ` (${path.relative(root, action.target) || action.target})` : ""}`);
    }
    const shared = result.actions.filter((action) => action.shared);
    if (shared.length) {
      console.log(`${result.dryRun ? "this would change" : "changed"} shared sources: commit and push them; other projects drop the item on their next "sync --update"`);
    }
    if (result.dryRun) console.log('nothing removed yet: run again with --yes');
    return;
  }

  if (command === "adopt" && args.includes("--new")) {
    takeFlag(args, "--new");
    const to = takeOption(args, "--to");
    const from = takeOption(args, "--from");
    assertNoOptions(args);
    const result = await adoptNew(root, { to, from, names: args });
    if (!result.adopted.length && !result.skipped.length) console.log("no new items found");
    reportAdoption(result);
    if (result.skipped.length) process.exitCode = 1;
    return;
  }

  if (command === "adopt") {
    assertNoOptions(args);
    if (!args.length) throw new Error("adopt needs at least one generated file, or --new");
    // Paths are relative to where the command runs; each file goes to the project that generated it
    // (the nearest folder with multi-agent-kit.json), so this also works from a monorepo root.
    const byProject = new Map();
    for (const argument of args) {
      const absolute = path.resolve(process.cwd(), argument);
      let owner = path.dirname(absolute);
      while (!await exists(path.join(owner, CONFIG_FILE)) && path.dirname(owner) !== owner) owner = path.dirname(owner);
      if (!await exists(path.join(owner, CONFIG_FILE))) owner = root;
      byProject.set(owner, [...(byProject.get(owner) || []), absolute]);
    }
    const results = [];
    for (const [owner, files] of byProject) results.push(...await adopt(owner, files));
    for (const result of results) {
      console.log(`${result.status.padEnd(9)} ${result.file}${result.source ? ` -> ${result.source}` : ""}${result.message ? `: ${result.message}` : ""}`);
    }
    if (results.some((result) => result.status === "error")) process.exitCode = 1;
    return;
  }

  if (command === "lint") {
    const denyFile = takeOption(args, "--deny");
    const strictTranslations = takeFlag(args, "--strict-translations");
    assertNoOptions(args);
    const deny = denyFile ? (await readFile(denyFile, "utf8")).split("\n") : [];
    const directory = path.resolve(root, args[0] || "packs");
    const problems = await lint(directory, { deny, strictTranslations });
    for (const problem of problems) console.log(`${problem.level.padEnd(7)} ${problem.file}: ${problem.message}`);
    const errors = problems.filter((problem) => problem.level === "error").length;
    const warnings = problems.filter((problem) => problem.level === "warning").length;
    console.log(`multi-agent-kit lint: ${errors} errors, ${warnings} warnings`);
    if (errors) process.exitCode = 1;
    return;
  }

  if (command === "decisions") {
    const output = await decisions(root, args);
    if (output) console.log(output);
    return;
  }

  if (command === "init") {
    const locale = takeOption(args, "--locale");
    assertNoOptions(args);
    const config = await init(root, { locale });
    console.log(`created multi-agent-kit.json for ${config.name}${config.local ? ` with local layer ${config.local}` : ""}${config.locale ? `, locale ${config.locale}` : ""}`);
    return;
  }

  if (command === "create") {
    const name = takeOption(args, "--name");
    const install = takeFlag(args, "--install");
    const initGit = !takeFlag(args, "--no-git");
    const locale = takeOption(args, "--locale");
    assertNoOptions(args);
    if (args.length !== 1) throw new Error("create needs a target directory");
    const result = await create(args[0], { name, install, initGit, locale });
    console.log(`created ${result.projectName} in ${result.directory} (${result.generated} agent files)`);
    console.log(`next: cd ${path.relative(process.cwd(), result.directory) || "."}${install ? "" : " && npm install"} && npm run agents:check`);
    return;
  }

  if (command === "new-kit") {
    const id = takeOption(args, "--id");
    const publicKit = takeFlag(args, "--public");
    const initGit = !takeFlag(args, "--no-git");
    const locale = takeOption(args, "--locale");
    assertNoOptions(args);
    if (args.length !== 1) throw new Error("new-kit needs a target directory");
    const result = await createKit(args[0], { id, publicKit, initGit, locale });
    console.log(`created ${publicKit ? "public" : "private"} kit "${result.id}" in ${result.directory}`);
    console.log(`next: edit packs/team, push it to a ${publicKit ? "" : "private "}repository and add it to "sources" in a project (see README.md)`);
    return;
  }

  throw new Error(`Unknown command: ${command}\n\n${HELP}`);
}

try {
  await main();
} catch (error) {
  console.error(`multi-agent-kit: ${error.message}`);
  process.exitCode = 1;
}
