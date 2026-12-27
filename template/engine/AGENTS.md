# engine — {{project.name}}

Domain logic. This directory is the source of truth for rules and calculations. `engine-subagent` works here.

## Zone

- Domain rules and calculations, without screens.
- External contract: `docs/expose/`.
- How the code is organised: `docs/project/`.

## Boundaries

- HTTP and UI are not part of this zone until a separate ADR extends it.
- The client in `web/` shows the result but does not recalculate the rules.

## Stack

Not chosen. The language, the build and the package manager are recorded by an ADR together with the first code.
