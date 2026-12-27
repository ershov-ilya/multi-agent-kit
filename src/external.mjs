import { lstat, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { cachedExternalHead, externalHead, externalTree, externalTreeCached } from "./sources.mjs";
import { exists, filesRecursively, parseFrontmatter, toPosix } from "./util.mjs";

// External skills (RFC-0007): a pack declares single skills that live in somebody else's git repository.
// The kit keeps a reference only; "sync" fetches the files through the git cache and pins the commit in
// a lock file.

export const LOCK_FILE = "multi-agent-kit.lock.json";
// Skills of private sources and skills with "commit": false are pinned here, next to the private manifest.
export const PRIVATE_LOCK_FILE = ".multi-agent-kit/lock.json";
// An external skill larger than this gets a warning: every enabled tool receives its own copy.
export const SIZE_LIMIT = { bytes: 5 * 1024 * 1024, files: 500 };

const ENTRY_KEYS = new Set(["git", "skill", "ref", "as", "optional", "hooks", "exclude", "commit"]);
const NAME = /^[a-z0-9][a-z0-9-]*$/;
// Frontmatter keys of the Agent Skills format; anything else in a third-party skill is only reported.
const KNOWN_FRONTMATTER = new Set(["name", "description", "license", "compatibility", "metadata", "allowed-tools"]);
const LICENCE = /^LICEN[SC]E/i;
const NOTICE = /^NOTICE/i;
const SCRIPT = /\.(sh|bash|zsh|fish|ps1|bat|cmd|js|mjs|cjs|ts|py|rb|pl|php)$/i;

// Checks the "external" key of pack.json; returns the entries or throws with the reason.
export function validateExternal(external, file) {
  if (external === undefined) return [];
  const fail = (index, message) => {
    throw new Error(`${file}: external[${index}] ${message}`);
  };
  if (!Array.isArray(external)) throw new Error(`${file}: "external" must be an array of { "git", "skill" } entries`);
  const seen = new Set();
  external.forEach((entry, index) => {
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) fail(index, 'must be an object with "git" and "skill"');
    const unknown = Object.keys(entry).filter((key) => !ENTRY_KEYS.has(key));
    if (unknown.length) fail(index, `has unknown keys ${unknown.join(", ")}; allowed: ${[...ENTRY_KEYS].join(", ")}`);
    if (typeof entry.git !== "string" || !entry.git.trim() || entry.git.startsWith("-")) fail(index, 'needs "git": a repository URL');
    const parts = typeof entry.skill === "string" ? entry.skill.split("/") : [];
    if (!parts.length || entry.skill.includes("\\") || path.posix.isAbsolute(entry.skill) || parts.some((part) => !part || part === "." || part === "..")) {
      fail(index, 'needs "skill": the folder with SKILL.md inside the repository, a relative path without ".."');
    }
    if (entry.ref !== undefined && (typeof entry.ref !== "string" || !entry.ref || entry.ref.startsWith("-"))) fail(index, '"ref" must be a branch or tag name');
    if (entry.as !== undefined && (typeof entry.as !== "string" || !NAME.test(entry.as))) fail(index, '"as" must be a kebab-case skill name');
    for (const key of ["optional", "hooks", "commit"]) {
      if (entry[key] !== undefined && typeof entry[key] !== "boolean") fail(index, `"${key}" must be true or false`);
    }
    if (entry.exclude !== undefined && (!Array.isArray(entry.exclude) || entry.exclude.some((glob) => typeof glob !== "string" || !glob))) {
      fail(index, '"exclude" must be an array of globs relative to the skill folder');
    }
    const key = externalKey(entry);
    if (seen.has(key)) fail(index, `repeats ${entry.git} ${entry.skill}`);
    seen.add(key);
  });
  return external;
}

export const externalKey = (entry) => `${entry.git}#${entry.ref || ""}#${entry.skill}`;

// "github.com/owner/repo" for the ownership label and reports: no scheme, no credentials, no ".git".
export function repositoryLabel(url) {
  const label = url.replace(/^[a-z][a-z0-9+.-]*:\/\//i, "").replace(/^[^@/]+@/, "").replace(/^([^/:]+):(?!\d+\/)/, "$1/")
    .replace(/\.git$/, "").replace(/^\/+|\/+$/g, "");
  // The label lands inside an HTML comment.
  return label.replace(/>/g, "").replace(/-{2,}/g, "-");
}

export const shortSha = (sha) => (sha ? sha.slice(0, 7) : "");

export const describeEntry = (entry) => `${repositoryLabel(entry.git)}/${entry.skill}`;

// A glob of an entry's "exclude": "*" stays inside one folder, "**" crosses folders; a pattern that names
// a folder covers everything below it.
function globMatcher(globs) {
  const patterns = globs.map((glob) => {
    const source = glob.replace(/^\.?\//, "").replace(/\/+$/, "").split(/(\*\*\/?|\*|\?)/).map((part) => {
      if (part === "**/") return "(?:.*/)?";
      if (part === "**") return ".*";
      if (part === "*") return "[^/]*";
      if (part === "?") return "[^/]";
      return part.replace(/[.+^${}()|[\]\\]/g, "\\$&");
    }).join("");
    return new RegExp(`^${source}(?:/.*)?$`);
  });
  return (relative) => patterns.some((pattern) => pattern.test(relative));
}

// Third-party files may use Windows line ends or a byte order mark; the marker and the hook filter need
// plain lines.
export const normalizeSkill = (text) => text.replace(/^\uFEFF/, "").replace(/\r\n/g, "\n");

// Cuts the top-level "hooks:" block out of the frontmatter: the key and every line up to the next
// top-level key. Returns the text and whether something was removed.
export function stripHooks(markdown) {
  if (!markdown.startsWith("---\n")) return { text: markdown, stripped: false };
  const end = markdown.indexOf("\n---\n", 4);
  if (end === -1) return { text: markdown, stripped: false };
  const kept = [];
  let inside = false;
  let stripped = false;
  for (const line of markdown.slice(4, end).split("\n")) {
    if (/^hooks\s*:/.test(line)) {
      inside = true;
      stripped = true;
      continue;
    }
    if (inside && (line.trim() === "" || /^\s/.test(line))) continue;
    inside = false;
    kept.push(line);
  }
  return stripped ? { text: `---\n${kept.join("\n")}${markdown.slice(end)}`, stripped } : { text: markdown, stripped };
}

async function readLock(root, file) {
  const absolute = path.join(root, file);
  if (!await exists(absolute)) return [];
  try {
    const data = JSON.parse(await readFile(absolute, "utf8"));
    return Array.isArray(data.external) ? data.external.filter((record) => record && record.git && record.skill && record.sha) : [];
  } catch (error) {
    throw new Error(`${file}: invalid JSON (${error.message}); fix it or delete it and run "multi-agent-kit sync"`);
  }
}

// Both lock files of a project as one map from the entry key to its record.
export async function readLocks(root) {
  const records = new Map();
  for (const file of [LOCK_FILE, PRIVATE_LOCK_FILE]) {
    for (const record of await readLock(root, file)) records.set(externalKey(record), record);
  }
  return records;
}

export function lockText(records) {
  const external = records
    .map(({ name, git, ref, skill, sha }) => ({ name, git, ref: ref || null, skill, sha }))
    .sort((left, right) => `${left.name} ${left.git} ${left.skill}`.localeCompare(`${right.name} ${right.git} ${right.skill}`));
  return external.length ? `${JSON.stringify({ version: 1, external }, null, 2)}\n` : null;
}

// Writes or removes one lock file; returns true when the disk changed.
export async function writeLock(root, file, text) {
  const absolute = path.join(root, file);
  const current = await exists(absolute) ? await readFile(absolute, "utf8") : null;
  if (current === text) return false;
  if (text === null) await rm(absolute, { force: true });
  else await writeFile(absolute, text, "utf8");
  return true;
}

async function skillName(directory) {
  try {
    return parseFrontmatter(normalizeSkill(await readFile(path.join(directory, "SKILL.md"), "utf8"))).attributes.name || null;
  } catch {
    return null;
  }
}

// What a skill is called in the project, when it can be told without the network: "as", then the lock,
// then the copy the cache holds.
async function knownName(entry, locked) {
  if (entry.as) return entry.as;
  if (locked?.name) return locked.name;
  const sha = await cachedExternalHead(entry.git, entry.ref);
  if (!sha || !await externalTreeCached(entry.git, sha, entry.skill)) return null;
  const tree = await externalTree(entry.git, sha, entry.ref, entry.skill);
  return tree.error ? null : skillName(path.join(tree.directory, entry.skill));
}

// The folder must be a real folder all the way down: a link could lead out of the checkout.
async function realDirectory(root, relative) {
  let current = root;
  for (const part of relative.split("/")) {
    current = path.join(current, part);
    const info = await lstat(current).catch(() => null);
    if (!info || !info.isDirectory()) return null;
  }
  return current;
}

// A session of resolving external skills for one project: reads the locks once and collects what the new
// locks must hold.
export async function externalSession(root, { update = false, check = false, warn = console.warn } = {}) {
  return { locks: await readLocks(root), update, check, warn, records: new Map(), notes: [] };
}

// Turns the entries of one pack into skill items. `wanted(name)` is asked before anything is fetched for a
// skill whose name is already known. Entries that cannot be installed are skipped (optional) or throw.
export async function externalItems(pack, origin, session, wanted = () => true) {
  const items = [];
  for (const entry of pack.meta.external || []) {
    const key = externalKey(entry);
    const locked = session.locks.get(key);
    const known = await knownName(entry, locked);
    if (known && !wanted(known)) continue;
    const local = pack.source.private || entry.commit === false;
    // A skill kept out of git is absent in a fresh checkout (CI): "check" does not ask the network for it.
    if (session.check && entry.commit === false && !locked) {
      session.notes.push(`${known || describeEntry(entry)} (${origin.label}) is not installed here: its files are not committed; run "multi-agent-kit sync"`);
      continue;
    }
    const fail = (message) => {
      const text = `external skill ${describeEntry(entry)} of ${origin.label}: ${message}`;
      if (!entry.optional) throw new Error(`${text[0].toUpperCase()}${text.slice(1)}`);
      session.warn(`multi-agent-kit: skipped optional ${text}`);
      // The pin survives a run without the network.
      if (locked) session.records.set(key, { ...locked, private: local, uncommitted: entry.commit === false });
    };

    let sha = locked?.sha;
    if (!locked || session.update) {
      const head = await externalHead(entry.git, entry.ref);
      if (head.sha) sha = head.sha;
      else if (locked && await externalTreeCached(entry.git, locked.sha, entry.skill)) {
        session.warn(`multi-agent-kit: could not update external skill ${locked.name} (${head.error}); it stays on ${shortSha(locked.sha)}`);
      } else {
        fail(`${entry.git} is unreachable and the cache has no copy (${head.error})`);
        continue;
      }
    }
    const tree = await externalTree(entry.git, sha, entry.ref, entry.skill);
    if (tree.error) {
      fail(tree.error);
      continue;
    }
    const directory = await realDirectory(tree.directory, entry.skill);
    const where = `${describeEntry(entry)} at ${shortSha(sha)} (${origin.label})`;
    if (!directory || !(await lstat(path.join(directory, "SKILL.md")).catch(() => null))?.isFile()) {
      throw new Error(`External skill ${where}: no SKILL.md in ${entry.skill}`);
    }
    const { attributes } = parseFrontmatter(normalizeSkill(await readFile(path.join(directory, "SKILL.md"), "utf8")));
    if (!attributes.name || !attributes.description) throw new Error(`External skill ${where}: SKILL.md needs name and description in its frontmatter`);
    const name = entry.as || attributes.name;
    if (!/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(name)) throw new Error(`External skill ${where}: the name "${name}" cannot be a folder name; set "as" in pack.json`);
    if (!wanted(name)) continue;

    const skip = globMatcher(entry.exclude || []);
    const repository = repositoryLabel(entry.git);
    const files = [];
    for (const absolute of await filesRecursively(directory)) {
      const inner = toPosix(path.relative(directory, absolute));
      if (inner !== "SKILL.md" && skip(inner)) continue;
      files.push({ absolute, relative: `${name}/${inner}`, inner, upstream: `${repository}/${entry.skill}/${inner}` });
    }
    // The licence travels with the text: without a copy in the skill folder, the one of the repository root.
    const top = files.filter((file) => !file.inner.includes("/")).map((file) => file.inner);
    for (const licence of tree.licences) {
      const kind = LICENCE.test(licence) ? LICENCE : NOTICE;
      if (top.some((file) => kind.test(file))) continue;
      files.push({ absolute: path.join(tree.directory, licence), relative: `${name}/${licence}`, inner: licence, upstream: `${repository}/${licence}` });
    }
    files.sort((left, right) => left.relative.localeCompare(right.relative));

    const warnings = [];
    if (path.posix.basename(entry.skill) !== attributes.name) warnings.push(`the folder is "${path.posix.basename(entry.skill)}", the frontmatter name is "${attributes.name}"`);
    if (attributes.description.length > 1024) warnings.push(`the description is ${attributes.description.length} characters long (the format allows 1024)`);
    const unknown = Object.keys(attributes).filter((attribute) => !KNOWN_FRONTMATTER.has(attribute) && attribute !== "hooks");
    if (unknown.length) warnings.push(`frontmatter keys outside the Agent Skills format: ${unknown.join(", ")}`);

    session.records.set(key, { name, git: entry.git, ref: entry.ref || null, skill: entry.skill, sha, private: local, uncommitted: entry.commit === false });
    items.push({
      id: `skills/${name}`,
      kind: "skills",
      name,
      files,
      origin,
      external: {
        key,
        entry,
        git: entry.git,
        ref: entry.ref || null,
        skill: entry.skill,
        sha,
        previous: locked?.sha || null,
        repository,
        hooks: entry.hooks === true,
        commit: entry.commit !== false,
        warnings,
      },
    });
  }
  return items;
}

// What a pack offers, for the catalog, without the network: names come from "as", the lock or the cache.
export async function externalOffers(pack, locks) {
  const offers = [];
  for (const entry of pack.meta.external || []) {
    const locked = locks.get(externalKey(entry));
    const name = await knownName(entry, locked);
    offers.push({ entry, name: name || path.posix.basename(entry.skill), named: Boolean(name), sha: locked?.sha || null });
  }
  return offers;
}

// Two skills of one pack may not share a name: an own one and an external one, or two external ones.
export function nameConflicts(packLabel, ownNames, externals) {
  const seen = new Map(ownNames.map((name) => [name, `its own skills/${name}`]));
  const problems = [];
  for (const { name, entry } of externals) {
    const what = `external ${describeEntry(entry)}`;
    if (seen.has(name)) problems.push(`${packLabel} has two skills called "${name}": ${seen.get(name)} and ${what}; rename one of them with "as"`);
    else seen.set(name, what);
  }
  return problems;
}

// Files a person should know about before an agent is told to run them.
export function executableReport(files) {
  const executables = files.filter((file) => file.executable || file.shebang).map((file) => file.inner);
  const scripts = files.filter((file) => SCRIPT.test(file.inner) && !executables.includes(file.inner)).length;
  return { executables, scripts };
}

export const megabytes = (bytes) => (bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`);
