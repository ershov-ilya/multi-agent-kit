---
title: locales
status: accepted
implementation: in_progress
supersedes: []
created: 2026-12-28
---

# ADR-0010: English by default, Russian as a locale preset

This document is self-contained: it holds the context, the decision that constrains future work, its
consequences, the alternatives that were rejected and the plan an implementer follows. No other
session or project file is needed to start the work.

## 1. Context

### 1.1 Why a decision is needed

RFC-0006 made single skills installable with one command and RFC-0008 proposes Claude Code plugins.
Both channels reach people who read English. Today every bundled skill but two is in Russian, the
engine writes Russian text into projects, and the README has to open with a warning about it. The
owner decided on 2026-12-28 how the two languages live together. There are no STRATEGY documents in
`docs/decisions/` to check this decision against.

### 1.2 What a developer must remember in six months, and why

- **`packs/` is English and is the canon.** Russian text never goes there. Reason: one language in
  the default edition is what makes the single-skill and plugin channels usable.
- **Russian is an overlay, not a copy of the kit.** It is a sibling npm package in this repository
  with the same pack and item names. It replaces items by name and can add items; it cannot be
  enabled as an ordinary source. Reason: an ordinary second source with the same pack names makes
  every unqualified pack name ambiguous (section 1.3).
- **Every public item exists in both languages.** The Russian text is the original and the source
  of translation; the English text in `packs/` is a translation of it and the default. Reason: the
  author writes in Russian, the default audience reads English.
- **A missing translation is not an error.** In either direction: an English item without a Russian
  one is used as is, and a Russian item without an English one (a pack not translated yet, or the
  MCPgram pack) exists only with `locale ru`. Reason: translation is done in parts and must never
  block a release.
- **Text the engine itself writes goes through a message table.** No literal user-facing prose in
  `src/` outside that table. Reason: otherwise an English project gets Russian headings again.
- **The switch belongs to the agent.** A rule in `AGENTS.md` and in the workflow context tells the
  agent when to run `locale ru`. Reason: the owner wants no manual step for a Russian-speaking user.
- **Only the public kit is translated.** Private and team kits are separate sources in their own
  language; `locale` does not touch them.
- **MCPgram is connected only in the Russian edition.** The English kit has no `mcpgram` pack and
  does not mention the service, because the global service does not exist yet.

### 1.3 Facts from the code (2026-12-28)

**Layers and names.** `collect()` in `src/collect.mjs` indexes `packs/<name>/` of every source,
selects the packs named in the config and puts their items into one map keyed by `kind/name`; a later
layer replaces an earlier one by item, whole (a skill is a folder, all its files go together).
`findPack()` fails when an unqualified pack name exists in two sources (`Pack "core" exists in
several sources; write mak:core or …`). `put()` refuses an item that is private in one layer and
public in another. `pack.json` of each selected pack contributes `vars` defaults in source order.
The base source declares itself as `{ "id": "mak", "private": false }`.

**Package sources.** `resolvePackage()` in `src/sources.mjs` resolves `<name>/package.json` from the
project root and falls back to the running CLI only for the kit's own package name. A second npm
package is found only when the project installed it; in a folder without `package.json`
(`npx -y multi-agent-kit@1 …`) it is never found.

**Two packages from one tree already exist.** `create-multi-agent-project/` has its own
`package.json` (with `repository.directory`), `README.md`, `LICENSE` and `files`; `scripts/bump.mjs`
bumps both versions together. The main package lists its content in `files`, so a new sibling folder
is not shipped inside it.

**Russian text hard-coded in the engine.**

| File | Lines | What |
|------|-------|------|
| `src/sync.mjs` | 17 | the rules-and-roles index written into `AGENTS.md`, `.agents/private-index.md`, the phrases behind `{{mak.layers}}`, the fallbacks `<локальный слой>` and `<каталог decisions>`, the `description` of the generated `agent-kit-workflow` rule |
| `src/decisions.mjs` | 30 | section headings of the BRD, TASK, RFC, ADR, OPS and TESTS templates, headings and column names of `ACTIVE.md` |
| `src/ask-human.mjs` | 11 | the ASK-HUMAN item template, the `[проверить]` label and the "nothing open" message of `decisions pending` |

`bin/multi-agent-kit.mjs` has none. The parser behind `decisions pending` is already
language-neutral: it reads `## H-NN [status] title` and compares `status` with the English words
`open`, `deferred`, `answered`, `done`, `declined`, `cancelled`, so journals written under either
locale are read without change. `ACTIVE.md` is regenerated whole and recognised by the comment
`<!-- Generated by multi-agent-kit decisions -->`, not by its heading.

**Content.**

| Part | Size | Language today |
|------|------|----------------|
| `packs/core` | ~2k words | Russian |
| `packs/development` | ~17k | Russian |
| `packs/thinking` | ~0.5k | description in English, body mixed |
| `packs/growth` | ~148k | Russian; `micro-markup` has an English description |
| `packs/product` | ~106k | Russian |
| `packs/safety` | ~49k | Russian |
| `template/`, `kit-template/` | ~3.4k | Russian (`kit-template/README.md` is English) |

The text of the `agent-kit-workflow` block in a project's `AGENTS.md` is not in the engine: it is the
context item `packs/core/context/agent-kit-workflow.md`, optionally followed by
`packs/development/context/decisions.md`, so it is localized like any other item.

`skills.sh.json` (RFC-0006) lists `./packs/<pack>/skills` of the base source and `lint` checks it
only where the file exists. A live run of the third-party `skills` CLI showed that with the manifest
it lists exactly the declared folders, and without it its recursive search also finds skills outside
`packs/`.

## 2. Decision

The rules below are normative: later work may not contradict them without a new ADR.

### 2.1 Language rules

1. **English is the default and the canon.** Items in `packs/`, the project template, the kit
   template, the text the engine writes into projects, CLI messages and the main `README.md` are in
   English.
2. **The Russian edition is the locale `ru`.** It lives in this repository as the npm package
   `preset-ru/` with its own Russian `README.md`. It is released with the kit, at the same
   version, by the same `bump`.
3. **Two repositories are not created.** One engine, one test suite, one release.
4. **Only the public kit has a locale.** Private and team kits are connected as separate sources
   exactly as today, stay in their own language and are not translated. `locale` has no effect on a
   source that declares no locale: there is no overlay and **no warning**.
5. **CLI messages on stdout and stderr stay English in every locale.**
6. **Every public skill, agent, command, rule and context file exists in both languages.** The
   Russian originals move to the locale package with their content unchanged. The English versions
   in `packs/` are made by translating those originals under the rules of section 5.4. Russian is
   the source of translation; English is the default.
7. **Until a pack is translated it has no English version** and exists only in the locale package
   (section 2.3, rule 4). Nothing is published in English half-translated.
8. **The MCPgram bridge exists only in the locale `ru`.** The `mcpgram` pack (RFC-0009, section 0)
   is shipped by the locale package only and points to `mcpgram.ru`. The English kit has no such
   pack, and the English `README.md` and `AGENTS.md` do not mention MCPgram. This changes when a
   global service exists, by a new decision.

### 2.2 A locale is an overlay source

A locale source has the usual layout (`packs/<pack>/…`) and the same pack and item names as its base
source. Its `multi-agent-kit.source.json`:

```json
{ "id": "mak-ru", "localeOf": "mak", "locale": "ru" }
```

The base source says where its locales live:

```json
{
  "id": "mak",
  "private": false,
  "locales": { "ru": { "package": "multi-agent-kit-ru", "path": "preset-ru" } }
}
```

`package` is used when the base source was resolved as a package; `path` (relative to the base source
directory) when it was resolved by `path` or `git`, or when the package is not installed and the
folder exists next to the running CLI.

A locale source may carry packs and items that have no English original (**locale-only**). The same
mechanism serves two cases: knowledge packs that are not translated yet, and packs that exist in one
language by decision (`mcpgram`).

### 2.3 The `locale` key and how it is applied

A project config has one new key, `"locale": "<code>"`. Absent means English.

1. For every resolved source the engine looks up the locale source of section 2.2. A source that
   declares no such locale is used as is, silently (rule 2.1.4). A **declared** locale whose package
   or folder is missing is an error that names the install command, unless the base source is
   `optional`.
2. Locale sources are never added to the list `findPack()` searches. Pack names stay unambiguous and
   no existing config changes meaning.
3. For every selected pack, `collect()` puts the base items, then the items of the same pack of the
   locale source. Replacement is by item, whole — the existing layer rule. A translated skill
   replaces the English folder with all its files; **an untranslated item stays English**. Single
   `include` entries behave the same.
4. **Locale-only items and packs are allowed, and are visible and selectable only with their
   locale.** An item that exists only in the locale pack is added when the locale is active. A pack
   that exists only in the locale source can be selected by name while the locale is active.
   Without the locale:
   - `sync` does not generate them. A config that already names a locale-only pack or item fails
     with `pack "growth" exists only in locale "ru": run "multi-agent-kit locale ru"` — an error,
     not a silent skip, so a project never loses a pack without a message.
   - `enable` / `add` of such a name fail with the same message and write nothing.
   - **`list` does not show them in the catalog.** When the locale source is present on disk, `list`
     ends with one line: `3 more packs with locale "ru" (multi-agent-kit locale ru)`; `list --json`
     has the names under `localeOnly`. Reason for hiding rather than listing them as disabled rows:
     the catalog of the English edition must contain only what an English reader can enable and
     read, and the MCPgram pack must not appear in it at all; the count line is enough for an agent
     that is deciding whether to switch. When the locale package is not installed the engine knows
     nothing about its content, prints no line, and the error for an unknown pack name adds: `if it
     belongs to a locale, install it and run "multi-agent-kit locale <code>"`.
   Consequences that are accepted: the set of packs depends on `locale`, so switching `ru → en` in a
   project that uses a locale-only pack is refused until the pack is disabled; `include` and
   `exclude` selectors for locale-only items are written with the base source id (`mak:growth/…`),
   never with `mak-ru`, so a config does not change when the pack gets its English version; `vars`
   defaults of a locale-only pack come from its own `pack.json`.
5. `pack.json` of the locale pack may override `description` and `vars` defaults; its `vars` are
   merged after the base pack's. It may not redeclare `external` entries (RFC-0007).
6. Order of layers: base pack → its locale overlay → next pack … → single includes → subprojects →
   the project's local layer. The local layer still wins.
7. Privacy is inherited from the base source; a mismatch is the existing collision error. Ownership,
   manifests, stale-file removal and determinism do not change.
8. The `Source:` label of a generated file names the locale layer (`mak-ru:growth/skills/seogeo/…`),
   so `adopt` writes a hand edit back to the locale source when it is connected by `path`.
9. `list --long` and `list --json` show the language each item comes from and mark items that fell
   back to English while a locale is active.
10. A monorepo root passes nothing down: every subproject has its own `locale` key.

### 2.4 Engine strings

All prose the engine writes into project files comes from one message table, `src/messages.mjs`,
keyed by locale (`en`, `ru`); English is the default and the fallback for a missing key. The table
belongs to the engine, not to the locale package: the engine must not depend on an optional package
for its own output. It covers the `AGENTS.md` rules index and private index, `{{mak.layers}}` and
the two fallback values, the generated rule description, the Decisions and ASK-HUMAN templates,
`ACTIVE.md` headings, and the label and empty message of `decisions pending`.

### 2.5 Commands

```
multi-agent-kit locale <code|en|none>
multi-agent-kit add <pack|item>... --locale <code>
multi-agent-kit init --locale <code>
multi-agent-kit create <dir> --locale <code>
```

- `locale ru` checks that the locale exists for at least one source, writes `"locale": "ru"` and
  runs `sync`. With a `package.json` and no installed locale package it stops before writing and
  prints `npm i -D multi-agent-kit-ru`; it never runs `npm install` itself.
- `locale en` writes `"locale": "en"`: an explicit choice of English, which also tells agents not to
  offer the switch again. `locale none` removes the key.
- At a monorepo root `locale` sets the key in the root and in every subproject that has none.
- Without `package.json` the project's `cli` key carries both packages, and `locale` rewrites it when
  it has the default form: `npx -y -p multi-agent-kit@2 -p multi-agent-kit-ru@2 multi-agent-kit`.
  `resolvePackage()` is extended: a package not resolvable from the project is looked up next to the
  running CLI (the same `node_modules` in the npx cache), then by the `path` of section 2.2.
- `create --locale ru` copies the base template and then the files of `preset-ru/template/`
  over it, file by file, and writes `"locale": "ru"` into the new config.

### 2.6 The agent switches the locale

The rule goes into this repository's `AGENTS.md` and into
`packs/core/context/agent-kit-workflow.md`, the text that reaches every project as a rule file or as
the `agent-kit-workflow` block. Exact text of the English version:

> **Language of the kit.** The skills, agents and rules of multi-agent-kit are in English by
> default; a Russian edition exists. If the user writes to you in Russian and
> `multi-agent-kit.json` has no `locale` key, tell them in one sentence that the kit can be switched
> to Russian and run `{{mak.cli}} locale ru`, unless they object. Do it once: when the key is
> present — `"en"` included — never change it on your own. In a shared repository (other authors in
> `git log`, or project documents in another language) ask before switching: the change rewrites
> the generated files for everyone. Whatever the locale, answer the user in their language.

The Russian edition carries the mirror rule (a user who writes in English may get `locale en`).

### 2.7 Versions keep the two languages in step

Decided by the owner on 2026-12-28. Russian is the source and English is a translation of it, so
the English text goes stale whenever the Russian one is edited. The check is made from the
frontmatter alone; file contents are never compared.

1. Every public skill carries a version in its frontmatter, in the field the Agent Skills format
   already has for it:

   ```yaml
   ---
   name: seogeo
   description: …
   metadata:
     version: "1.2.0"
   ---
   ```

   The value is a quoted `MAJOR.MINOR.PATCH` string. A top-level `version` key is not used: it is
   outside the skill format and other installers may reject it.
2. The English skill and its Russian counterpart (same pack, same name) carry the **same** version
   when they say the same thing. The version of the English file therefore means "translated from
   the Russian text of this version".
3. Bump rules. A change of meaning in the Russian skill — in `SKILL.md` or in any file under it —
   raises `MINOR` (or `MAJOR` for a rewrite) in the Russian `SKILL.md`. A fix that needs no
   retranslation (a typo, a broken link, wording in one language only) raises `PATCH`.
4. `lint` compares `MAJOR.MINOR` of every pair and ignores `PATCH`:
   - Russian ahead of English — warning
     `seogeo: translation is behind (ru 1.3, en 1.2); update packs/growth/skills/seogeo`;
   - English ahead of Russian — warning: the English text was edited directly, bring the change
     into the Russian source or lower the version;
   - a public skill without a version, or with a malformed one — warning.
   A locale-only skill (no English file yet) has nothing to compare and is checked only for the
   presence of a version.
5. These are warnings, as the owner asked, so day-to-day work is never blocked. The release check
   is stricter: `lint --strict-translations` turns "translation is behind" into an error, and it is
   part of the release checklist for 2.0.0 and later.
6. What the check cannot see: a Russian edit made without touching the version. The rule is
   therefore stated for authors and agents in `AGENTS.md` ("you changed a Russian item — bump its
   version"), and a content hash may be added later if this proves not enough. It is not added now.
7. Scope. Skills only in phase 1. Agents, rules and commands have their own frontmatter that the
   engine converts for each tool; adding `metadata` there needs a check that no target breaks, so
   they follow later. Context files have no frontmatter and are not covered.
8. Private and team kits are not checked: a source without a locale package has no pairs.

Engine work: `parseFrontmatter` in `src/util.mjs` reads only top-level `key: value` lines today, so
it must learn the nested `metadata` block; `lint` gets the pair comparison; `list --long` shows the
version of an item. Tests: equal versions pass silently; Russian ahead warns and names both
versions; a `PATCH`-only difference is silent; a missing version warns; `--strict-translations`
exits 1 on a lagging translation.

## 3. Consequences

- **Breaking change, version 2.0.0.** A project that updates and has no `locale` key gets English
  files on its next `sync`. Russian projects run `multi-agent-kit locale ru` once and, with a
  `package.json`, install `multi-agent-kit-ru`.
- **A third npm package to release.** `bump`, CI and the publish steps cover three packages; the
  locale package must be published with every kit release, even when its content did not change.
- **Two texts per item.** Changes are made in the Russian original and carried to the English
  version; until that is done the English text is stale. `lint` detects it by the version in the
  frontmatter (section 2.7), as long as the author raised the version of the Russian item.
- **About 320k words are translated, and then kept in two languages.** This is the main cost of the
  decision. It is paid in phases (section 5.3).
- **The English edition is smaller at first.** After phase 1 it has `core`, `development` and
  `thinking`; `product`, `safety` and `growth` appear pack by pack. Until then they are locale-only:
  `skills.sh.json` and `list` without a locale show only what is English, and a user of version 1.x
  who relies on these packs must set `locale ru` when updating (the error of rule 2.3.4 says so).
- **Links.** An English pack may link only to items that already have an English version. `growth`
  links to `../legal/SKILL.md` (pack `safety`) in many places, which fixes the order of phase 2:
  `safety` before `growth`.
- **The two editions are not symmetric.** The Russian one has the `mcpgram` pack; the English one
  does not. Documentation of the bridge lives in the Russian README only.
- **Resolution under plain `npx` is more complex.** A folder without `package.json` needs both
  packages on the command line (section 2.5). If this proves fragile, the fallback is to ship the
  Russian files inside the main package (section 4); the rules of section 2 stay the same.
- **Generated project files change once on migration**: every generated markdown file is rewritten,
  and `ACTIVE.md` changes its headings on the next `decisions index`. Decisions documents already
  written are not touched.
- **Related documents change.** RFC-0006: the root `skills.sh.json` lists English packs only and the
  Russian package gets its own; `add` takes `--locale`. RFC-0007: external skills are upstream text
  and have no locale, while the `design` pack's own router skill gets an English original and its
  Russian text moves to the locale package. RFC-0008: one marketplace, Russian packs as separate
  `-ru` plugins, published only for packs complete in Russian, because a plugin cannot fall back per
  item. RFC-0009, section 0: the `mcpgram` pack is a locale-only pack of the Russian package and points to
  `mcpgram.ru`; the English kit has no MCPgram pack, command text or documentation.

## 4. Alternatives considered

| Option | Why rejected |
|--------|--------------|
| Two repositories, Russian and international | The engine, tests and releases are duplicated and drift apart |
| A pack `ru` inside the same source | Pack and item names would differ (`seogeo-ru`) or collide; links between skills, `include`, `exclude` and every project config would depend on the language |
| File suffixes (`SKILL.ru.md` next to `SKILL.md`) | Mixed-language skill folders, every reference file doubled, both languages shipped to everyone, the third-party `skills` CLI and plugins would install both |
| The agent translates on the fly | Not deterministic: `check` cannot pass, every session pays for the translation, knowledge bases of 100k+ words are not translated reliably in passing |
| Ship `locales/ru/` inside the main npm package | Simplest to resolve, but every user downloads the Russian content and the preset has no README or package page of its own. Kept as the fallback named in section 3 |
| A plain second source listed in `sources` | Breaks unqualified pack names (section 1.3) and turns the agent-driven switch into a multi-line config edit |
| Translate private and team kits too | They belong to their owners, are not published and have one audience each; a locale there is cost without a reader |

## 5. Implementation plan

### 5.1 What to change

| File | Change |
|------|--------|
| `src/config.mjs` | `locale` in `KNOWN_KEYS`, validation (`^[a-z]{2}(-[a-z0-9]+)?$`) |
| `src/sources.mjs` | read `locales` / `localeOf`; resolve locale sources; extend `resolvePackage()` (project → running CLI → sibling `path`) |
| `src/collect.mjs` | overlay per selected pack and per `include`; locale-only items and packs; `vars` merge; origin of locale items |
| `src/messages.mjs` (new) | message table `en` / `ru` |
| `src/sync.mjs`, `src/decisions.mjs`, `src/ask-human.mjs` | strings from the table; migration warning (5.2) |
| `src/catalog.mjs`, `bin/multi-agent-kit.mjs` | language in `list`, the `locale` command, `--locale` flags, help |
| `src/manage.mjs`, `src/add.mjs`, `src/init.mjs`, `src/create.mjs` | `locale` command; `--locale`; `adopt` into a locale source; template overlay |
| `src/lint.mjs` | lint a locale source: same kind and frontmatter `name` as the base item is required; base items without a translation are listed as information; no `external` in a locale `pack.json` |
| `packs/core`, `packs/development`, `packs/thinking`, `template/`, `kit-template/` | English text, translated from the Russian originals (phase 1) |
| `packs/product`, `packs/safety`, `packs/growth` | removed from the base source in phase 1 (moved to the locale package), added back in English in phase 2 |
| `skills.sh.json`, `preset-ru/skills.sh.json` | the root manifest lists only packs that exist in English and grows with phase 2; the locale package has its own |
| `preset-ru/` (new) | `package.json` (`files`: `packs`, `template`, `multi-agent-kit.source.json`, `README.md`, `LICENSE`, `skills.sh.json`), Russian `README.md`, today's Russian files |
| `multi-agent-kit.source.json` | `locales` |
| `scripts/bump.mjs`, `.github/workflows/ci.yml` | three packages; lint both sources |
| `README.md`, `AGENTS.md`, `docs/pack-format.md`, `docs/private-and-team-kits.md` | English main README without the language note; locale section; the rule of 2.6; the statement that private and team kits have no locale; the list of packs available in English at the moment; no mention of MCPgram |
| `README(ru).md`, `README(es).md`, `README(fr).md` | the Russian one becomes `preset-ru/README.md`; the Spanish and French ones are deleted (section 6, item 3) |

Engine constraints stay: zero runtime dependencies, Node.js 20+, deterministic generation, the
ownership check and the private/public collision rule are not relaxed.

### 5.2 Migration

- Today's Russian files move to `preset-ru/packs/` and `preset-ru/template/` with
  `git mv`, content unchanged, so history follows them. English text is then written in place.
- **One warning instead of a silent change.** `sync` already reads the previous content of every
  file it rewrites. When the config has no `locale` key and at least one generated markdown file
  changes from text that contains Cyrillic letters to text that contains none, `sync` prints once:
  `generated files switched from Russian to English; run "multi-agent-kit locale ru" to keep
  Russian, or "multi-agent-kit locale en" to confirm English`. No state is stored: after the rewrite
  the condition is false. `check` prints the same hint next to its "out of date" message. Generated
  files that come from sources without a locale (private and team kits) do not change and do not
  trigger it.
- Release notes and both READMEs carry the migration note.

### 5.3 Phases

**Phase 1 — mechanism and the process packs (~23k words).** The locale mechanism (2.2–2.5) including
locale-only packs, engine strings, the agent rule, the Russian package with every Russian file of
today moved unchanged, English `core`, `development`, `thinking`, `template` and `kit-template`,
README and docs, the migration warning, version 2.0.0. `product`, `safety` and `growth` are
locale-only after this phase. First check of the work: whether the third-party `skills` CLI honours
a `skills.sh.json` inside a subfolder URL (`…/tree/main/preset-ru`) — not verified.

**Phase 2 — knowledge packs, one pack at a time, each in its own commit.**

| Order | Pack | Size | Why this order |
|-------|------|------|----------------|
| 1 | `product` | ~106k words | no links to other knowledge packs |
| 2 | `safety` | ~49k | `growth` links to `legal` |
| 3 | `growth` | ~148k | last, links into `safety` |

A pack is committed whole: all its skills, rules and `pack.json`, plus the regenerated root
`skills.sh.json` and the README's list of English packs. From that commit the pack stops being
locale-only: it is in the catalog without a locale, and the Russian items become an overlay of it.
No config changes, because selectors always used the base source id (rule 2.3.4). Each of these
commits can be released as a minor version.

### 5.4 Translation rules

1. **Meaning and structure one to one.** Same files with the same names, same sections in the same
   order, same tables, lists, examples and code. Nothing is added, invented, updated or left out
   while translating; an error noticed in the original is fixed in the original first, in a separate
   commit.
2. **Frontmatter:** `name` unchanged; `description` translated, at most 1024 characters, and still
   says **when** to use the item. Search words that users type in the other language may stay in
   the description.
3. **Links between skills and files are kept.** Paths do not change. A link with a `#fragment`
   points to the same section; since an anchor is derived from the heading text, the fragment is
   rewritten to the translated heading (`lint` checks that it resolves).
4. **Material about Russian law and the Russian market is translated too** and is marked as such:
   the file or section opens with a line saying that it applies to Russia (law, regulators,
   platforms, prices), so an agent does not apply it to another jurisdiction. Names of laws,
   bodies and products keep their original form with a short gloss at first mention.
5. Sources, citations and numbers are carried over unchanged; quotations stay in the language of
   the source with a translation next to them where the original had none.
6. No `{{vars.*}}` / `{{mak.*}}` in skill files (RFC-0006) — unchanged by this ADR.
7. Review: the translator agent's result is read against the original file by file; a pack is
   committed only when `lint` passes for both sources and the file lists of the two editions of the
   pack are equal.

### 5.5 Tests

In `test/engine.test.mjs`, through the real CLI in temp dirs, offline; the locale source of the
tests is a temp folder connected by `path`.

1. No `locale`: output equals today's output for the same English packs; a locale source on disk is
   ignored.
2. `locale ru`: a translated skill comes from the locale source with all its files and none of the
   base files; an untranslated one stays English; `list --json` reports the language of both.
3. Unqualified pack names keep working with the locale source present; `mak-ru:core` is not a
   selectable pack.
4. Locale-only: with the locale the item is added and the pack is selectable; without it `sync` of
   a config that names the pack fails with the `locale ru` message, `enable` writes nothing, `list`
   has no row for it and ends with the count line, `list --json` has `localeOnly`; with the locale
   source absent there is no count line. `locale en` is refused while a locale-only pack is enabled.
   A selector `mak:<pack>/skills/<name>` keeps working after the base source gets that pack.
5. `vars` defaults of the locale pack override the base pack's; project `vars` override both.
6. `include` and `exclude` of single items with a locale.
7. Second `sync` gives no diff; `check --strict` passes; switching `ru → en → ru` returns identical
   files and removes nothing it does not own.
8. Declared locale missing on disk: error with the install command; warning only when the base
   source is `optional`.
9. **A second source without `locales` (a private kit) with `locale ru` set: its files are
   unchanged, nothing is printed about it, privacy handling is as before.**
10. `adopt` of an edited Russian file writes to the locale source connected by `path`.
11. Engine strings: the `AGENTS.md` index, `decisions create` templates, `ACTIVE.md` and
    `decisions pending` in both locales; a journal written in Russian is read under `en` and the
    reverse.
12. Migration warning: appears once when Cyrillic files turn English without a `locale` key, not
    with `"locale": "en"`, not for files of a source without a locale.
13. `locale` command: writes the key, refuses an unknown code, `none` removes it, the monorepo root
    sets subprojects without a key, refusal with the install command when the locale package is
    missing in a project with `package.json`.
14. `add seogeo --locale ru` in an empty folder; `create --locale ru` overlays the template.
15. `lint` of a locale source: wrong kind or `name` is an error, missing translations are listed,
    `external` in a locale `pack.json` is an error, a translated item whose file list differs from
    the original is an error, a broken `#fragment` is an error.

### 5.6 Acceptance

- A fresh project without `locale` contains no Cyrillic text in generated files for `core`,
  `development` and `thinking`, in `AGENTS.md` blocks and in `decisions create` templates.
- `multi-agent-kit locale ru` in that project gives the same Russian files as version 1.x gave for
  the same packs (compare with a 1.x checkout; differences only in `Source:` labels).
- A project that also uses a private kit shows no change in that kit's generated files before and
  after `locale ru`.
- `npm test`, `npm run lint` for both sources and the deny-list lint pass; `npm pack --dry-run` of
  the main package contains no file of the Russian package, and the reverse.
- The main README is English without a "skills are written in Russian" note and without MCPgram;
  the Russian package has a Russian README that explains `locale ru`.
- After phase 1 a project without `locale` cannot enable `product`, `safety` or `growth` and is told
  why; after each phase 2 commit the translated pack is enabled without a locale, and its file list
  equals the Russian one.
- An agent in a project without `locale`, addressed in Russian, offers and runs `locale ru` (manual
  check in Claude Code and one other tool).

### 5.7 Out of scope

Translating or localizing private and team kits; locales other than `ru`; an MCPgram bridge in the
English edition; the `mcpgram` pack itself (RFC-0009); translating project
documents that already exist; localizing CLI messages; localizing external skills; an automatic
staleness check between an item and its translation; a locale for `create-multi-agent-project`'s
README; publishing to npm (a separate, explicit request).

### 5.8 What the experiment showed (2026-12-28)

Checked on a mock repository with local tarballs and a local git repository; Node 26, third-party
`skills` CLI 1.12.2. Not checked against the real GitHub repository or the npm registry.

**Third-party `skills` CLI.**

- A `skills.sh.json` inside `preset-ru/` is not read when the repository root is the
  source: the root listing shows English skills only.
- The subfolder works as a source of its own, and the manifest is read there:
  `npx skills add ershov-ilya/multi-agent-kit/preset-ru --skill seogeo` installs the
  Russian skill with all its files. Paths in that manifest are relative to the subfolder.
- Never list both languages in one manifest: same-named skills merge silently and the path that
  comes first wins.
- Installing the English and then the Russian skill into one project overwrites the first.

**The kit's own CLI under plain `npx`.**

- Today the locale package is not found: `resolvePackage` searches from the project root only.
- Chosen: the locale package has its own executable and depends on `multi-agent-kit`.
  `npx -y multi-agent-kit-ru@2 add seogeo` brings the kit into the same `node_modules`, both
  package roots are found, and the command runs. The locale package must write
  `"cli": "npx -y multi-agent-kit-ru@2"` into the project config; the kit's default would drop the
  locale on the next command.
- Fallback: `npx -y -p multi-agent-kit@2 -p multi-agent-kit-ru@2 multi-agent-kit …` puts the two
  packages side by side; it needs `resolvePackage` to search from the kit's own folder as well.
  That search is added in any case: it is what makes a project with both dev dependencies work.

## 6. Questions and the owner's answers

1. **New skills — decided 2026-12-28.** A new public skill may be released in Russian only, as a
   locale-only item, and translated later. Rule 2.1.7 applies to new work as well.
2. **Keeping translations current — decided 2026-12-28.** By version in the frontmatter, compared
   by `lint`; see section 2.7. The content hash (`translationOf`) is not used.
3. **Spanish and French READMEs — decided 2026-12-28.** Removed for now. The kit ships English by
   default and one preset, Russian. Other languages may come back later as locale presets of the
   same kind, not as stand-alone README translations.
4. **Release order — decided 2026-12-28.** Everything decided in this round ships together as
   2.0.0: RFC-0006, RFC-0007 and this ADR. There is no intermediate 1.3.0.
5. **Subfolder manifest — decided 2026-12-28.** Try it: the Russian preset gets its own
   `skills.sh.json`, so that its skills can be installed with the third-party `skills` CLI. If the
   CLI does not read a manifest in a subfolder, that is accepted: Russian skills are then installed
   only through the kit with the locale switched on, which gives the user everything. No mirror
   repository.
6. **Second package under plain `npx` — decided 2026-12-28.** The main package never contains
   Russian files, whatever the difficulty of resolving the second package. The fallback of shipping
   them inside `multi-agent-kit` (section 4) is rejected. If plain `npx` cannot resolve
   `multi-agent-kit-ru`, the supported path is a project that installs both packages.

## 7. Implementation notes (2026-12-28, version 2.0.0)

Phase 1 is implemented. `implementation` stays `in_progress` until phase 2 (English `product`,
`safety`, `growth`) is done; nothing else of the plan is open. Where the code made a choice the
text above left open, or departs from it, it is recorded here. Where a note contradicts an earlier
section, the note describes what the code does.

1. **`cli` of a project without `package.json`** is `npx -y multi-agent-kit-ru@2`, the command of
   the locale package (section 5.8), not the `-p … -p …` form of section 2.5. `add` and `locale`
   write it when the config has `cli` in the default form `npx -y <package>@<major>`; `locale en`
   and `locale none` write `npx -y multi-agent-kit@<major>` back. Any other `cli` is left alone.
2. **The locale package as a command** (`preset-ru/bin/multi-agent-kit-ru.mjs`) imports
   the kit's CLI — from `node_modules` when installed, from the parent folder in a checkout — after
   setting `MULTI_AGENT_KIT_LOCALE=ru`. The variable is only the default locale of a **new** config
   (`add` without a config, `init`, `create`, `new-kit`); an existing config, `"locale": "en"`
   included, is never overridden by it. An explicit `add --locale ru` in a project with a config
   does switch it.
3. **Where a locale is looked for** (section 2.2): an explicit `locales.<code>.path` or `.package`
   on the source entry in `multi-agent-kit.json` (path relative to the project); then the
   declaration in the base source's `multi-agent-kit.source.json` — for a source resolved as a
   package the package first, otherwise the `path` first. The `path` is relative to the **source**
   folder, not to the running engine, so a project that connects the kit by `path` to a checkout
   gets the Russian edition from that checkout whatever `cli` runs. A package is looked up from the
   project root and then from the engine's own folder (the shared `node_modules` of the npx cache).
   A package installed from a git URL (`npx -y github:…`) contains no `preset-ru/`
   (`files`), so there the locale needs one of the three ways above; otherwise `sync` stops with
   the install command.
4. **A source that is itself a locale** (`localeOf` in its declaration) is refused in `sources`
   with a message that names the `locale` key.
5. **Legacy projects** that still have `workspace/agent-kit/project.json` and no
   `multi-agent-kit.json` get `locale: "ru"` for the engine strings: they predate the kit's English
   edition and were Russian.
6. **Locale without a matching source.** `"locale": "ru"` in a project whose sources have no such
   locale is valid and silent: it switches the engine strings only. The `locale` command, unlike
   the key, refuses a code that no source of the project has.
7. **`locale en` while a locale-only pack is enabled** fails in the `sync` that follows the write,
   and the config files are restored; the message is the one of section 2.3 (`… exists only in
   locale "ru"`).
8. **Templates.** `template/` and `kit-template/` are English; `preset-ru/template/` and
   `preset-ru/kit-template/` are the Russian originals. `create --locale ru` and
   `new-kit --locale ru` copy the base template and then the locale's files over it. The two
   templates differ in content, not only in language: the English one enables `core`,
   `development`, `thinking`; the Russian one also `product` and `safety`, and its `package.json`
   depends on `multi-agent-kit-ru`. `create-multi-agent-project` passes `--locale` through, but it
   depends on the kit only, so the Russian project is started with
   `npx -y multi-agent-kit-ru@2 create <dir> --install`.
9. **`design`.** `packs/design/pack.json` keeps `external`; the locale pack has a `pack.json` with
   the Russian `description` only. The router skill exists in both editions with version 1.0.0.
10. **Lint.** Versions are compared when the linted folder is a whole source (base or locale), not
    a single pack. In a source with locales a missing or malformed `metadata.version` is a warning.
    "Wrong kind" of a translated item cannot occur (the kind is the folder), so only `name` is
    checked, by the existing rule that `name` equals the folder name. Missing translations are
    printed at the level `info` and are not counted. A link with a `#fragment` that matches no
    heading is an error in a source with locales and a warning elsewhere.
11. **Migration warning** (section 5.2) is decided per file before writing: no `locale` key, the
    file on disk contains Cyrillic, the new content contains none. It is also printed in
    `sync --quiet`; `check` prints it with "will switch".
12. **`list`.** The language of an item is shown when the source has an active locale, and always
    with `--long`, together with `metadata.version`: `[ru v1.0.0]`, `[en, not translated v1.0.0]`.
    `list --json` has `locale`, `sources[].locale`, `localeOnly`, and per entry `language`,
    `fallback`, `version`; a pack that exists only in a locale has `locale` in `packs[]`.
13. **Engine strings and the translated packs agree** on what agents write into documents: the
    ASK-HUMAN template gives `### History` (`### История` under `ru`); the section names
    `## Mockups and decisions`, `## Transitions` and the review grades `blocker` / `important` /
    `desirable` / `note` live in the pack texts only and are fixed in
    `docs/translation-glossary.md`.
14. **The language rule of section 2.6** is in `AGENTS.md` and in the English
    `packs/core/context/agent-kit-workflow.md`; the Russian file says the project already uses the
    Russian edition and that a switch to English is offered, not made, because it rewrites the
    generated files for everyone and locale-only packs must be turned off first.
15. **Not part of this ADR, done in the same release:** the Codex output of MCP servers kept
    `url` and dropped `headers` (found in RFC-0009); it now writes `bearer_token_env_var`,
    `http_headers` and `env_http_headers`.
16. **`skills.sh.json` in a subfolder** (the open check of phase 1): the file exists in
    `preset-ru/` and is generated and linted like the root one. The third-party CLI was
    tried on a local copy only (section 5.8), not against GitHub.

### Folder renamed to `preset-ru` in 2.0.1

Decided by the owner on 2026-12-28, before anything was published to npm: the folder of the Russian
edition is `preset-ru/`, not `multi-agent-kit-ru/`, so that the third-party install command reads
`npx skills add ershov-ilya/multi-agent-kit/preset-ru` — the long form says what it is.

- Only the folder is renamed. The npm package is still `multi-agent-kit-ru`, its executable
  `multi-agent-kit-ru`, the source id `mak-ru`, and the commands `npx -y multi-agent-kit-ru@2 …` do
  not change: `preset-ru` would mean nothing as a name in the npm registry. Confirmation is asked in
  ASK-HUMAN-0011.
- The convention for a locale folder inside a source is `preset-<code>`. A locale declared in
  `multi-agent-kit.source.json` without `"path"` is looked for there, and a folder `preset-<code>/`
  with `packs/` and a declaration `{ "localeOf", "locale": "<code>" }` is found without being
  declared at all. A new preset needs no change in the engine. The lookup of an installed package
  (`"package"` in the declaration) is unchanged.
- The old folder name is not supported: 2.0.0 never reached npm, and projects that connect the kit
  by `path` get the new folder with the checkout.
- Sections 1–6 and 7 above were written with the old name; paths in them were updated, the record
  of the experiment (5.8) included.

