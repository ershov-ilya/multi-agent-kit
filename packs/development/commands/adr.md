---
description: Runs the adr-agent work of designing an ADR and TESTS. Explains how to use Decisions and choose between TASK, BRD, TESTS, RFC, ADR, OPS and STRATEGY. Maintains ASK-HUMAN and finds forgotten questions and manual actions. Use for questions about stating a task, functional requirements, test coverage, regressions and architecture decisions, and for writing project documents.
---

# Choosing and writing project documents

Read the [Decisions rules](../context/decisions.md). The project directory is `{{mak.decisions}}`.

## If the user is asking for advice

Answer without writing files and without running the creation or indexing commands. For a general question,
show the cheat sheet from the rules. For a specific case, recommend the minimal set of documents,
explain why and give an example on the user's material. If a message or
an already approved RFC is enough, say so.

- "Where do I write the brief?" — a TASK for an executable change. A BRD is needed when several
  tasks rely on shared business rules. Distribute functional requirements by the same criterion.
- "How do I protect against a repeated bug?" — TESTS links scenarios to automated tests.
  Show on an example what must fail before the fix and pass after it. For a broken
  swipe, check the gesture through the UI and the visible switching of cards.
- "What do I do with outdated tests?" — when a requirement is cancelled, mark the scenario or the whole
  TESTS `deprecated`. If only the code changed, adapt the check of the previous behaviour.
- "Can I give an RFC to an agent?" — yes, if the proposal is approved and it is clear how to verify the result.
  An additional TASK is needed only for separate tracking or decomposition.
- "Do I need an ADR?" — find out which architectural choice the developer must remember in six months
  and why. A decision already made can be given as a link. OPS suits implementation experience.
- "How do I describe the project's course?" — explain the role of the optional STRATEGY and its three states.

## Ask Human

On a request to "check all ASK-HUMAN" or "what is still on me?", apply the check of forgotten actions
from the Decisions rules. Start with `{{mak.cli}} decisions pending`, verify the report against the files of all series.
Do not change statuses while reading. When an answer arrives during the work, find the item by source and ID,
extend the history and check whether a manual action remains. If it is ambiguous, clarify the item.

## If a decision has to be designed

In this chat, work as `adr-agent` under the [ADR design workflow](../context/adr-workflow.md).
Prepare the brief for the developer and the regression plan. Study the source documents, the code and the design.
For an ADR and a new TESTS on a task or an RFC, keep the number through `--from` under the Decisions rules.
Extend the TESTS in force on the topic. Do not start a separate process for the design itself
and do not change product code. Do the threat check from section 6 of the workflow: `security-agent` is called as a subagent.

## If the user asks to write another document or record a ready decision

1. Check the related documents. Before an ADR, take the strategies in force into account. On an explicit request
   to describe a strategy, follow the STRATEGY section of the rules and create a file without a number.
2. For a coverage or regression plan, first look for a TESTS in force on the topic. Extend the existing
   file or create a new one. Separate the planned scenarios from the ones really verified.
   With an automatic index, run `{{mak.cli}} decisions create TYPE <scope> <topic>` to create a numbered document.
   For a new ADR, OPS, ASK-HUMAN, FEEDBACK or TESTS on a task or an RFC, add `--from <file-name>`.
   For an ADR that is already accepted, add `--status accepted`; for an OPS on a single ADR,
   give `--adr NNNN` instead of `--from`, with the topic and scope of that ADR.
3. Fill in the sections, state the relations and keep the history of accepted decisions. Do not invent an approval
   or the results of checks. Update the automatic index with `{{mak.cli}} decisions index`.

Report the file paths, what was replaced and what is left open. Do not create a commit without an explicit request.
