import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { exists, expandHome, git } from "./util.mjs";

export const packageRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const ownPackage = JSON.parse(await readFile(path.join(packageRoot, "package.json"), "utf8"));
const SOURCE_FILE = "multi-agent-kit.source.json";

const cacheRoot = () => process.env.MULTI_AGENT_KIT_CACHE || path.join(os.homedir(), ".cache", "multi-agent-kit");

function describe(spec) {
  return spec.path || spec.package || spec.git;
}

async function resolvePackage(root, name) {
  try {
    const require = createRequire(path.join(root, "package.json"));
    return path.dirname(require.resolve(`${name}/package.json`));
  } catch {
    // Before `npm install` (or when run through npx) the running CLI is the package itself.
    return name === ownPackage.name ? packageRoot : null;
  }
}

function cacheDirectory(url, ref) {
  const slug = `${url}#${ref || "HEAD"}`.replace(/^[a-z]+:\/\//i, "").replace(/[^A-Za-z0-9._-]+/g, "_");
  return path.join(cacheRoot(), "git", slug);
}

function cloneOrUpdate(url, ref, update) {
  const directory = cacheDirectory(url, ref);
  return (async () => {
    if (await exists(path.join(directory, ".git"))) {
      if (!update) return { directory };
      const fetched = git(directory, ["fetch", "--depth", "1", "origin", ref || "HEAD"]);
      if (fetched.status !== 0) return { error: fetched.stderr.trim() };
      const reset = git(directory, ["reset", "--hard", "FETCH_HEAD"]);
      return reset.status === 0 ? { directory } : { error: reset.stderr.trim() };
    }
    await mkdir(path.dirname(directory), { recursive: true });
    const args = ["clone", "--depth", "1", ...(ref ? ["--branch", ref] : []), url, directory];
    const cloned = git(path.dirname(directory), args);
    return cloned.status === 0 ? { directory } : { error: cloned.stderr.trim() };
  })();
}

async function locate(root, spec, update) {
  if (spec.path) {
    const directory = path.resolve(root, expandHome(spec.path));
    if (await exists(directory)) return { directory, mode: "path" };
    if (!spec.git && !spec.package) return { error: `path not found: ${spec.path}` };
  }
  if (spec.package) {
    const directory = await resolvePackage(root, spec.package);
    if (directory) return { directory, mode: "package" };
    if (!spec.git) return { error: `package not installed: ${spec.package} (run npm install)` };
  }
  if (spec.git) {
    const result = await cloneOrUpdate(spec.git, spec.ref, update);
    return result.error ? { error: `git ${spec.git}: ${result.error}` } : { directory: result.directory, mode: "git" };
  }
  return { error: "source needs one of: path, package, git" };
}

export async function resolveSources(root, config, { update = false, warn = console.warn } = {}) {
  const sources = [];
  for (const entry of config.sources) {
    const spec = typeof entry === "string" ? { package: entry } : entry;
    if (!spec || typeof spec !== "object") throw new Error(`Invalid source: ${JSON.stringify(entry)}`);
    const located = await locate(root, spec, update);
    if (located.error) {
      if (spec.optional) {
        warn(`multi-agent-kit: skipped optional source ${describe(spec)}: ${located.error}`);
        continue;
      }
      throw new Error(`Source ${describe(spec)}: ${located.error}`);
    }
    const metaFile = path.join(located.directory, SOURCE_FILE);
    const meta = await exists(metaFile) ? JSON.parse(await readFile(metaFile, "utf8")) : {};
    const id = spec.id || meta.id || path.basename(located.directory);
    if (!/^[a-z0-9][a-z0-9-]*$/.test(id)) throw new Error(`Source id must be kebab-case: ${id}`);
    if (sources.some((source) => source.id === id)) throw new Error(`Duplicate source id: ${id}`);
    sources.push({
      id,
      directory: located.directory,
      mode: located.mode,
      private: spec.private ?? meta.private ?? false,
    });
  }
  return sources;
}

// --- External skills (RFC-0007) ---------------------------------------------------------------------
// One cache folder per repository, whatever the ref: a bare repository that receives shallow fetches, and
// one partial checkout per commit that holds only the declared skill folders and the root licence files.

const LICENCE_FILE = /^(LICEN[SC]E|NOTICE)/i;
// Nothing a third-party repository declares may run or reach the network while its files are checked out.
const SAFE_GIT = ["-c", "core.hooksPath=/dev/null", "-c", "core.autocrlf=false", "-c", "filter.lfs.smudge=", "-c", "filter.lfs.process=", "-c", "filter.lfs.required=false"];

function externalDirectory(url) {
  const slug = url.replace(/^[a-z]+:\/\//i, "").replace(/\.git$/, "").replace(/[^A-Za-z0-9._-]+/g, "_").replace(/^_+/, "");
  return path.join(cacheRoot(), "external", slug);
}

async function readJson(file, fallback) {
  try {
    return JSON.parse(await readFile(file, "utf8"));
  } catch {
    return fallback;
  }
}

async function externalRepository(url) {
  const repository = path.join(externalDirectory(url), "repo.git");
  if (!await exists(path.join(repository, "HEAD"))) {
    await mkdir(repository, { recursive: true });
    const created = git(repository, ["init", "--quiet", "--bare"]);
    if (created.status !== 0) return { error: created.stderr.trim() };
  }
  return { repository };
}

const hasCommit = (repository, sha) => git(repository, ["cat-file", "-e", `${sha}^{commit}`]).status === 0;
const gitError = (result) => (result.error ? result.error.message : result.stderr.trim().split("\n").slice(-2).join(" ")) || "git failed";

// A repository is asked for the head of a ref at most once per run, however many skills come from it.
const heads = new Map();

// The commit a branch or tag (the default branch without a ref) points to right now. Needs the network.
export async function externalHead(url, ref) {
  const key = `${url}#${ref || "HEAD"}`;
  if (heads.has(key)) return heads.get(key);
  const result = await (async () => {
    const { repository, error } = await externalRepository(url);
    if (error) return { error };
    const fetched = git(repository, ["fetch", "--quiet", "--depth", "1", "--no-tags", url, ref || "HEAD"]);
    if (fetched.status !== 0) return { error: gitError(fetched) };
    const parsed = git(repository, ["rev-parse", "--verify", "FETCH_HEAD^{commit}"]);
    if (parsed.status !== 0) return { error: gitError(parsed) };
    const sha = parsed.stdout.trim();
    const file = path.join(externalDirectory(url), "heads.json");
    const known = await readJson(file, {});
    if (known[ref || "HEAD"] !== sha) await writeFile(file, `${JSON.stringify({ ...known, [ref || "HEAD"]: sha }, null, 2)}\n`, "utf8");
    return { sha };
  })();
  heads.set(key, result);
  return result;
}

// The head seen by the last fetch, without the network: enough to learn the name of a skill.
export async function cachedExternalHead(url, ref) {
  return (await readJson(path.join(externalDirectory(url), "heads.json"), {}))[ref || "HEAD"] || null;
}

const treePaths = (url, sha) => ({
  directory: path.join(externalDirectory(url), "trees", sha),
  record: path.join(externalDirectory(url), "trees", `${sha}.json`),
});

// True when a checkout of this commit already holds the skill folder: nothing has to be fetched.
export async function externalTreeCached(url, sha, skill) {
  const { directory, record } = treePaths(url, sha);
  return (await readJson(record, { paths: [] })).paths.includes(skill) && await exists(directory);
}

// The folder that holds the files of one commit: the skill folder at its path and the licence files of
// the repository root. Fetches the commit when the cache does not have it.
export async function externalTree(url, sha, ref, skill) {
  const { directory, record } = treePaths(url, sha);
  const done = await readJson(record, { paths: [], licences: [] });
  if (done.paths.includes(skill) && await exists(directory)) return { directory, licences: done.licences };
  const { repository, error } = await externalRepository(url);
  if (error) return { error };
  if (!hasCommit(repository, sha)) {
    let fetched = git(repository, ["fetch", "--quiet", "--depth", "1", "--no-tags", url, sha]);
    // A server that refuses a bare commit id still gives it through the history of its branch.
    if (fetched.status !== 0 || !hasCommit(repository, sha)) {
      const full = git(repository, ["fetch", "--quiet", "--no-tags", url, ref || "HEAD"]);
      if (full.status !== 0) fetched = full;
    }
    if (!hasCommit(repository, sha)) return { error: fetched.status !== 0 ? gitError(fetched) : `commit ${sha} not found in ${url}` };
  }
  const listed = git(repository, ["ls-tree", sha]);
  if (listed.status !== 0) return { error: gitError(listed) };
  const licences = listed.stdout.split("\n").map((line) => line.match(/^\d+ blob [0-9a-f]+\t(.+)$/)?.[1])
    .filter((name) => name && LICENCE_FILE.test(name)).sort();
  await mkdir(directory, { recursive: true });
  const index = path.join(externalDirectory(url), "trees", `${sha}.index.${process.pid}`);
  const checkedOut = git(repository, [...SAFE_GIT, `--work-tree=${directory}`, "checkout", "--force", sha, "--", skill, ...licences], {
    env: { ...process.env, GIT_TERMINAL_PROMPT: "0", GIT_INDEX_FILE: index, GIT_LITERAL_PATHSPECS: "1" },
  });
  await rm(index, { force: true });
  if (checkedOut.status !== 0) {
    return { error: /did not match/.test(checkedOut.stderr) ? `no folder ${skill} in ${url} at ${sha.slice(0, 7)}` : gitError(checkedOut) };
  }
  await writeFile(record, `${JSON.stringify({ paths: [...new Set([...done.paths, skill])].sort(), licences }, null, 2)}\n`, "utf8");
  return { directory, licences };
}

// Drops the checkout of a commit that an update has just replaced. The objects stay in the repository, so
// another project pinned to that commit restores its checkout without the network.
export async function dropExternalTree(url, sha) {
  const { directory, record } = treePaths(url, sha);
  await rm(record, { force: true });
  await rm(directory, { recursive: true, force: true });
}
