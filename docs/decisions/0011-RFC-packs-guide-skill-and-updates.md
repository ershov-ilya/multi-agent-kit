---
title: guide-skill-and-updates
status: implemented
created: 2026-12-28
implementation: done in 2.0.1; checked on a local copy with the `skills` CLI 1.12.2, the live service and an update through GitHub are not exercised
---

# RFC-0011: the guide skill, the weekly update check and installing every skill with `npx skills`

This document is self-contained: the owner's requirement, the decisions, what was checked, the
limits and what was left out.

## 1. Requirement

Stated by the owner on 2026-12-28, before the first npm release of 2.x.

Two commands of the third-party `skills` CLI must be enough, in a project or globally (`-g`):

```bash
npx skills add ershov-ilya/multi-agent-kit                      # the English edition
npx skills add ershov-ilya/multi-agent-kit/multi-agent-kit-ru   # the Russian edition
```

After either of them the agent must have:

1. everything it needs to use multi-agent-kit;
2. an instruction to check for updates regularly and to bring instructions and skills up to date;
3. in the Russian edition — how to connect to the MCPgram cloud, every step, so that it walks the
   user through issuing a token and connecting (RFC-0009);
4. a path for future cloud content, paid content included: the update brings fresh instructions,
   the content itself comes from the cloud by the user's token.

The English edition says nothing about the cloud service until its global version exists.

## 2. Decisions

### 2.1 A guide skill named `multi-agent-kit` in `core`

`packs/core/skills/multi-agent-kit/` (English) and
`multi-agent-kit-ru/packs/core/skills/multi-agent-kit/` (the Russian original), version `1.0.0`,
files `SKILL.md`, `references/commands.md`, `references/updates.md`.

- It is the one skill that arrives with every way of installing: `core` is enabled by default in a
  kit project, and both `skills.sh.json` files list `packs/core/skills`.
- It is self-contained: under `npx skills` no other file of the repository is next to it, so the
  details are links to GitHub. It uses no `{{vars.*}}` or `{{mak.*}}`.
- It first tells the agent how the kit is installed here (`multi-agent-kit.json` — the kit;
  `skills-lock.json` without it — the third-party installer; the home folder — a global install; a
  plain copy), because every later command depends on that.
- It shows the way from "skills only" to the full kit: `npx -y multi-agent-kit@2 add core
  development` (`multi-agent-kit-ru@2` in the Russian edition).
- The command tables were written against `bin/multi-agent-kit.mjs --help` of 2.0.0.
- Each edition speaks for itself: the English guide installs from the repository root and with
  `multi-agent-kit@2`, the Russian one from the subfolder and with `multi-agent-kit-ru@2`; only the
  Russian one links to the skill `mcpgram`.

### 2.2 The update rule is an instruction, not an engine feature

The rule (full text: `references/updates.md` of the guide skill; short form in the `core` context
`agent-kit-workflow` of both editions and in `AGENTS.md`):

- at most once in seven days for one place of installation;
- the date of the last check is the single line of a marker file:
  `.multi-agent-kit/update-check` in a project with a config — the engine already excludes
  `/.multi-agent-kit/` through `.git/info/exclude`; outside a kit project
  `~/.cache/multi-agent-kit/update-check/<project folder name>` or `…/update-check/global`, next
  to the kit's own cache;
- the kit is installed: `<cli> sync --update`; with the dev dependency also `npm outdated` and
  `npm update` inside the same major; the `@2` range of npx needs nothing;
- the third-party installer: `npx -y skills check`, then `npx -y skills update -y -p` (`-g`
  globally);
- the agent remembers `metadata.version` of the skills before and tells the user in one line what
  changed; nothing changed — nothing said;
- changed skills are re-read before use, and anything unexpected in the new text is shown to the
  user instead of being done;
- never in CI, never a new major without consent, never files the kit did not create; a network
  error is one line to the user and no retry loop.

**Why not in the engine.** A weekly check inside `sync` was considered and rejected for 2.0.1:
`sync` is offline and deterministic by design (tests rely on it, session hooks run it on every
start), a network call there needs a timeout, a cache, an opt-out and CI detection — more than the
sixty lines allowed for it — and it would cover only kit projects, while the requirement is about
installs without the engine. An instruction covers both. A possible later step is a separate
read-only command (`multi-agent-kit outdated`) that an agent or a hook calls.

### 2.3 Installing every skill: `-y`

`npx skills add <source> -y` installs every skill the source lists, for every detected tool,
without questions; it equals `--skill '*'`. Both READMEs give this form, with `-g` for a global
install.

### 2.4 Cloud content

Nothing that is kept in the cloud is copied into the repository. An update of the kit brings the
current connection instruction (the skill `mcpgram`, Russian edition); the agent reads the
content from the cloud with the user's token. The English guide states the principle without
naming a service.

## 3. What was checked

`skills` CLI 1.12.2, telemetry off, a local clone of the branch as the source.

| Check | Result |
|---|---|
| `npx skills add <clone> -y` in an empty folder | "Found 5 skills", all installed: `design`, `design-agent-pack`, `exothinking`, `multi-agent-kit`, `threat-review`; real files in `.agents/skills`, links in `.claude/skills`; no file mentions the cloud service |
| `npx skills add <clone>/multi-agent-kit-ru -y` | "Found 18 skills", the Russian guide and `mcpgram` among them |
| the same with `-g` and a temporary `HOME` | 18 skills in `~/.agents/skills`, linked from `~/.claude/skills`; nothing written to the current folder |
| `npx skills check` after an install from a local folder | "No project skills to update": a local source is not tracked |
| `npx skills check` and `update -y` in an install of one Russian skill from GitHub (2.0.0) | "All project skills are up to date"; the lock keeps `source: ershov-ilya/multi-agent-kit` and `skillPath: multi-agent-kit-ru/packs/…/SKILL.md`, so the Russian file is the one tracked |
| the hint printed by `check` in that install | "4 new skills available … run `npx skills update -p --discover`" — the English skills of the repository root: discovery ignores the subfolder the install came from |
| `multi-agent-kit-ru add mcpgram` for eight tools | the server is written for each, see RFC-0009 §11 |

## 4. Limits

1. **An agent does nothing "regularly" by itself.** The check happens when a session starts work
   with the kit's skills and the agent reads the rule: in a kit project the rule is in the always
   loaded context; under `npx skills` it is in a skill the tool loads by its description. A user
   who never triggers the guide skill gets no check. Nothing here schedules anything.
2. **An update brings text nobody in the project reviewed.** That is true of any skill update.
   The rule asks the agent to re-read changed skills and to stop on anything unexpected; it is a
   mitigation, not a guarantee. A project that needs review pins the kit as a dev dependency and
   updates it by hand.
3. **`--discover` is unsafe for the Russian edition**: it would install the English skills of the
   repository root over the Russian ones. New Russian skills arrive by running the install command
   again. Both editions of the rule say so.
4. **The third-party installer is not ours.** Flags and behaviour are those of 1.12.2 and may
   change; it sends usage statistics unless `DISABLE_TELEMETRY=1` is set, and the rule says so.
5. **The marker is a convention between agents**, not a lock: two tools in one project share it
   when they follow the rule and may each check once when they do not.

## 5. Not verified

- An actual update through GitHub (a new commit upstream, then `skills update`): needs a push.
- The two README commands against GitHub with the new skills: the branch is not pushed. The same
  commands with a local clone as the source work.
- Whether each tool loads the guide skill unasked often enough for the weekly rule to fire.

## 6. Out of scope

- **Mirror repositories** (`ershov-ilya/multi-agent-kit-ru`, `ershov-ilya/decisions`) — rejected by
  the owner: the two commands of section 1 are enough.
- An engine-side update check (section 2.2).
- A cloud connection in the English edition: when the global service exists.
- Prices, paid content and its delivery format: decided on the service side.

## 7. Files

| Path | What |
|---|---|
| `packs/core/skills/multi-agent-kit/`, `multi-agent-kit-ru/packs/core/skills/multi-agent-kit/` | the guide skill, two editions |
| `packs/core/context/agent-kit-workflow.md`, `multi-agent-kit-ru/packs/core/context/agent-kit-workflow.md` | the short update rule |
| `multi-agent-kit-ru/packs/mcpgram/` | the connection pack (RFC-0009) |
| `src/sync.mjs` | `${env:NAME}` for Cursor, removal of a stale `.mcp.json` |
| `test/engine.test.mjs` | two tests |
| `README.md`, `multi-agent-kit-ru/README.md`, `AGENTS.md` | the "all skills" commands, the update rule, the MCPgram section (Russian README only) |
| `skills.sh.json`, `multi-agent-kit-ru/skills.sh.json` | the Russian one gains `./packs/mcpgram/skills` |
