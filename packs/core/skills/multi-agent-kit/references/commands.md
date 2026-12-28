# multi-agent-kit commands

`<cli>` is the command in the `cli` key of `multi-agent-kit.json` (for example `npx multi-agent-kit`
or `npx -y multi-agent-kit@2`). If the project's `package.json` has the scripts `agents:sync`,
`agents:check`, `agents:update`, use them. `<cli> --help` prints the full list with flags.

## Every day

| Situation | Command |
|---|---|
| A source changed (a skill in a kit or in the project's folder) | `<cli> sync` |
| Fresh team and personal kits and external skills are needed | `<cli> sync --update` |
| Before a commit and in CI | `<cli> check --strict` |
| What is available and what is enabled | `<cli> list --long` (`--json` to parse) |
| Enable a pack or a skill | `<cli> add <name>…` or `<cli> enable <name>…` |
| Disable | `<cli> remove <name>…` or `<cli> disable <name>…` |
| Change the language | `<cli> locale ru`, `<cli> locale en`, `<cli> locale none` |
| Regenerate on every change | `<cli> watch` |
| Git hooks: check before a commit, `sync` after a merge | `<cli> hooks install` / `hooks uninstall` |

## Edits and moves

| Situation | Command |
|---|---|
| The user edited a generated file | `<cli> adopt <file>`, then `sync` |
| A skill, agent or rule was created by hand in a tool folder | `<cli> adopt --new` (into the project's folder) or `adopt --new --to <source:pack>` — ask the user before writing into a shared kit |
| The project has hand-made copies equal to their source | `<cli> sync --take-over` |
| Remove an item everywhere | `<cli> delete <name>` shows the plan; `--yes` only after the user agrees |

## Projects and kits

| Situation | Command |
|---|---|
| A config in an existing project | `<cli> init` (`--locale ru` for the Russian edition) |
| A new project from the template | `<cli> create <dir> [--install] [--locale ru]` |
| A scaffold of a team or personal kit | `<cli> new-kit <dir> [--public]` |
| Check the packs of your own kit | `<cli> lint [dir]` |

## Decision records

| Situation | Command |
|---|---|
| A new document | `<cli> decisions create <ASK-HUMAN\|BRD\|FEEDBACK\|TASK\|RFC\|ADR\|OPS\|TESTS> <scope> <topic>` |
| Rebuild the index | `<cli> decisions index` |
| Open questions and manual steps | `<cli> decisions pending` |

## Rules

- Do not run `create` or `create-multi-agent-project` in an existing project: they create a new
  folder.
- In a folder without `package.json` always pass `-y` and a version range (`@2`): an agent cannot
  answer npx's question.
- An install command with `--targets cursor,claude,codex` chooses the tools when they could not be
  detected from the project's folders.
- Do not write secrets, tokens or credential values into sources or into `vars`.
