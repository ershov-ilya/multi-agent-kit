---
title: mcpgram-connect
status: implemented
created: 2026-12-28
implementation: pack `mcpgram` in the Russian edition, Cursor variable syntax and tests done in 2.0.1; not exercised against the live service
---

# RFC-0009: optional MCPgram connection

This document is self-contained: it holds the requirement, the facts about the service and about
how the engine emits remote MCP servers today, the proposal, the files to change and the acceptance
criteria. Implemented in 2.0.1 for the Russian edition; what was built and where it departs from
the text below is in section 11, which wins over sections 1–10 where they disagree.

## 0. Owner decision of 2026-12-28: Russian locale only

The global service (`mcpgram.io`) does not exist yet, so the English kit ships **no** MCPgram
connection. The `mcpgram` pack described below lives only in the Russian locale package
(ADR-0010): it is available to a project with `"locale": "ru"` and is invisible otherwise. This
overrides every place in this document that puts the pack into the base `packs/` folder, mentions
it in the English README or `AGENTS.md`, or asks how to word the regional limitation there:

- the pack, its skill and its documentation are Russian and are published with the locale package;
- the default address is `https://mcpgram.ru/core/`; `vars.mcpgram_url` stays, so the same pack can
  point at the global service once it launches;
- a base-kit pack for the global service is a separate decision to take when `mcpgram.io` is live;
- the engine work of section 3.2 (one declaration, correct variable syntax and authorization in
  every tool, including the Codex header loss) is language-independent and stays in the base engine;
- this RFC now depends on ADR-0010 for a locale source that carries a pack with no English original.

## 1. Requirement

MCPgram (`mcpgram.ru`) is a hosted library of MCP tools and agent skills: an agent connects once
and gets a catalog of services. The kit gets an **optional** public pack, `mcpgram`, that connects
a project to it with one command:

```bash
npx -y multi-agent-kit@1 add mcpgram
```

After that every enabled tool has the MCPgram server in its MCP config, and the agent has a skill
that explains how to use the catalog.

Hard limits:

1. The kit works fully without MCPgram. Nothing else in the kit depends on the pack.
2. The pack is not in the project template and is never enabled by default. The user turns it on.
3. The kit sends nothing anywhere: no telemetry, no registration call, no network request from
   `sync`. The only traffic is the user's own agent talking to the server.
4. The token value never reaches a generated or committed file.

## 2. Facts

### 2.1 The public contract of MCPgram

Stated by the service owner on 2026-12-28; not exercised against the live service for this RFC.

| Item | Value |
|---|---|
| Transport | Streamable HTTP |
| Core address | `https://mcpgram.ru/core/` — the trailing slash is required |
| Authorisation | a personal token in `Authorization: Bearer <token>` |
| Where the value comes from | the environment variable `MCPGRAM_TOKEN` |
| Where the token is issued | the agents page of the user's MCPgram account |
| Catalog tools | `core_get_catalog`, `core_list_services`, `core_search_tools`, `core_call_tool`, `core_get_skill`, `core_get_agent_playbook` |

Which address is fixed for personal tokens (the core, or a single service) was being decided on
the MCPgram side, in its own RFC-0025 "MCPgram and multi-agent-kit bridge". The owner settled it
for the kit on 2026-12-28: Core (section 11, note 11).

### 2.2 How the engine emits a remote MCP server today

Read from `src/sync.mjs` on 2026-12-28. A pack declares
`{ "mcpServers": { "<name>": { "url", "headers" } } }` in `mcp/<name>.json`; the file goes through
variable rendering (`{{vars.*}}` works in JSON), and the server object is then written per tool:

| Tool | File | What happens to `url` and `headers` |
|---|---|---|
| Claude Code | `.mcp.json` | copied; `"type": "http"` added when a URL server has no `type` |
| Cursor | `.cursor/mcp.json` | copied unchanged |
| Codex | `.codex/config.toml` | `url` written; **`headers` are dropped** (only `url`, `command`, `args`, `env` are emitted) |
| GitHub Copilot | `.github/mcp.json` | copied; `type` set to `http`, `tools: ["*"]` added |
| OpenCode | `.opencode/opencode.json` | `{ type: "remote", url, headers }` |
| Kimi Code | `.kimi-code/mcp.json` | copied unchanged |
| Hermes | `.hermes/mcp-servers.yaml` (snippet to merge by hand) | `url` and `headers` copied |
| OpenClaw | `.openclaw/mcp-servers.json5` (snippet to merge by hand) | `{ url, transport: "streamable-http", headers }` |

Two consequences:

1. **Codex gets a server without authorisation.** This is a bug for any remote server with a
   header, not only for MCPgram.
2. **Header values are copied verbatim.** The README says each machine supplies values "in the
   variable syntax of each tool's MCP documentation (for example `${VAR}` in Claude Code's
   `.mcp.json`)". One string therefore reaches all tools. `${VAR}` in headers is documented for
   Claude Code. Whether Cursor, Copilot, OpenCode, Kimi Code, Hermes and OpenClaw expand the same
   syntax, and what Codex expects for a bearer token taken from the environment: **unverified**;
   several of these tools are believed to use a different notation.

`lint` already rejects known secret patterns in pack files.

### 2.3 Two regional services

Owner's statement of 2026-12-28, not checked against a running service:

| Service | Market | State |
|---------|--------|-------|
| `mcpgram.ru` | Russia | live, free; this is where the connection is tested now |
| `mcpgram.io` | every market except Russia | planned, not launched |

Consequences for this RFC:

- The address is never hard-coded in the engine or in the skill text: it lives only in
  `vars.mcpgram_url`, so a project picks its region in `multi-agent-kit.json`.
- The pack default stays `https://mcpgram.ru/core/` while only that service exists. Which address
  becomes the default once `mcpgram.io` is live, and whether `add mcpgram` should ask for the region,
  is an open question (section 10); the kit's main README is English and addresses the global market,
  so until then it must say plainly that the hosted service currently serves Russia.
- Accounts and tokens are expected to be separate per region. One project connects to one region;
  connecting to both at once is out of scope.

## 3. Proposal

### 3.1 The pack

```
packs/mcpgram/
  pack.json
  mcp/mcpgram.json
  skills/mcpgram/SKILL.md
```

`pack.json`:

```json
{
  "description": "MCPgram: облачный каталог MCP-инструментов и навыков для агента. Необязательное подключение",
  "vars": { "mcpgram_url": "https://mcpgram.ru/core/" }
}
```

The address is a variable so that a project can point at another address without forking the pack.

`mcp/mcpgram.json`:

```json
{
  "mcpServers": {
    "mcpgram": {
      "url": "{{vars.mcpgram_url}}",
      "headers": { "Authorization": "Bearer ${MCPGRAM_TOKEN}" }
    }
  }
}
```

`skills/mcpgram/SKILL.md`, in Russian like the other skills, written in the author's own words:

- when to turn to the catalog (a task needs an external service the project has no tool for) and
  when not to;
- the order of work: catalog or search first, then the service's skill, then the tool call;
- how the user gets a token and sets `MCPGRAM_TOKEN`; the token is never written into a file of the
  project and never committed;
- what to do when the server is not connected or answers "unauthorised": tell the user which
  variable is missing, do not ask for the token in chat;
- what to do when a tool answers that a subscription is needed: pass the message and the link to
  the user, do not retry and do not look for a workaround.

The description says when to use the skill and stays within 1024 characters.

### 3.2 Engine: one declaration, correct syntax in every tool

The pack must not carry eight spellings of one header. The engine takes one canonical form and
writes each tool's own.

1. **Canonical form** in `mcp/<name>.json`: `${NAME}` inside a header or `env` value means "the
   value of environment variable `NAME` on the user's machine". This is what the README documents
   today, so existing kits keep working.
2. **Per-tool rendering.** For each target the engine rewrites `${NAME}` into the notation that
   tool documents, or into a dedicated field where the tool has one (a bearer token taken from an
   environment variable is a separate field in some tools).
3. **Codex.** Emit authorisation for URL servers instead of dropping it.
4. **No guessing.** The translation table is filled from each tool's MCP documentation as the first
   step of the work, with the URL of the page recorded next to each row. Where a tool documents no
   way to read a header value from the environment, `sync` warns once and the README names the
   manual step for that tool.

The table to fill before coding:

| Tool | Notation for an environment value in a header | Source |
|---|---|---|
| Claude Code | `${NAME}` | documented |
| Cursor | to verify | |
| Codex | to verify (header support and a bearer-token field) | |
| GitHub Copilot | to verify | |
| OpenCode | to verify | |
| Kimi Code | to verify | |
| Hermes | to verify | |
| OpenClaw | to verify | |

This is a general fix for remote MCP servers. It is specified here because `mcpgram` is the first
public pack that needs it.

### 3.3 Safety

- The generated files contain the variable reference, never a value. A test asserts this with the
  variable set in the environment of the `sync` process.
- `lint` gains a check for MCP files: an `Authorization` header (or any header) whose value is a
  literal credential rather than a `${NAME}` reference is an error.
- `add mcpgram` and `enable mcpgram`, when run interactively, print one line if `MCPGRAM_TOKEN` is
  not set in the current environment: where to get the token and how to export it. `sync --quiet`,
  `check` and hook runs print nothing about it: in CI and in hooks the variable is legitimately
  absent. No network is involved.
- Which variable a pack needs is declared, not hard-coded in the engine: the engine collects
  `${NAME}` references from the enabled MCP files. So the same hint works for any pack.

### 3.4 Documentation

- `docs/pack-format.md`, section MCP: the canonical `${NAME}` form and the per-tool table.
- README: the pack in the pack table with the word "optional"; the MCP section updated.
- Whether MCPgram is mentioned anywhere else in the README is an open question (section 10).

## 4. Alternatives

| Option | Verdict |
|---|---|
| Put the MCPgram server into `core` | Rejected. An open-source tool that connects a commercial service by default loses trust; the user must opt in. |
| A separate installer on the MCPgram side | Rejected as duplication: the kit already writes MCP configs for eight tools. Reconsider if MCPgram needs an install path without the kit. |
| A Claude Code plugin | Later, through RFC-0008 once plugins carry MCP servers. It covers one tool. |
| A generic `connect <url>` command instead of a pack | Not needed: a pack with an MCP file is already the kit's way to add a server, and `add` (RFC-0006) makes it one command. |
| Eight tool-specific MCP files in the pack | Rejected: the pack format has one `mcp/<name>.json` per server; tool differences belong to the engine. |

## 5. What to change

| File | Change |
|---|---|
| `packs/mcpgram/` | new pack: `pack.json`, `mcp/mcpgram.json`, `skills/mcpgram/SKILL.md` |
| `src/sync.mjs` | per-tool rendering of `${NAME}` in MCP headers and env; Codex authorisation for URL servers; collection of referenced variable names |
| `src/lint.mjs` | literal credentials in MCP headers are an error |
| `src/manage.mjs`, `bin/multi-agent-kit.mjs` | the one-line hint after `add` / `enable` when a referenced variable is unset |
| `docs/pack-format.md`, README (all four), `AGENTS.md` | documentation, pack list |
| `skills.sh.json` (RFC-0006) | regenerated: the new pack has a skill |

Engine limits stay: zero runtime dependencies, Node.js 20+, deterministic generation, the
ownership check is not relaxed. Existing projects with MCP files that use `${NAME}` must generate
the same Claude Code and Cursor output as before unless the table in 3.2 says Cursor needs another
notation; that change is then listed in the release notes.

## 6. Tests

In `test/engine.test.mjs`, through the real CLI in temporary directories, without network.

1. `enable mcpgram` with all eight targets: every MCP file or snippet contains the server, the
   address from the pack default, and an authorisation entry in that tool's notation.
2. Codex: the generated TOML carries authorisation for a URL server with a header.
3. `vars.mcpgram_url` in the project config overrides the address in every output.
4. With `MCPGRAM_TOKEN=secret-value` in the environment of `sync`, no generated file contains
   `secret-value`.
5. `lint` fails on an MCP file with a literal bearer value and passes on a `${NAME}` reference.
6. The hint: printed by `enable` when the variable is unset, absent when it is set, absent under
   `sync --quiet` and `check`.
7. A second `sync` gives no diff; `check --strict` passes; `disable mcpgram` removes the server from
   every file and leaves other servers in place.
8. A project that does not enable the pack gets no MCPgram entry anywhere (the template included).
9. An existing fixture with a `${NAME}` header keeps its Claude Code output byte for byte.

## 7. Acceptance

- `npm test` and `npm run lint` pass.
- The translation table of 3.2 is filled, each row with its source page; rows that could not be
  confirmed are listed in the implementer's report with the manual step.
- By hand, by the owner, with a real token: in a clean project `add mcpgram`, export the variable,
  open the project in Claude Code, Cursor and Codex; the agent lists the catalog and calls one free
  tool. The token is absent from `git status` output and from every generated file.
- The same project with the variable unset: the agent reports the missing variable instead of
  asking for the token.
- The pack is absent from `template/` and from the default `packs` of `init` and `add`.

## 8. Dependencies

1. **RFC-0006** — the `add` command. Without it the pack is still usable through `enable`.
2. **The address decision on the MCPgram side** (its RFC-0025): which address personal tokens get,
   and the promise to keep the address, the trailing slash, the variable name and the header format
   stable, because they will sit in other people's repositories.

## 9. Out of scope

- MCPgram as a *source* of kit skills (a cloud layer next to the public and private ones).
- Plans, subscriptions and paid tools: decided and enforced on the MCPgram side. The kit knows
  nothing about plans and hides nothing.
- OAuth sign-in flows; only the personal token from the environment is covered.
- Attribution or usage statistics sent by the kit.
- npm publish and version bump.

## 10. Open questions

1. Should the kit's README mention MCPgram beyond one row in the pack table?
2. Does the skill need an English version, given that the service plans to go international?
3. Neutrality: the kit is open source and the service is commercial and belongs to the same author.
   Is a plain statement of that in the pack description and README enough?
4. Should the general `${NAME}` translation of 3.2 be split into its own RFC and released first,
   since it fixes Codex for every remote server?
5. Is the pack name `mcpgram`, or a neutral one (`cloud-tools`) with MCPgram as the default address?
- Region: default address and wording once `mcpgram.io` launches; should `add mcpgram` take a
  `--region ru|global` option or leave the choice to `vars.mcpgram_url`? Are tokens shared between
  the regional services?

## 11. Implementation notes (2.0.1)

1. **Where the pack lives.** `preset-ru/packs/mcpgram/`: `pack.json`, `mcp/mcpgram.json`,
   `skills/mcpgram/SKILL.md` (`metadata.version: "1.0.0"`). There is no English original, so the
   pack is locale-only: without `"locale": "ru"` it is not listed and `add mcpgram` stops with
   `"mcpgram" exists only in locale "ru"`. It is in no template and is never enabled by default.
2. **The address is the published one, not the one of section 2.1.** The owner asked to take every
   connection fact from the MCPgram project. Its public agent documentation
   (`https://mcpgram.ru/docs/agents.md`, description version `ru-2026-12-20.rfc0094.1`) and the Auth
   manifest (`https://mcpgram.ru/auth/?format=json`, `personal_token.source.url`) give
   `https://mcpgram.ru/mcp/planner/` for a personal token and say that the unified address will
   appear there when it opens. So `vars.mcpgram_url` defaults to `https://mcpgram.ru/mcp/planner/`,
   not to `https://mcpgram.ru/core/`. A project switches with `"vars": { "mcpgram_url": "…" }`.
   The question is recorded as H-01 in ASK-HUMAN-0011.
3. **The server is named `mcpgram`**, as in the published client templates.
4. **Variable syntax per tool (section 3.2).** The pack writes the canonical
   `"Authorization": "Bearer ${MCPGRAM_TOKEN}"`. Claude Code gets it as written plus
   `"type": "http"`; Cursor gets `Bearer ${env:MCPGRAM_TOKEN}` — the engine now rewrites `${NAME}`
   to `${env:NAME}` in the headers of URL servers for `.cursor/mcp.json` (before 2.0.1 the value was
   copied as written and Cursor would have sent the literal text); Codex gets
   `bearer_token_env_var = "MCPGRAM_TOKEN"` (2.0.0). Copilot, OpenCode, Kimi Code, Hermes and
   OpenClaw still get the headers as written: their variable syntax was not verified, see H-04.
5. **A stale `.mcp.json` is removed.** A public `.mcp.json` sits at the project root, outside every
   manifest, and stayed behind after the last MCP pack was disabled. `sync` now removes it when it
   carries the kit's marker and nothing generates it; a file without the marker is never touched.
6. **The skill is a procedure, not a copy of the documentation.** It tells the agent to read
   `https://mcpgram.ru/docs/agents.md` first and to follow it where the two differ; it holds the
   token rules, the steps (explain, the user issues the token, connect, verify, use), the
   hand-written client configs for an install without the kit, and the refusal table. It names only
   the tools found in the published documentation: the Planner tools, `core_search_tools` and
   `core_call_tool`. `core_get_catalog`, `core_list_services`, `core_get_skill` and
   `core_get_agent_playbook` of section 2.1 are not published and are not in the skill (H-02).
7. **No prices and no promises.** The skill says the service is free now and that content kept in
   the cloud, paid content included when it exists, reaches the agent from the cloud by the user's
   token and not through a kit update.
8. **The English edition says nothing about the service**: no pack, no skill, no README or guide
   text. The repository map in `AGENTS.md` names the pack folder; decision records name the service.
9. **Tests.** `the mcpgram pack exists only in the Russian edition and writes the server without a
   token value` (all of: refusal in English, output for Claude Code, Cursor, Codex, OpenCode and
   OpenClaw, no token-shaped text, the `mcpgram_url` variable, removal) and `Cursor gets environment
   variables in the headers of a URL MCP server as ${env:NAME}`.
10. **Not done.** No request was sent to the service with a token: the connection itself, the
    Cursor and Codex records (MCPgram marks them as composed from those tools' documentation) and
    the first read-only task are unverified. The `doctor` idea and the global service stay out.
11. **Core is the entry point (owner, 2026-12-28, the same release).** Notes 2 and 6 above are
    superseded. The owner: the Planner is "one of the MCP tools; we need an instruction that leads
    to connecting the whole mcpgram.ru service", and about the Core tools: "others will appear
    later; it is important to teach the agent to go to Core and look for skills".
    - `vars.mcpgram_url` defaults to `https://mcpgram.ru/core/`; the Planner is named in the skill
      only as one of the services.
    - The skill is rebuilt around Core: look at what the server lists in the session, search
      (`core_search_tools`), call directly or through `core_call_tool`, get the skill of a service
      from the cloud (`core_list_services` / `core_get_catalog` → `core_get_skill`, plus
      `core_get_agent_playbook`) and follow it as third-party text of the same trust as a kit
      update. The agent does not rely on a list from the file: tools that appear later are used by
      their own description. A refusal about access or a subscription is passed on in the
      service's words; no prices.
    - Registration is one sentence and the link to the account page.
    - **What the Core source code does today** (read on 2026-12-28, Core 1.11.1, files
      `core/src/server.ts`, `core/src/lib/agentSource/personalMcp.ts`, `publication.ts`,
      `core/src/lib/tools.ts`, shared `agent-access/src/connection.ts` and `manifest.ts`; nothing
      was sent to the live service):
      - address `https://mcpgram.ru/core/`, Streamable HTTP, protocol `2025-06-18`, JSON-RPC
        batches refused; a session (`Mcp-Session-Id`) is bound to the token;
      - a Bearer that starts with `mcpgram_agent_` always goes to the personal-token branch
        ("permanent since Core 1.10.0", no flag); Auth resolves the token on every request;
        anything else is the earlier JWT/OAuth path;
      - `tools/list` for a personal token is paginated (50 per page, `nextCursor`) and starts
        with six navigation tools in this order: `core_search_tools`, `core_call_tool`,
        `core_list_services`, `core_get_catalog`, `core_get_skill`, `core_get_agent_playbook`;
        then the published tools of the service packs that the token may call;
      - `core_search_tools` takes `query`, `pack`, `cursor` and returns
        `{ tools: [{ name, pack, description, inputSchema, class, execution, requires, resultKind,
        available, reason?, docs_url?, nextStep }], nextCursor?, catalogVersion }`, 20 per page;
        `core_call_tool` takes `name` and `arguments`, calls pack tools only (not `core_*`);
      - `core_get_skill` takes `service` and `known_version` and returns
        `{ service, kind, skill, up_to_date, files: [{ path: "SKILL.md", mimeType, content }] }`;
      - access: a token whose reach is not the whole platform may call the navigation tools and
        the Planner pack; other packs answer `REACH_REQUIRED`; a tool that is not `read` needs
        write scope (`INSUFFICIENT_SCOPE`); some need the owner (`CONFIRMATION_REQUIRED`) or are
        closed (`ACCESS_DENIED`);
      - the feedback tools (`core_submit_feedback` and others) are in the JWT/OAuth tool set and
        are not among the navigation tools of the personal-token branch.
    - **Where this differs from the published documentation.** The connection description
      shared by Auth, Core and the site (`REGION_CONNECTIONS.ru.route`) is still `direct`: a new
      setup is told to use the Planner address, and Core becomes the recommended address "only
      after a real Planner call through Core is checked in production". The published agent
      pages name `core_search_tools` and `core_call_tool` only. So the default of the pack is
      ahead of what the service recommends in public. The skill has a section for the case when
      Core refuses: read `personal_token.source.url` of `https://mcpgram.ru/auth/?format=json`
      and, with the user's consent, switch the address. Recorded as H-01 and H-08 in
      ASK-HUMAN-0011.
    - Test: the generation test expects the Core address, checks that a project can still set
      another one, and that the skill names the six navigation tools and has no client record
      with a service address.
