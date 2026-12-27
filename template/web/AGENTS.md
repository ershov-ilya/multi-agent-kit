# web — {{project.name}}

The client root. Screens and client state — this directory is their source of truth.
`web-subagent` works here.

## Zone

- Displaying the state that `engine/` has calculated.
- External contract of the client: `docs/expose/`.
- How the screens are organised: `docs/project/`.
- Prototype and design system, if any: `raw/`.

## Boundaries

- Do not duplicate domain rules. Their source is `engine/`.
- Orchestration and deployment live in `workspace/`.

## Stack

Not chosen. Until there is an ADR, do not install a package or a framework.
