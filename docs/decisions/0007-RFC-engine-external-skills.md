---
title: external-skills
status: implemented
created: 2026-12-28
---

# RFC-0007: external skills in packs and the design pack

This document is self-contained: it holds the requirement, the verified facts, the format, the engine
changes, the contents of the pack and the acceptance criteria. The implementer does not need the
conversation it came from.

Working folder: the `multi-agent-kit` repository (public), on its current branch. Before starting,
read `AGENTS.md`, `docs/pack-format.md` and the workspace-level `CLAUDE.md` one level above the
repository (the folder that holds this repository next to the owner's private kit).

## 1. Requirement

1. A pack may consist of its **own** skills (kept in `packs/<pack>/skills/`) and **external** skills,
   each declared separately and taken from somebody else's git repository. What is declared external
   is a single skill, not a whole pack: one pack mixes both kinds in any proportion.
2. Copies of external skills are not stored in the kit's repository or in the npm package: only a
   reference.
3. When the pack is enabled in a project, the engine installs both own and external skills with one
   command, into every enabled tool, through the same `sync`.
4. A fresh version of an external skill is pulled from its first-party source by `sync --update`.
5. Create the public pack `design`: one own router skill and two external skills (three in the first
   text; Impeccable was left out by the owner, see "Implementation notes").

```bash
npx multi-agent-kit enable design     # own skill + two external ones
npx multi-agent-kit sync --update     # refresh external skills from their first-party sources
```

## 2. Facts about the three external skills considered

Two of them ship in the pack: Taste Skill and `emil-design-eng`. Impeccable was examined and left out
(its launcher downloads and runs a binary); its row is kept as the record of what was checked.

Collected from the repository pages on 2026-12-28. The implementer must re-check paths and names at
the time of work: the repositories change.

| Repository | Skill folder | `name` in frontmatter | Licence | Note |
|---|---|---|---|---|
| `https://github.com/pbakaus/impeccable` | `.agents/skills/impeccable` | `impeccable` | Apache-2.0 | the author's main installation method is their own installer, `npx impeccable install`; check that the skill folder works without it |
| `https://github.com/Leonxlnx/taste-skill` | `skills/taste-skill` | `design-taste-frontend` | MIT | the folder does not match `name`; the frontmatter has a `hooks:` block (a Stop hook that runs `gate.mjs`) |
| `https://github.com/emilkowalski/skills` | `skills/emil-design-eng` | `emil-design-eng` | MIT | the repository holds 17 skills, one is taken |

Consequences for the engine:

- a skill lives in an arbitrary folder of somebody else's repository;
- the folder name may differ from `name`; the frontmatter may carry unknown keys;
- an external skill may carry hooks and scripts, that is, executable third-party code.

## 3. Decisions taken

| Question | Decision |
|---|---|
| Who installs external skills | the engine itself, through the existing git cache; the third-party CLI `npx skills` is not called (zero dependencies, file ownership) |
| Where they are declared | in the pack's `pack.json`, key `external`, one entry per skill |
| Declaration in the project config and in the local layer | out of scope of this task |
| Version | floating: updated only on `sync --update`; between updates pinned by a SHA in the lock file |
| Generated files of external skills in the project's git | committed the same way as files of public packs; for a pack from a private source, treated as private |
| Hooks in the frontmatter of an external skill | stripped by default; turned on explicitly |
| Which of Kowalski's skills | only `emil-design-eng` |
| Where the `design` pack lives | in the public kit, `packs/design/` |

## 4. Format

### 4.1 `pack.json`

```json
{
  "description": "Дизайн интерфейсов: направление и вкус, реализация, анимации, критика",
  "external": [
    { "git": "https://github.com/Leonxlnx/taste-skill", "skill": "skills/taste-skill", "as": "design-taste-frontend", "commit": false },
    { "git": "https://github.com/emilkowalski/skills",  "skill": "skills/emil-design-eng", "as": "emil-design-eng" }
  ]
}
```

Fields of an entry:

| Field | Required | Meaning |
|---|---|---|
| `git` | yes | repository URL (https or ssh) |
| `skill` | yes | path to the folder with `SKILL.md` inside the repository; relative, without `..` |
| `ref` | no | branch or tag; defaults to the default branch |
| `as` | no | name of the skill in the project; defaults to `name` from the frontmatter of the external `SKILL.md`; kebab-case |
| `optional` | no | `true`: if the repository is unreachable and not in the cache, warn and continue |
| `hooks` | no | `true`: keep the `hooks:` block in the frontmatter; stripped by default |
| `exclude` | no | globs relative to the skill folder that are not installed (added after section 12) |
| `commit` | no | `false`: generated files stay out of git like private files (added after section 12) |

Unknown fields of an entry are an error. Describe the format in `docs/pack-format.md`.

### 4.2 A mixed pack on disk

```
packs/design/
  pack.json                    description + external (two entries)
  skills/
    design/SKILL.md            own router skill
```

After `sync` the project holds three skills side by side: `design`, `design-taste-frontend`,
`emil-design-eng`.

### 4.3 Lock file

`multi-agent-kit.lock.json` in the project root, committed. For every external skill from public
sources: `git`, `ref`, `skill`, the installed name, the commit SHA. Keys and entries are sorted so
that the file is deterministic.

Entries about external skills from **private** sources do not go into the committed lock: they are
kept in `.multi-agent-kit/` next to `private-manifest.json` (engine rule: names of private items
never appear in committed files).

## 5. Behaviour

### 5.1 `sync` and `sync --update`

| Situation | `sync` | `sync --update` |
|---|---|---|
| The lock has a SHA | takes exactly that SHA; fetches it if it is not in the cache | takes the head of `ref`, updates the lock |
| The lock has no entry | takes the head of `ref`, writes it to the lock | the same |
| Repository unreachable, the needed SHA is in the cache | works from the cache | warns, stays on the previous SHA |
| Repository unreachable, nothing in the cache | error; with `optional`, a warning and a skip | the same |

- One repository is cloned once, even when several skills are taken from it.
- A second `sync` in a row gives no changes. With a filled cache, `check` and `sync --check` do not
  touch the network and write nothing.
- The `autoSync` hooks (`sync --quiet`, `--from-hook`) do not update external skills.
- `sync --update` prints, for every external skill that changed, a line of the form
  `emil-design-eng: a1b2c3d → e4f5a6b, files changed: 5`. With `--quiet` the line stays: it is the only
  signal that new third-party text has entered the project.

Implementation hint: `src/sources.mjs` currently clones with `--depth 1` and `--branch`, and the
cache key is the URL and the ref. A pinned SHA needs `git fetch --depth 1 origin <sha>`; the skill's
files can be read from the working copy or through `git archive`. The method is up to the
implementer, as long as the requirements of the table hold.

### 5.2 How an external skill passes through the engine

An external skill is an ordinary `skills/<name>` item with its own origin, and it obeys the general
layer rules.

- **Name.** `as`, otherwise `name` from the frontmatter. The folder in the project is called by that
  name.
- **Layers.** A later layer overrides by name; the project's local layer wins. This is how a project
  can replace an external skill with its own.
- **Conflict inside a pack.** An own skill and an external one with the same name in one pack, or two
  external ones with the same name, are an error of `lint` and `sync` that names both.
- **Privacy.** Inherited from the source that holds the pack. The rule about a collision of a private
  and a public name applies unchanged.
- **`exclude` and `include`.** `exclude: ["emil-design-eng"]` turns one external skill off;
  `include: ["design/skills/emil-design-eng"]` brings it in without the whole pack.
- **Rendering is off.** Files of an external skill do not go through `{{vars.*}}` and `{{mak.*}}`
  substitution or link rewriting: double curly braces occur by accident in third-party text, and an
  unknown variable currently makes `sync` fail.
- **Ownership marker.** Markdown files get the usual marker after the frontmatter; the source label
  names the pack and the first-party source, for example
  `mak:design ← github.com/emilkowalski/skills/skills/emil-design-eng/SKILL.md`
  (without the `>` character and without the SHA: the SHA lives only in the lock, otherwise every
  file would change on each update). Other files are copied byte for byte and the executable bit is
  preserved, as for own skills today.
- **Hooks.** Unless `hooks` is `true`, the top-level `hooks:` block is cut out of the `SKILL.md`
  frontmatter as a whole (the key and all nested lines up to the next top-level key), and `sync`
  prints a warning once, on installation or update.
- **Soft validation.** A folder that does not match `name`, a description longer than 1024
  characters, unknown frontmatter keys in an external skill: a warning, not an error. A missing
  `SKILL.md` at the declared path, or a missing `name` or `description` in it: an error.
- **Licence.** If the folder of the external skill has no licence file and the repository root has
  `LICENSE` (or `LICENSE.md`, `NOTICE`), it is copied into the folder of the installed skill.

### 5.3 Commands

| Command | Requirement |
|---|---|
| `enable design` / `disable design` | installs and removes the pack's own and external skills; `disable` cleans the lock entries |
| `enable emil-design-eng` / `disable emil-design-eng` | works for a single external skill the same way as for an own one |
| `list --long`, `list --json` | an external skill is shown in its pack with a mark that it is external, with the repository and the short SHA; in JSON, as separate fields |
| `adopt <file of an external skill>` | refuses with a hint: override the skill in the local layer |
| `adopt --new`, `check --strict` | external skills are not counted as added by hand |
| `delete <external skill>` | removes the entry from `pack.json` when the source is connected by `path`; never touches the third-party repository |
| `lint` | checks the format of `external` and name conflicts; does not touch the network |
| `watch` | reacts to `pack.json` as before; does not poll the network |

Monorepo: the root and the subprojects keep their own lock files; aggregation at the root works for
external skills the same way as for own ones.

## 6. The `design` pack

1. `packs/design/pack.json` after the sample in section 4.1.
2. Own skill `packs/design/skills/design/SKILL.md`, a router. Write it after the two external
   skills have been read in full. Contents:
   - when to apply which of them and how they differ;
   - the order of work on an interface: direction and taste → implementation → animations →
     critique;
   - links to the neighbours: `../design-taste-frontend/SKILL.md`,
     `../emil-design-eng/SKILL.md`, with the caveat "if installed";
   - a section "if the neighbouring skills are absent" with the installation commands from the
     first-party sources (for the case when `design` was installed on its own, without the kit);
     check the commands against the README of each repository.
3. Rules of a public skill: the language is Russian, like the rest; `description` up to 1024
   characters, saying when to apply the skill; no personal data; **do not copy the text of
   third-party skills**: write in your own words and cite the author.
4. `lint` currently warns about broken relative links. A link to an external skill of the same pack
   must count as resolvable: the name is taken from `as`, and when `as` is absent `lint` cannot learn
   the name without the network, so for such entries in the `design` pack either state `as`
   explicitly or teach `lint` to accept a link to a name from the cache. Choose the simpler option
   and describe it.
5. Update the pack lists: `AGENTS.md` (the `packs/` row of the repository map), all four READMEs, and
   the workspace-level `CLAUDE.md` above the repository (the "what is inside" table).

## 7. Where the engine changes

| File | What |
|---|---|
| `src/collect.mjs` | `packMeta`: parsing and validation of `external`; adding external items to `collect`, `include` |
| `src/sources.mjs` | fetching a repository by SHA and by the head of `ref`, one shared cache per repository |
| `src/sync.mjs` | emitting external files without rendering, the source label, stripping `hooks`, the lock, the update report, `check` |
| `src/lint.mjs` | the format of `external`, name conflicts, links to external skills |
| `src/catalog.mjs`, `src/manage.mjs`, `src/adopt.mjs`, `src/discover.mjs` | `list`, `enable` / `disable`, `delete`, the `adopt` refusal, external skills not counted as hand-made |
| `bin/multi-agent-kit.mjs` | report output, help text |
| `docs/pack-format.md`, `AGENTS.md`, READMEs | documentation |

The engine's constraints stay: zero runtime dependencies, Node.js 20+, deterministic generation; the
file ownership check and the private/public collision rule are not relaxed.

## 8. Alternatives considered

Option A, the one proposed above, is installation by the engine itself from a per-skill `external`
entry in `pack.json`. The others:

- **(B) Shelling out to the third-party `npx skills` CLI.** Rejected: a runtime dependency and
  network access on every `sync`, files without the ownership marker, a second lock file, and
  non-deterministic generation.
- **(C) A skill that only tells the agent to install the others.** Rejected as the main mechanism:
  nothing is installed when the pack is enabled. Kept as fallback text inside the `design` skill
  (section 6, the "if the neighbouring skills are absent" section).
- **(D) Vendoring copies into the pack.** Rejected: the requirement is first-party sources and
  current versions.

Trade-offs accepted with option A: the engine gains a lock file and fetch-by-SHA logic of its own;
third-party text enters projects unrendered and is committed there; external hooks are off unless a
pack author turns them on per skill.

## 9. Tests

In `test/engine.test.mjs`, through the real CLI in temporary folders. The external repository is a
local git repository created by the test; its URL is the path to it. Tests do not touch the network.

1. A mixed pack: one own skill and two external ones from the same repository → after `sync`, three
   skills in every enabled tool, the repository cloned once.
2. A second `sync` gives no changes; `check --strict` passes.
3. A new commit in the external repository: `sync` changes nothing, `sync --update` updates the files
   and the lock and prints the report line.
4. A clean cache and a filled lock: `sync` installs the pinned SHA, not the head of the branch.
5. The folder does not match `name`; `as` renames.
6. `{{vars.unknown}}` and `{{mak.x}}` in third-party text stay as they are, `sync` does not fail.
7. The `hooks:` block is stripped by default and kept with `"hooks": true`.
8. An executable file of an external skill keeps its bit and its contents.
9. An unreachable repository: an error; with `optional`, a warning and the other skills in place.
10. An own and an external skill with the same name in a pack: an error of `lint` and `sync`.
11. The local layer overrides an external skill.
12. `exclude`, `include`, `enable` / `disable` of a single external skill and of the whole pack;
    `disable` removes the files and the lock entries.
13. `adopt` on a file of an external skill refuses; `adopt --new` does not offer it.
14. A pack with `external` in a private source: the files are excluded from git, and the committed
    lock and manifests hold no names.
15. `LICENSE` from the repository root is copied into the skill's folder.

## 10. Acceptance

- All existing and new tests pass: `npm test`.
- The public-kit check from the workspace-level `CLAUDE.md` passes:
  `npm run lint && node bin/multi-agent-kit.mjs lint packs --deny <private kit>/lint-deny.txt && npm test`,
  where `<private kit>` is the owner's private kit that lies next to this repository.
- A manual check on the real repositories in a temporary project: `enable design` and `sync` give
  three skills in `.claude/skills/`, `.cursor/skills/` or `.agents/skills/`; `design-taste-frontend`
  has no `hooks:` block; a repeated `sync` gives no changes; `disable design` removes everything.
- `packs/` and the contents of the npm package (`npm pack --dry-run`) hold no files from third-party
  repositories.
- The implementer's report states what was checked by hand and what could not be checked.

## 11. Order of work and boundaries

- RFC-0006 (single skill install, the `add` command and `skills.sh.json`) is implemented first: both
  RFCs touch the same engine files.
- Commits go to the current branch of `multi-agent-kit`; before pushing, show the branch and the list
  of commits.
- Do not publish to npm and do not change the package version without a separate request.
- Out of scope: support for `npx skills` and `skills.sh.json`, declaring external skills in the
  project config and in the local layer, external agents, rules, commands and MCP, path patterns
  (`skills/*`), automatic updates on a schedule.
- If a decision of section 3 proves infeasible along the way or breaks existing behaviour, stop and
  describe the fork instead of choosing silently.

## 12. Field experiment (2026-12-28)

Before implementation the three skills were fetched (`git clone --depth 1`) and pushed through the
current engine by hand: copied into a local layer and synced. Commits at the time: impeccable
`6e77654`, taste-skill `033b4aa`, emilkowalski/skills `3ee2f06`. Findings that change or sharpen the
requirements above:

| Skill | Files | Size | Executable code | Result |
|-------|-------|------|-----------------|--------|
| `emil-design-eng` | 3 markdown | 36 KB | none | works as is |
| `impeccable` | 68 | 2.3 MB | shell launcher `scripts/impeccable`, JS helpers | installs; see 2 |
| `design-taste-frontend` | 3,531 | 120 MB | 197 files in `scripts/`, Stop hook | installs; see 1 |

1. **Size.** `skills/taste-skill` is 120 MB, of which `assets/` is 111 MB (`assets/photos` alone
   65 MB). Every enabled tool gets its own copy, and generated files of public packs are committed:
   two targets mean 240 MB in the project's git. The RFC needs a size guard and a filter:
   - `sync` warns when an external skill exceeds a threshold (proposal: 5 MB or 500 files) and
     prints the size per target;
   - an entry may carry `"exclude": ["assets/photos/**"]` (globs relative to the skill folder);
   - an entry may carry `"commit": false` to treat the generated files like private ones (kept out
     of git through `.git/info/exclude`, restored by `sync` on each machine).
   Decide which of the three ship in the first version; without at least the warning the `design`
   pack is not safe to enable by default settings.
2. **A skill may depend on a binary it downloads.** The Impeccable skill tells the agent to run
   `scripts/impeccable context` once per session. The launcher looks for a platform binary next to
   itself, in `~/.impeccable/bin` and in a version-pinned cache, and otherwise downloads one with
   `curl`, verified against `engine-checksums.txt`. The skill folder therefore does not work offline
   on first use and executes code that is not in the repository. Stripping `hooks:` does not cover
   this. `sync` should list executable files and launchers of an external skill when it is first
   installed or updated, and the `design` skill must tell the user about the download.
3. **Open question 4 of the draft is answered:** the Impeccable skill folder installs without the
   author's installer, but is functional only after its launcher obtains the binary.
4. **Rendering and markers.** No file of the three contains `{{mak.*}}` or `{{vars.*}}`, though
   several contain other `{{…}}` text; the current engine synced them unchanged. The ownership
   marker after the frontmatter did not break any of the three `SKILL.md` files. A second `sync`
   produced no changes and `check --strict` passed.
5. **`lint` crashes on third-party markdown.** `multi-agent-kit lint` on a layer holding these
   skills stops with `URI malformed` (a link target with a stray `%`). Fix regardless of this RFC:
   an undecodable link is a warning for that file, never a crash of the whole run.
6. **Licence files.** None of the three skill folders contains a licence; all three repositories
   have `LICENSE` at the root, and Impeccable also has `NOTICE.md`. The copy rule in section 5.2
   must match `NOTICE*`, not only `NOTICE`.
7. **Hooks.** The Taste Skill frontmatter has one top-level `hooks:` block with a multi-line
   single-quoted command; the stripping rule in section 5.2 covers it.

## 13. Implementation notes (2026-12-28)

What was built differs from the text above in these points.

**Owner decisions after the field experiment**

- **Impeccable is not part of the `design` pack.** Its skill depends on a launcher that downloads and
  runs a binary; the owner keeps a modified copy in one private project. The pack has two external
  entries, and the router skill names Impeccable in one sentence only. Sections 1, 4 and 6 were
  adjusted; sections 2 and 12 keep the findings as history.
- **All three guards of section 12 item 1 ship**: the size warning (over 5 MB or 500 files, with the
  size per tool folder), `"exclude"` and `"commit": false`. Taste Skill is declared with
  `"commit": false`. The thresholds are constants of the engine (`SIZE_LIMIT` in `src/external.mjs`).
- **Licence copy** matches `LICENSE*`, `LICENCE*` and `NOTICE*` of the repository root; each kind is
  copied only when the skill folder has no file of that kind.
- **Executables** (item 2): on install and update `sync`, `add` and `enable` list files with the
  executable bit or a `#!` line (the first eight, then a count) and count other script files.
- **`lint` and `%`** (item 5): an undecodable link target is a warning for that file.

**Choices of the implementer**

- **Names and `lint` (section 6, item 4).** The simpler option was taken: both entries of `design`
  state `as`. `lint` knows the name of an external skill only from `as`, so links to it and name
  clashes are checked only for such entries; `sync` checks every entry. `list` and `enable <name>`
  learn a name without `as` from the lock or the cache, and show the folder name until the first fetch.
- **Cache.** `<cache>/external/<repository>/repo.git` is one bare repository per URL that receives
  shallow fetches (`git fetch --depth 1 <url> <ref or commit>`; when a server refuses a bare commit id,
  the history of the ref is fetched instead). `trees/<commit>/` holds a partial checkout: the declared
  skill folders and the root licence files. Git filters and hooks are switched off for the checkout, and
  a skill path that passes through a symbolic link is refused. After an update the checkout of the
  commit that is no longer used is deleted; its objects stay.
- **Lock.** `multi-agent-kit.lock.json`: `{ "version": 1, "external": [{ name, git, ref, skill, sha }] }`,
  sorted by name, `ref` is `null` for the default branch. It holds the skills that are installed or
  overridden by a later layer; an excluded skill and a disabled pack leave no entry, and the file is
  removed when it would be empty. Skills of private sources and `"commit": false` skills are pinned in
  `.multi-agent-kit/lock.json`. With `"commitPrivate": true` skills of private sources move to the
  committed lock; `"commit": false` skills never do.
- **"Once" warnings** are tied to the lock: a skill is new when the lock did not pin it and updated
  when the commit differs. The update line also appears after a plain `sync` when a teammate's lock
  moved the commit. `sync --quiet --update` now honours `--update` (hooks never pass it).
- **`check` and `"commit": false`.** In a checkout without the state folder `check` does not fetch such
  a skill: it prints that the skill is not installed and passes. Committed external skills are checked
  against the lock, which needs a filled cache or the network (CI included).
- **`delete`** of an external skill from a `path` source rewrites `pack.json` without that entry (the
  file is reformatted); from a read-only source it adds the skill to `exclude`, as for own skills.
- **`SKILL.md` of an external skill** is read with Windows line ends and a byte order mark normalised,
  so the marker and the hook filter work; other files are not touched.
- **Unknown frontmatter keys** are those outside the Agent Skills set (`name`, `description`,
  `license`, `compatibility`, `metadata`, `allowed-tools`); `hooks` is reported separately.
- **Section 6, item 5:** the workspace-level `CLAUDE.md` above the repository was not edited by the
  implementer.

**Checked by hand on the real repositories** (taste-skill `033b4aa`, emilkowalski/skills `3ee2f06`):
`add design` in a temporary project gave `design`, `design-taste-frontend` (3,532 files, 111.8 MB per
tool folder, no `hooks:` block, out of git) and `emil-design-eng` (4 files with the copied `LICENSE`)
in `.claude/skills/` and `.agents/skills/`; a second `sync` changed nothing in under a second;
`check --strict` passed; `disable design` removed every file and the lock. Not covered by an automated
test: a monorepo with external skills, ssh URLs, a server that refuses fetch by commit id.
