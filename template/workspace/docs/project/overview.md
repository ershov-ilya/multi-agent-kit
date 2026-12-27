# Overview

{{project.name}} is a monorepo. Orchestration is in `workspace/`, the client in `web/`, the domain logic in `engine/`.
One git for all three roots.

There is no application yet. The client stack, the way the engine is called and the deployment host are recorded by an ADR before any code.

Directory boundaries — [ADR-0001](../decisions/0001-ADR-platform-workspace.md).
