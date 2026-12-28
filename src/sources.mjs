import { mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { exists, expandHome, git } from "./util.mjs";

export const packageRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const ownPackage = JSON.parse(await readFile(path.join(packageRoot, "package.json"), "utf8"));
const SOURCE_FILE = "multi-agent-kit.source.json";
const CONFIG_NAME = "multi-agent-kit.json";

// The locale a config asks for: none for English, which is what the base sources hold.
export const activeLocale = (config) => (config.locale && config.locale !== "en" ? config.locale : null);

const cacheRoot = () => process.env.MULTI_AGENT_KIT_CACHE || path.join(os.homedir(), ".cache", "multi-agent-kit");

function describe(spec) {
  return spec.path || spec.package || spec.git;
}

// A package is looked up from the project first, then next to the running CLI: under plain npx the kit
// and a locale package sit in one node_modules of the npx cache (ADR-0010, section 5.8).
async function resolvePackage(root, name) {
  for (const base of [root, packageRoot]) {
    try {
      const require = createRequire(path.join(base, "package.json"));
      return path.dirname(require.resolve(`${name}/package.json`));
    } catch {
      // try the next place
    }
  }
  // Before `npm install` (or when run through npx) the running CLI is the package itself.
  return name === ownPackage.name ? packageRoot : null;
}

const readMeta = async (directory) => {
  const file = path.join(directory, SOURCE_FILE);
  return await exists(file) ? JSON.parse(await readFile(file, "utf8")) : {};
};

// The folder of a locale inside its source, by convention: preset-ru, preset-de, …
export const presetFolder = (code) => `preset-${code}`;

// Locale codes a source carries as folders without declaring them: preset-<code>/ with packs/ and a
// declaration that names the code. A new preset needs no change in the engine.
async function presetCodes(directory) {
  const codes = [];
  for (const entry of await readdir(directory, { withFileTypes: true }).catch(() => [])) {
    const match = entry.isDirectory() && entry.name.match(/^preset-([a-z]{2}(?:-[A-Z]{2})?)$/);
    if (!match || !await exists(path.join(directory, entry.name, "packs"))) continue;
    const meta = await readMeta(path.join(directory, entry.name));
    if (meta.localeOf && meta.locale === match[1]) codes.push(match[1]);
  }
  return codes;
}

// The overlay source of one locale (ADR-0010, section 2.2). The base source declares it in
// multi-agent-kit.source.json ("locales": { "ru": { "package", "path" } }, path relative to the source;
// without "path" the folder is preset-<code>); a project may point elsewhere with the same key on its
// source entry (path relative to the project).
async function locateLocale(root, spec, source, declared) {
  const tries = [];
  const own = spec.locales && typeof spec.locales === "object" ? spec.locales[declared.code] : null;
  if (own?.path) tries.push({ path: path.resolve(root, expandHome(own.path)), own: true });
  if (own?.package) tries.push({ package: own.package });
  const meta = declared.meta || {};
  const byPath = [{ path: path.resolve(source.directory, meta.path || presetFolder(declared.code)) }];
  const byPackage = meta.package ? [{ package: meta.package }] : [];
  tries.push(...(source.mode === "package" ? [...byPackage, ...byPath] : [...byPath, ...byPackage]));
  for (const attempt of tries) {
    if (attempt.path && await exists(path.join(attempt.path, "packs"))) {
      return { directory: attempt.path, mode: attempt.own || source.mode === "path" ? "path" : source.mode };
    }
    if (attempt.package) {
      const directory = await resolvePackage(root, attempt.package);
      if (directory) return { directory, mode: "package" };
    }
  }
  return null;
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
    const meta = await readMeta(located.directory);
    const id = spec.id || meta.id || path.basename(located.directory);
    if (!/^[a-z0-9][a-z0-9-]*$/.test(id)) throw new Error(`Source id must be kebab-case: ${id}`);
    if (sources.some((source) => source.id === id)) throw new Error(`Duplicate source id: ${id}`);
    if (meta.localeOf) {
      throw new Error(`Source ${describe(spec)} is the locale "${meta.locale}" of ${meta.localeOf}: do not list it in "sources", set "locale": "${meta.locale}" in ${CONFIG_NAME}`);
    }
    const source = {
      id,
      directory: located.directory,
      mode: located.mode,
      private: spec.private ?? meta.private ?? false,
      // Locale sources found on disk, by code; the active one is "locale". A source that declares no
      // locale is used as it is, silently: private and team kits have none (ADR-0010, rule 2.1.4).
      locales: {},
      locale: null,
      missingLocales: [],
    };
    const ownLocales = spec.locales && typeof spec.locales === "object" ? spec.locales : {};
    for (const code of [...new Set([...Object.keys(meta.locales || {}), ...Object.keys(ownLocales), ...await presetCodes(located.directory)])].sort()) {
      const packageName = ownLocales[code]?.package || meta.locales?.[code]?.package || null;
      const found = await locateLocale(root, spec, source, { code, meta: meta.locales?.[code] });
      if (!found) {
        source.missingLocales.push({ code, package: packageName });
        continue;
      }
      const localeMeta = await readMeta(found.directory);
      if (localeMeta.localeOf && localeMeta.localeOf !== (meta.id || id)) {
        throw new Error(`${found.directory} is a locale of ${localeMeta.localeOf}, not of ${id}`);
      }
      source.locales[code] = { id: localeMeta.id || `${id}-${code}`, code, directory: found.directory, mode: found.mode, package: packageName };
    }
    const wanted = activeLocale(config);
    if (wanted && source.locales[wanted]) source.locale = source.locales[wanted];
    const missing = wanted && source.missingLocales.find((entry) => entry.code === wanted);
    if (missing) {
      const how = missing.package
        ? `install it ("npm i -D ${missing.package}") or run the kit as "npx -y ${missing.package}@${ownPackage.version.split(".")[0]} <command>"`
        : `add its folder, or set "locales" on the source in ${CONFIG_NAME}`;
      const message = `locale "${wanted}" of source ${id} is not installed: ${how}`;
      if (!spec.optional) throw new Error(message);
      warn(`multi-agent-kit: ${message}; using the default language`);
    }
    sources.push(source);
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
