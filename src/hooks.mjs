import { chmod, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { exists, git, toPosix } from "./util.mjs";

const START = "# multi-agent-kit:start";
const END = "# multi-agent-kit:end";
// pre-commit stops a commit with stale or hand-made agent files; after a merge or checkout the files
// are regenerated (RFC-0005, section 7.3).
const HOOKS = {
  "pre-commit": { command: "check --strict", onError: "exit 1" },
  "post-merge": { command: "sync --quiet", onError: "true" },
  "post-checkout": { command: "sync --quiet", onError: "true" },
};

const quote = (text) => `'${text.replaceAll("'", "'\\''")}'`;
const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

function block(tag, prefix, cli, hook) {
  const run = `${cli} ${hook.command}`;
  const line = prefix ? `(cd ${quote(prefix)} && ${run}) || ${hook.onError}` : `${run} || ${hook.onError}`;
  return `${START}${tag}\n${line}\n${END}${tag}`;
}

// Adds (or with uninstall removes) the kit's block in .git/hooks of the repository that holds the
// project. An existing hook is chained, never replaced; a hooks folder managed by another tool
// (core.hooksPath, husky) is left alone and the lines to add are returned instead.
export async function installGitHooks(root, config, { uninstall = false } = {}) {
  const top = git(root, ["rev-parse", "--show-toplevel"]);
  if (top.status !== 0) {
    return { status: "no-repository", changed: [], message: `${root} is not inside a git repository: there is nowhere to install git hooks` };
  }
  const prefix = toPosix(path.relative(top.stdout.trim(), root));
  const tag = prefix ? ` ${prefix}` : "";
  const hooksPath = git(root, ["config", "--get", "core.hooksPath"]).stdout.trim();
  if (hooksPath) {
    const lines = Object.entries(HOOKS).map(([name, hook]) => `${name}: ${block(tag, prefix, config.cli, hook).split("\n")[1]}`);
    return { status: "hooks-path", changed: [], message: `core.hooksPath is set to ${hooksPath}: add these lines to its hooks by hand`, lines };
  }
  const directory = path.resolve(root, git(root, ["rev-parse", "--git-path", "hooks"]).stdout.trim());
  const pattern = new RegExp(`\\n?${escape(`${START}${tag}`)}\\n[\\s\\S]*?\\n${escape(`${END}${tag}`)}(?=\\n|$)`);
  const changed = [];
  for (const [name, hook] of Object.entries(HOOKS)) {
    const file = path.join(directory, name);
    const current = await exists(file) ? await readFile(file, "utf8") : null;
    let next;
    if (uninstall) {
      if (current === null || !pattern.test(current)) continue;
      next = current.replace(pattern, "");
      if (!next.replace(/^#!.*\n?/, "").trim()) next = null;
    } else {
      const text = block(tag, prefix, config.cli, hook);
      if (current === null) next = `#!/bin/sh\n${text}\n`;
      else if (pattern.test(current)) next = current.replace(pattern, (match) => `${match.startsWith("\n") ? "\n" : ""}${text}`);
      // Right after the shebang, so an "exit 0" at the end of the existing hook cannot skip the block.
      else if (current.startsWith("#!")) next = current.replace(/^(#!.*\n?)/, (shebang) => `${shebang.endsWith("\n") ? shebang : `${shebang}\n`}${text}\n`);
      else next = `${text}\n${current}`;
    }
    if (next === current) continue;
    if (next === null) {
      await rm(file, { force: true });
    } else {
      await mkdir(directory, { recursive: true });
      await writeFile(file, next, "utf8");
      await chmod(file, 0o755);
    }
    changed.push(name);
  }
  return { status: "ok", changed, directory };
}
