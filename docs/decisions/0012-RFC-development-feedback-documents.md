---
title: feedback-documents
status: implemented
created: 2026-12-28
implementation: done in 2.0.1
---

# RFC-0012: FEEDBACK, a document for feedback on an implemented request

This document is self-contained: the owner's requirement, the decision, the alternatives, what
changed and how it is tested.

## 1. Requirement

Stated by the owner on 2026-12-28 (translated):

> I want a new file type in the decisions skill, `NNNN-FEEDBACK.md`. The reason: very often I test
> an implemented feature by hand or with agents, collect feedback, and make further changes on its
> basis. All the feedback items about the current implementation must be describable in such a
> file. The number must be taken from the last request connected with the described behaviour of
> the feature — feedback is attached to requests written and implemented earlier, it does not take
> the next number. So that these files can then be referred to.

## 2. Decision

### 2.1 Name and number

`NNNN-FEEDBACK-<scope>-<topic>.md`, created only by

```bash
multi-agent-kit decisions create FEEDBACK web refunds --from 0042-TASK-web-refunds.md
```

- The number, the scope and the topic are those of the source request. The source is a TASK, an
  RFC or a BRD (the same set as for ASK-HUMAN), in the kit's naming or in the legacy
  `TASK-NNNN.md` / `TASKS-NNNN.md` / `RFC-NNNN.md`.
- Without `--from` the command fails and says that FEEDBACK takes no new number. A scope or topic
  different from the source's fails too: the pair "request — its feedback" is found by the file
  name alone. (A legacy source name carries no scope and topic, so nothing is compared there.)
- Which request: **the last implemented one that describes the behaviour the feedback is about**.
  If the behaviour was changed several times, that is the request with the highest number among
  them. Feedback that concerns several requests is kept at the last one, the others are listed in
  `related`. This rule is for the agent and the person; the engine does not guess the request.
- The next free number of the series is not consumed.

### 2.2 One journal per request, rounds inside

A second `create` for the same request reports the existing file and creates nothing, as
ASK-HUMAN does. Every new check — by hand, by a tester agent, from users, from production — is a
row in the "Rounds" table (date, source, build or commit, items) and new items in the same file.

### 2.3 Items

```markdown
## F-01 [open] The "Pay" button stays disabled after an error

- Round — 1.
- Observed — steps, environment and data, what happened.
- Expected — what should have happened and where it is written.
- Severity — blocker, important, desirable or note.
- Decision — what is done about it and why.
- Follow-up — the TASK or RFC that takes it, or a fix within the source request; then the check.

### History

- 2026-12-28 — recorded.
```

- Numbering `F-01`, `F-02`, … runs through the file and is never reused.
- Statuses in the heading: `open` (recorded, no decision) → `accepted` (taken, has a link to the
  follow-up) → `done` (follow-up finished and re-checked); `rejected` (with the reason);
  `duplicate` (with the item or document). `open` and `accepted` are unclosed.
- Severity uses the same four grades as reviews in the kit (`docs/translation-glossary.md`).
- Frontmatter: `title` and `related` with the source request; no `status` — the state of a journal
  is the state of its items, as in ASK-HUMAN.

### 2.4 References and follow-up work

An item is referred to as "FEEDBACK-0042 F-02" or by a link to its heading. Follow-up work is an
ordinary new TASK (a new number) with the journal in `related` and the items it closes named in
the text; one TASK may close several items, and a small fix may stay within the source request.

### 2.5 Index and audit

- `decisions index`: `ACTIVE.md` gets the section "Feedback on the implementation" — the journal
  under the number of its request, with the count of unclosed items.
- `decisions pending` lists unclosed FEEDBACK items next to the ASK-HUMAN ones, one line per item:
  `<file>:<line> F-01 [open] <title>`. The file name carries the type. An item heading with an
  unknown status is printed with the `[review]` mark. Headings that are not items ("Rounds") are
  ignored — unlike ASK-HUMAN, where every second-level heading must be an item.

### 2.6 How it differs from the neighbours

| Document | Holds |
|---|---|
| ASK-HUMAN | questions and manual steps without which the work does not go on or is not released |
| TESTS | the coverage plan: scenarios and automated tests for the criteria |
| OPS | experience of implementation and traps for the next developers |
| FEEDBACK | what was seen in the finished feature and what was decided about each observation |

A defect found by a check goes to FEEDBACK; the regression scenario for it goes to TESTS.

## 3. Alternatives

1. **A new number for every feedback document** — rejected by the owner: the feedback must stand
   next to the request it is about and be found by its number.
2. **Writing feedback into TESTS** — rejected: TESTS is a plan of what is protected and by which
   test; observations with decisions, rejections and duplicates would bury the scenario table.
3. **Writing feedback into ASK-HUMAN** — rejected: its items wait for a person and block a release;
   feedback items are mostly work for an agent, with other statuses and another lifecycle.
4. **A file per round** (`0042-FEEDBACK-…-2`) — rejected: item numbers would repeat, and "one
   request — one journal" would be lost. Rounds are sections of one file.
5. **Guessing the request in the engine** (by topic) — rejected: which request describes the
   behaviour is a judgement; the command takes it explicitly in `--from`.

## 4. Changes

- `src/decisions.mjs`: the type `FEEDBACK`; `--from` is required for it and must match the scope
  and the topic; one journal per request; the index section.
- `src/ask-human.mjs`: the reader of journals knows both kinds (`H-NN` and `F-NN`, their closing
  statuses); `pending` scans both.
- `src/messages.mjs`: the template and the index heading, English and Russian.
- Pack `development`, both editions: the section "FEEDBACK" in `context/decisions.md`, the choice
  table, the creation rules; `dev-workflow` (read the unclosed items before the work, close them
  after the re-check, record remarks from checks), `full-cycle-workflow`, `decision-review`
  (what to check in a FEEDBACK), `/adr`.
- Guide skill `multi-agent-kit`, project templates, `README.md`, `AGENTS.md`,
  `docs/translation-glossary.md`.

No `SKILL.md` changed its meaning beyond a list of type names in the guide skill, which has not
been released yet; its version stays `1.0.0` in both editions.

## 5. Tests

`test/engine.test.mjs`, "FEEDBACK attaches to an implemented request, keeps its number and name,
and lists open items": creation from a TASK inherits the number, the scope and the topic and does
not consume the next number; no `--from`, a different topic and a missing source are errors; a
second `create` makes no second file; `index` shows the journal with the count of unclosed items;
`pending` shows `open`, `accepted` and an unknown status and hides `done`, `rejected`,
`duplicate` and the "Rounds" heading; the Russian locale gives the Russian template; a BRD is a
valid source.

## 6. Not done

- No command to change the status of an item: as in ASK-HUMAN, the heading is edited by hand or by
  the agent.
- `pending` has no filter by type; the file name tells the kind.
