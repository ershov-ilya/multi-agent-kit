# Two packages, npx and versions

Moved here from the README in 2.0.0. For agents the same rules are in [AGENTS.md](../AGENTS.md).

## Two commands, two jobs

This repository publishes **two npm packages**. They are easy to confuse:

| | `npx create-multi-agent-project my-app` | `npx multi-agent-kit <command>` |
|---|---|---|
| What it is | a one-time project generator (like `create-react-app`) | the tool itself |
| When | once, when a project is born | every day, inside an existing project |
| What it does | creates the `my-app` folder from the template, adds `multi-agent-kit` to `devDependencies`, installs it, generates agent files | `sync`, `check`, `list`, `enable`, `adopt`, `delete`, … |
| Afterwards | not needed any more | stays in the project as a dev dependency |

The generator is a thin wrapper: `npx create-multi-agent-project my-app` does the same as
`npx -y multi-agent-kit create my-app --install`. `npm create multi-agent-project my-app` is another
spelling of the same thing.

### Where npx gets the code, and which version

`npx <package>` looks for the package in this order and runs the first match:

1. the current project's `node_modules` (a dev dependency);
2. a global install (`npm i -g`);
3. npx's own cache (`~/.npm/_npx/`) from earlier runs;
4. the npm registry: it downloads the package into the cache, asking "Ok to proceed?" first.

What this means in practice:

| You write | You get |
|-----------|---------|
| `npx multi-agent-kit sync` in a project with the dev dependency | the version pinned in that project's `package.json` — the same for the whole team |
| `npx -y multi-agent-kit sync` in a folder without `package.json` | whatever npx finds in its cache, or the latest from npm; `-y` skips the question |
| `npx -y multi-agent-kit@latest sync` | always the newest release |
| `npx -y multi-agent-kit@2 sync` | the newest 2.x: fresh fixes, no surprise major upgrade |
| `npx -y github:ershov-ilya/multi-agent-kit#v2.0.0 sync` | straight from GitHub at a tag, no npm involved |

Your local clone of this repository is **never** used by npx on its own. To work on the kit itself,
either run `node ~/code/multi-agent-kit/bin/multi-agent-kit.mjs <command>`, or `npm link` once in the
clone, or point the source at it in `multi-agent-kit.json`:
`{ "package": "multi-agent-kit", "path": "~/code/multi-agent-kit" }`.
