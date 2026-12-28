---
title: locales — questions for the owner after 2.0.0
related:
  - 0010-ADR-engine-locales.md
created: 2026-12-28
---

# ASK-HUMAN-0010: locales and the 2.0.0 release

Questions and manual steps left by the implementation of ADR-0010. None of them blocks the tag.

## H-01 [open] Publish three packages to npm

- Context and reason — 2.0.0 adds the package `multi-agent-kit-ru`; publishing is never done by an
  agent.
- Manual step — from the tag `v2.0.0`, in this order: `npm publish` in the repository root
  (`multi-agent-kit`), `npm publish` in `multi-agent-kit-ru/`, `npm publish` in
  `create-multi-agent-project/`. The locale package depends on `multi-agent-kit@^2.0.0`, so the kit
  goes first. The name `multi-agent-kit-ru` must be free on npm: not checked.
- Consequences for production — until `multi-agent-kit-ru` is on npm, the commands
  `npx -y multi-agent-kit-ru@2 …` from both READMEs do not work; projects that connect the kit by
  `path` to a checkout are not affected.
- Check — `npx -y multi-agent-kit-ru@2 add seogeo` in an empty folder installs the Russian skill
  and writes `"locale": "ru"` and `"cli": "npx -y multi-agent-kit-ru@2"`.

### History

- 2026-12-28 — recorded at the end of phase 1.
- 2026-12-28 — tag `v2.0.0` pushed. `npm view multi-agent-kit-ru` returns 404: the name is free.
  `npm pack --dry-run`: `multi-agent-kit@2.0.0` 116 files with no Russian pack or template files,
  `multi-agent-kit-ru@2.0.0` 256 files.

## H-02 [open] Confirm the Codex keys for MCP headers

- Context and reason — `.codex/config.toml` now gets `bearer_token_env_var`, `http_headers` and
  `env_http_headers` for a URL server (they were dropped before). The key names were written from
  memory of the Codex configuration reference and were not checked against a running Codex.
- Question — open a project with a URL MCP server that needs a token in Codex and confirm that the
  server authorises; if a key name differs, it is one place in `src/sync.mjs` and one test.
- Consequences for production — with wrong key names Codex ignores them and behaves as before the
  fix: the server is listed without authorisation.

### History

- 2026-12-28 — recorded with the fix.

## H-03 [open] `description` and `keywords` of the npm package, GitHub "About"

- Context and reason — the new README leads with the workflow. `package.json` `description` was
  changed to match its first line ("A multi-agent workflow for coding agents: …"), keywords got
  `subagents` and `orchestrator`. The GitHub "About" text and topics are outside the repository.
- Question — keep this wording, and update "About" and the topics by hand?

### History

- 2026-12-28 — recorded; the owner had not decided the wording.

## H-04 [done] `npx skills add ershov-ilya/multi-agent-kit/multi-agent-kit-ru` against GitHub

- Context and reason — the third-party `skills` CLI was tried with a subfolder source on a local
  copy only. `multi-agent-kit-ru/skills.sh.json` exists and is linted.
- Manual step — after the push, run the command from the Russian README in an empty folder.
- Consequences for production — if the CLI does not accept a subfolder, the second install command
  of the Russian README has to be removed; `npx -y multi-agent-kit-ru@2 add <skill>` stays.

### History

- 2026-12-28 — recorded at the end of phase 1.
- 2026-12-28 — checked against GitHub after the push, `skills` CLI 1.12.2, telemetry off:
  `npx skills add ershov-ilya/multi-agent-kit/multi-agent-kit-ru --skill seogeo` found 16 skills and
  installed the Russian `seogeo`; `npx skills add ershov-ilya/multi-agent-kit --skill exothinking`
  found 4 English skills and installed one. `npx -y github:ershov-ilya/multi-agent-kit add
  exothinking` in an empty folder also works. Both README commands stay.

## H-05 [open] `lint:translations` in CI

- Context and reason — `.github/workflows/ci.yml` runs `npm run lint` and `npm test`. The strict
  translation check (`npm run lint:translations`) is run by hand before a release only.
- Question — add it to CI as a required step, or keep it as a release-time check so that a Russian
  edit can be merged before its translation?

### History

- 2026-12-28 — recorded after the release.

## H-06 [open] RFC-0008 and RFC-0009 are not part of 2.0.0

- Context and reason — Claude Code plugins (RFC-0008) and the MCPgram connection pack for the
  Russian locale (RFC-0009) are drafts. Only the language-independent fix from RFC-0009 shipped:
  MCP headers in the Codex output (see H-02).
- Question — approve them for 2.1.0, and in which order?

### History

- 2026-12-28 — recorded after the release.
- 2026-12-28 — RFC-0009 is implemented in 2.0.1 on the owner's request (pack `mcpgram`, Russian
  edition); its open points moved to ASK-HUMAN-0011. RFC-0008 stays a draft.
