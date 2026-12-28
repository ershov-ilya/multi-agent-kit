---
title: guide skill, updates and MCPgram — questions for the owner after 2.0.1
related:
  - 0011-RFC-packs-guide-skill-and-updates.md
  - 0009-RFC-engine-mcpgram-connect.md
created: 2026-12-28
---

# ASK-HUMAN-0011: the guide skill, the update rule and the MCPgram pack

Questions and manual steps left by RFC-0011 and by the implementation of RFC-0009. None of them
blocks the release.

## H-01 [answered] Which MCPgram address is the default: Planner or Core

- Context and reason — RFC-0009 §2.1 records the owner's statement that the address is
  `https://mcpgram.ru/core/`. The published agent documentation (`https://mcpgram.ru/docs/agents.md`,
  description version `ru-2026-12-20.rfc0094.1`) and the Auth manifest
  (`https://mcpgram.ru/auth/?format=json`, `personal_token.source.url`) give
  `https://mcpgram.ru/mcp/planner/` for a personal token and say the unified address "will appear
  here" later. The instruction was to take connection facts from the MCPgram project, so the pack
  defaults to the published address.
- Question — keep `https://mcpgram.ru/mcp/planner/` until the documentation changes, or switch the
  default to `https://mcpgram.ru/core/` now?
- Consequences for production — with the Planner address the agent sees the Planner tools only; the
  catalog search and the marketplace tools need the unified address. A project can already set
  `"vars": { "mcpgram_url": "https://mcpgram.ru/core/" }`. A token issued for "Planner only" is
  refused at Core with `403 REACH_REQUIRED`.

### History

- 2026-12-28 — recorded during the work on 2.0.1.
- 2026-12-28 — the owner: the Planner "is one of the MCP tools. We need an instruction that leads to
  connecting the whole mcpgram.ru service". The default is now `https://mcpgram.ru/core/`, the
  skill is built around Core. What is still open on the service side is H-08.

## H-02 [answered] Core catalog tools are not in the published documentation

- Context and reason — RFC-0009 §2.1 lists `core_get_catalog`, `core_list_services`,
  `core_search_tools`, `core_call_tool`, `core_get_skill`, `core_get_agent_playbook`. The published
  agent documentation names only `core_search_tools` and `core_call_tool`. The skill `mcpgram`
  names these two and tells the agent to go by what the server lists in the session.
- Question — are the other four live for a personal token? If yes, publish them in the MCPgram
  documentation; the skill then gets a short "catalog and cloud skills" procedure in its next
  version.
- Consequences for production — until then the skill cannot tell an agent how to fetch a skill or
  a playbook from the cloud: it only says that such content comes from the cloud by the token.

### History

- 2026-12-28 — recorded during the work on 2.0.1.
- 2026-12-28 — the owner: "others will appear later; it is important to teach the agent to go to
  Core and look for skills". The Core source (1.11.1) lists all six navigation tools for a personal
  token, in `tools/list` and in `core_search_tools`; the skill names them, gives the procedure for
  skills from the cloud and tells the agent to use tools that appear later by their description.
  Publishing the four tools in the MCPgram documentation is part of H-08.

## H-03 [answered] How a new user registers an account

- Context and reason — the agent documentation says the owner issues a token in the app
  ("Настройки → Доступ агентов") or at `https://mcpgram.ru/account/agents`. It does not describe
  how a person without an account gets one, and the account page is rendered by JavaScript. The
  skill sends the user to the account page and says the sign-in will offer to create an account,
  "check the exact steps on the page".
- Question — what are the exact registration steps (email, phone, a messenger), and is the web
  account open to everyone? Add them to the MCPgram documentation; the skill will follow it.
- Consequences for production — the one step of the walk-through the agent cannot describe
  precisely.

### History

- 2026-12-28 — recorded during the work on 2.0.1.
- 2026-12-28 — the owner agreed that sending the user to the account page is enough ("ну хорошо").
  The skill has one sentence and the link; no invented steps.

## H-04 [open] The connection is not exercised with a token; variable syntax of five tools

- Context and reason — no request with a token was sent. MCPgram's own client pages mark the
  Cursor (`${env:NAME}`) and Codex (`bearer_token_env_var`) records as composed from those tools'
  documentation, not verified. For GitHub Copilot, OpenCode, Kimi Code, Hermes and OpenClaw the
  engine writes the header as `Bearer ${MCPGRAM_TOKEN}`; whether each of them substitutes that form
  was not checked (OpenCode documents `{env:NAME}`).
- Manual step — with a read-only token in `MCPGRAM_TOKEN`: `npx -y multi-agent-kit-ru@2 add
  mcpgram` in an empty folder, then in Claude Code, Cursor and Codex check that the server
  `mcpgram` is listed without an error and that `planner_get_day` answers.
- Consequences for production — a wrong record shows as `401` at the first call; the skill's
  refusal table covers it.
- Check — the server is listed and the first read-only task returns the day in each of the three
  tools.

### History

- 2026-12-28 — recorded during the work on 2.0.1. See also H-02 of ASK-HUMAN-0010 (Codex keys).

## H-05 [open] Check the two `npx skills` commands and an update after the push

- Context and reason — the commands were checked with a local clone as the source. A local source
  is not tracked by `skills check`, so the update path of the new skills is unverified.
- Manual step — after the push: in two empty folders run
  `npx skills add ershov-ilya/multi-agent-kit -y` and
  `npx skills add ershov-ilya/multi-agent-kit/preset-ru -y`; later, after any commit that
  changes a skill, `npx skills check` and `npx skills update -y -p` in both.
- Check — 5 skills in the first folder and 18 in the second, `multi-agent-kit` in both, `mcpgram`
  only in the second; after the later commit the changed skill is updated and the Russian install
  stays Russian.

### History

- 2026-12-28 — recorded during the work on 2.0.1.

## H-06 [open] An update check in the engine

- Context and reason — RFC-0011 §2.2 keeps the weekly check as an instruction for agents: `sync`
  stays offline. An agent that never loads the rule never checks.
- Question — add a read-only command (`multi-agent-kit outdated`: kit version against npm, git
  sources against their remotes) that a session hook may call once a week, in 2.1.0?

### History

- 2026-12-28 — recorded during the work on 2.0.1.

## H-07 [open] The npm name of the Russian edition after the folder rename

- Context and reason — in 2.0.1 the folder `multi-agent-kit-ru/` became `preset-ru/` at the owner's
  request, for the command `npx skills add ershov-ilya/multi-agent-kit/preset-ru`. The npm package,
  its executable and the commands `npx -y multi-agent-kit-ru@2 …` kept the old name: `preset-ru`
  says nothing in the npm registry, and the package name is not part of the `skills` command.
- Question — keep the npm name `multi-agent-kit-ru`? It can still be changed freely until the first
  `npm publish`.

### History

- 2026-12-28 — recorded with the rename.

## H-08 [open] Core is the default of the pack, the service still recommends the Planner address

- Context and reason — by the owner's decision the pack `mcpgram` connects Core
  (`https://mcpgram.ru/core/`). The Core source code (1.11.1, read on 2026-12-28) accepts a personal
  token `mcpgram_agent_…` there without a flag and gives it the six navigation tools and the tools
  of the service packs. But the connection description of the service (`route: "direct"` for the
  region `ru`) and its published agent documentation still tell a new setup to use
  `https://mcpgram.ru/mcp/planner/`; the code comment says Core becomes the recommended address
  only after a real Planner call through Core is checked in production. The published pages name
  only `core_search_tools` and `core_call_tool`. Nothing was sent to the live service from the kit.
- Manual step — on the MCPgram side: check a call through Core with a personal token in production,
  switch the published route to Core, and publish the navigation tools (`core_list_services`,
  `core_get_catalog`, `core_get_skill`, `core_get_agent_playbook`) in the agent documentation.
- Dependencies — does not block the release of the kit: the address is a variable, and the skill
  tells the agent what to do when Core refuses (read `personal_token.source.url` of the sign-in
  description and switch with the user's consent).
- Consequences for production — if Core in production does not yet serve personal tokens the way
  the code does, the first connection by the skill fails at step 4 and the agent falls back to the
  Planner address, where there is no search, no catalog and no skills. A "Planner only" token gets
  `REACH_REQUIRED` for every other service.
- Check — with a personal token for the whole of MCPgram: `tools/list` at `https://mcpgram.ru/core/`
  starts with the six `core_*` tools; `core_search_tools` with an empty query returns tools;
  a read tool of the Planner called through `core_call_tool` answers.

### History

- 2026-12-28 — recorded when the pack was switched to Core.
- 2026-12-28 — the owner: the published recommendation of the service will change to Core later; the
  pack keeps Core as the default. The manual step on the service side stays open.
