# Project documents — STRATEGY, BRD, TASK, ASK-HUMAN, FEEDBACK, TESTS, RFC, ADR and OPS

The settings are kept in the `decisions` section of `multi-agent-kit.json`. The documents directory is `{{mak.decisions}}`.
Do not write secrets into documents and do not carry over another project's infrastructure.

## How to choose a document

To the questions "How do I use Decisions?", "Where do I write requirements?" or "Do I need an ADR?",
answer without creating or changing files. Name the simplest suitable option, explain
the choice on the user's example and say under what condition another document will be needed.
If the question is general, show this cheat sheet. Keeping every document type is not required.

| Question | Document | What to keep |
|---|---|---|
| Where are we taking the project? | STRATEGY | The course and priorities on a theme |
| What result does the business expect? | BRD | For whom, why, shared scenarios, rules and acceptance criteria |
| What to do and how to verify it? | TASK | One executable brief, its boundaries and checks |
| What does the human still have to decide or do? | ASK-HUMAN | Questions from the chat, manual steps, consequences, answers and checks |
| What did a check of the finished feature show, and what to do about it? | FEEDBACK | Observations by round, severity, a decision on every item and a link to the follow-up |
| What must keep working after later changes? | TESTS | Scenarios, automated tests, how they are run and the gaps in coverage |
| Which variant of the change to choose? | RFC | The proposal, alternatives, trade-offs and acceptance criteria |
| What will constrain future development and why? | ADR | The architectural choice, the reasons and the consequences |
| What did we learn during implementation? | OPS | Experience, checks and pitfalls |

A simple fix can be done from a message. To hand the work over or continue it in another
session, a TASK is enough. Before the work, check the related requirements and the accepted ADRs.
An approved RFC with clear acceptance criteria can be implemented directly. Create a TASK
if the work has to be split or tracked separately. Refer to the source documents
instead of copying the requirements. There is no mandatory chain of documents.

**Functional requirements.** For a single change, describe in the TASK the user's actions,
the system's reaction, the errors and the checks. Keep the scenarios and rules shared by several tasks
in a BRD. A separate FSD is not required here. For example, the BRD allows a refund before shipment
and forbids a second payout. The TASK describes the refund button, the waiting state, the result,
the error and the double-tap check. An ADR is appropriate if a way of handling repeated requests
is chosen that is common to all payments.

## BRD and TASK

- A BRD (Business Requirements Document) keeps the requirements that matter after the release too.
  State the business goal, the users, the boundaries, the scenarios, the exceptions and a measurable result.
  The statuses are `draft`, `approved`, `deprecated`. Finishing a task does not cancel the requirements.
- A TASK records a specific result, what is part of the work and what stays outside it,
  links to the related documents and verifiable acceptance criteria. The statuses are `todo`,
  `in_progress`, `done`, `cancelled`. Before `done`, check the criteria and record the result.

## ASK-HUMAN — the human's questions and actions

While working on an assignment, **say in the chat and at the same time record in ASK-HUMAN** every question,
every request for a manual action and every recommendation that needs the human's decision.
Do not put the record off until the end of the task. If the answer came at once, keep both the question and the answer.
When writing is forbidden, or in a plain consultation without an assignment, keep to the chat. If the record
failed, say so and show the text of the item. Do not record secrets, access codes,
personal data or raw logs. For access, state only the action and a safe check.

**One brief — one journal.** Before the work, find it by the `related` link, the number,
the topic and the phase. Different tasks may have the same number. Keep `NNNN-ASK-HUMAN-scope-topic.md`
next to the source TASK, TASKS, the RFC being executed or the BRD. Use its number, scope and topic.
If there is a task, use it even when the BRD number differs. When working from the chat without a number,
start a standalone journal under the rules of the series, and only when a request to the human has arisen.
One lead agent records the items of all executors. A subagent passes it the question with the context.
Reread the file before adding. Append clarifications and repeats to the history of the same item.

**One item — one heading** of the form `## H-01 [open] Confirm the sender address`.
The next item gets H-02 and so on. Keep the ID, change the status in the heading. Under it, state:

- what was found, why the human is needed, links to the source document, ADR, OPS or a check;
- the question itself or the specific steps, the options, a recommendation and the condition of readiness;
- what depends on the answer, what is blocked, whether a release is possible, the deadline or the condition for coming back;
- what will happen in production without it, for whom, the symptoms, where and how to check the link
  to the skipped step. Separate a forecast from an observation. If there is no impact or it is unknown, say so;
- in `### History`, add with a date the original request, every answer, a change of the decision, an action
  and the result of a check. Keep the earlier entries. Reflect agreed decisions in the source documents too.

`open` — waiting for an answer, execution or confirmation. `deferred` — put off; state until which
event or date. Both statuses stay in the list. `answered` closes a question when an answer
is enough. `done` means an action carried out with a confirmation; state the source and what was checked.
If the human only promised to do the step, leave it open. `declined` — an explicit refusal
with the reason and the consequences. `cancelled` — the need has gone; record why.
Silence, the completion of a TASK and a deployment close nothing. If the problem comes back, reopen
the item with the date and the reason. Before handing the work over and before a release, show what is not closed, with links.

**Check of forgotten actions.** On the request "what did I forget to do?", check without writing all
ASK-HUMAN journals of the project, including earlier phases and closed tasks. `{{mak.cli}} decisions pending`
reads the configured directory and its subfolders. Separately find the journals in the other series
and subprojects. If the CLI is an old version, read the Markdown directly. Verify the items against the history:
list release blockers and production risks first, then the other open, overdue,
deferred and unclear items. Give a link with the ID, the date, the expected action, the consequences and the check.
Flag the directories that were not checked. When diagnosing an incident, also check the refusals and the closed items
by symptom and date. Do not treat the absence of an answer as proof of the cause of a failure.

## FEEDBACK — feedback on the implementation

FEEDBACK is a journal of observations about a feature that is already implemented: it was checked by hand,
by an agent, on users or in production, and remarks were collected. Start it when there is more than one remark
or when later briefs will have to refer to them. One remark fixed at once
is enough to note in the source brief.

**The number is the brief's, not a new one.** FEEDBACK does not take the next number of the series. It gets
the number, the scope and the topic of **the implemented brief with the highest number** (a TASK, an executable RFC
or a BRD) that describes the behaviour the feedback is about. If the behaviour was changed several times,
that is the last of those briefs. If the feedback concerns several briefs, keep the journal
at the last one and list the others in `related`. Do not rewrite the source brief after the fact.

**One brief — one journal**, `NNNN-FEEDBACK-scope-topic.md`. Add a new round of checks
to the same file: add a row to the "Rounds" table with the date, the source (manual check,
tester agent, user, production) and the build or commit, then the new items.

**One item — one heading** of the form `## F-01 [open] The "Pay" button stays disabled after an error`.
The numbering F-01, F-02 and so on runs through the file; do not reuse numbers. Keep the ID, change
the status in the heading. Under the heading, state:

- the round in which the item was recorded;
- what was observed: the steps, the environment, the data and the result. Separate an observation from a guess about the cause;
- what was expected and where it is written: a requirement, an acceptance criterion or a TESTS scenario. If nowhere,
  say so: then the item is a new requirement, not a defect;
- the severity: blocker, important, desirable or note;
- the decision: what is done about it and why;
- the follow-up: a link to the TASK or RFC that takes the item, or a fix within the source brief;
- in `### History` — with a date, the record, the decision, the link to the follow-up and the result of the re-check.

`open` — recorded, no decision yet. `accepted` — taken into work; the item has a link to the follow-up.
`done` — the follow-up is finished and a re-check confirmed it; state what was checked.
`rejected` — will not be done; record the reason. `duplicate` — a repeat; name the item or the document.
`open` and `accepted` stay in the list of what is not closed. The completion of the source brief, a deployment
and silence close nothing. If the problem comes back, reopen the item with the date and the reason.

**A follow-up on feedback** is an ordinary TASK with a new number. In its `related`, name the journal; in the text,
the items it closes, for example `0042-FEEDBACK-web-refunds.md`, items F-02 and F-05.
One brief may close several items. A small fix may be made within
the source brief: record that under "Follow-up". Refer to an item as "FEEDBACK-0042 F-02"
or with a link to the heading in the file.

**How it differs from the neighbouring documents.** ASK-HUMAN holds questions and manual steps without which the work
will not go on or will not be released. TESTS is the coverage plan: scenarios and automated tests for the criteria.
Record a defect found by a check in FEEDBACK, and add the regression scenario for it to TESTS.
OPS is the experience of implementation and the traps for the next developers. FEEDBACK is what was seen in the finished
feature and what was decided to do about it.

`{{mak.cli}} decisions pending` prints the unclosed FEEDBACK items together with the ASK-HUMAN items.

## TESTS

TESTS is the updatable coverage plan of a feature. When designing, changing behaviour or analysing
a bug, find the TESTS in force on the topic and extend it. If there is none, create it when planning
coverage or fixing a bug. One file may protect behaviour from several tasks.
Link it to the requirements, the tasks or the description of the error, if they exist.

**For a feature**, link every acceptance criterion to an observable result. Check the main path,
the boundaries, the errors, the repeat and the cancellation of an action. First find the existing tests. For every
scenario, state the initial state, the data, the action, the expectation, the level, the path and the name of the automated test.
Together with the implementation, add the missing automated tests to the project's standard suite and run them
automatically on changes in CI, where it is set up.

**For every bug fix**, add or strengthen an automated regression test. First reproduce
the defect and make sure the test fails precisely because of it. After the fix, run the same test
and the related checks. Record both results. If the bug came back, find out which scenario
was missed or why the earlier check did not catch it, including a skipped run in CI.
If reproduction or automation is unavailable, state the reason and the steps of a manual check.
Note separately which run was not done.

**Level and repeatability.** Check rules with unit tests, the interaction of components with
integration tests, gestures and critical user paths through the UI in the target environment.
Isolate the data, control time and external responses, wait for an observable state instead of
fixed pauses. Repeat the run from a clean state, rule out dependence on the order of tests.
State the command and the place of the automatic run.

An example for a carousel of three cards. On a touch screen, open the second card, swipe
left and check that the third one is visible and the indicator changed by exactly one step.
Check the reverse swipe and vertical scrolling. Calling the handler directly will miss
the error in which another element intercepts the touch.

The status of a scenario is `planned` before automation, `partial` when the check is incomplete, `covered`
after a successful reproducible run of an automated test from the standard suite.
The status of the file is `planned` for a plan, `partial` when there are gaps, `covered` only when
all current scenarios are covered. When adding a scenario or a regression, review the status.
A manual check does not give `covered`.

**Outdated behaviour — `deprecated`.** If a requirement is cancelled or replaced, keep
the scenario row with the status `deprecated`, state the reason and a link to the replacement, if there is one.
When assessing coverage, count only the current scenarios. If the whole plan is outdated, set
`status: deprecated` in the YAML, keep the file and its number. For the new behaviour, create or
extend the TESTS in force. After the index is updated, outdated plans are shown separately.

If the carousel was rewritten and the swipe still has to work, update the automated test.
If under the new requirements the swipe was replaced with buttons, mark the swipe scenario `deprecated`
and add checks of the buttons. A failing test alone is no reason to write a scenario off.
The index reads the file status from the YAML. Changing the status does not start or disable automated tests.

## The RFC, ADR and OPS process

- An RFC (Request for Comments) is for discussion. The statuses are `draft`, `approved`,
  `implemented`, `rejected`. After an approved RFC is implemented, set `implemented`,
  even if a separate ADR was not needed.
- An ADR (Architecture Decision Record) goes from a proposal, `proposed`, to an accepted
  decision, `accepted`. A replaced decision gets `superseded`, one no longer in force — `deprecated`.
  The progress of implementation is shown by a separate field, `implementation`, with the values `pending`, `in_progress`, `done`.
- OPS holds implementation experience, checks and pitfalls. Extend it as the work goes on.
  State the source in `related`, and the related ADR in `related_adr`, if there is one.
  Experience can be recorded before an ADR appears too.

Before creating an ADR, ask the question "What must a developer remember about how the system is built
six months after the task is closed, and why?". If the existing decisions are enough,
refer to them. The mere fact that a task was done does not require a new ADR.

Check whether `{{mak.decisions}}` has strategies in force (`status: active`).
If there are none, write the ADR as usual. If there are, read them and verify the decision against the goals
and priorities on the affected themes. In the "Context" of the ADR, explain how the decision supports
these goals. If there is a contradiction, describe it explicitly and bring it up for discussion before the ADR is accepted.

Only an accepted ADR in force sets architectural constraints. When a decision changes,
create a new ADR with a `supersedes` link. After it is accepted, update the status of the old one
and its link to the replacement. In an accepted ADR, typos, links and implementation
metadata may be corrected. Add clarifications that keep the meaning of the decision with a date and a link to the task.
Link verifiable constraints to TESTS scenarios and automated tests.
The historical ADR status `done` reads as `accepted`
with the implementation `done`. Such documents need not be rewritten for the sake of the format.

## Creation and the index

For `NNNN-{BRD,TASK,ASK-HUMAN,FEEDBACK,TESTS,RFC,ADR,OPS}-scope-topic.md`, run
`{{mak.cli}} decisions create TYPE <scope> <topic>`. The allowed values of `scope` are {{mak.scopes}}.
For `topic`, use lowercase Latin letters and digits, separate words with hyphens.
For a standalone document, the command takes the next number of the shared series of numbered documents.

**Documents on a task or an RFC.** For design use `adr-agent`, for implementation
and checks — `dev-agent`. For new ADR and OPS documents, keep the number of the primary TASK or RFC.
If there is a TESTS in force on the topic, extend it under its earlier number. Link a new TESTS
to the same source. For all three types, add `--from` and the exact file name from this directory, without a path.
`NNNN-TASK-…md` and `NNNN-RFC-…md` are supported, as well as `TASK-NNNN.md`,
`TASKS-NNNN.md` and `RFC-NNNN.md` with an optional hyphenated topic suffix.

For example, for `0042-TASK-web-refunds.md` the command
`{{mak.cli}} decisions create ADR web refunds --from 0042-TASK-web-refunds.md`
creates `0042-ADR-web-refunds.md` even when documents with larger numbers exist.
Before writing, check the topic, the existing decisions and the project's indexing rules.

- For a journal on a brief, run
  `{{mak.cli}} decisions create ASK-HUMAN web refunds --from 0042-TASK-web-refunds.md`.
  Substitute the exact name, scope and topic. For ASK-HUMAN, a BRD source is allowed too.
  If the command is unavailable, create the missing file by hand in the format above, with `related`
  in the YAML. Extend an existing journal in place. The number of open items in the automatic
  index is computed from the headings. With a manual index, update it under the project's rules.
- For feedback on an implemented brief, run
  `{{mak.cli}} decisions create FEEDBACK web refunds --from 0042-TASK-web-refunds.md`.
  The scope and the topic must match the brief, and `--from` is required: without it the command
  refuses, because FEEDBACK does not take a new number. The source is a TASK, an RFC or a BRD.
  If a journal for this brief already exists, the command names it: add the round to it.
- A new ADR gets `proposed` by default. If the decision is already accepted, add
  `--status accepted`. An agent's own proposal stays a proposal.
- For experience on the same task, run
  `{{mak.cli}} decisions create OPS web refunds --from 0042-TASK-web-refunds.md`.
  The command will write the source into `related`. For an ADR with the same number, scope and topic
  it will add `related_adr`. Check the relation and complete it by hand if the ADR appeared later
  or its topic differs.
- If the source is the ADR itself, use `{{mak.cli}} decisions create OPS <scope> <topic> --adr 0001`
  with its number, scope and topic. Choose one linking parameter, `--adr` or `--from`.

The `create` and `index` commands overwrite the automatic index in the configured directory.
If it is kept by hand, follow the local rules for creating files and updating the registry.
For an automatic index, run `{{mak.cli}} decisions index` after filling in a document or changing a status.
`ACTIVE.md` is built automatically. It has separate sections for business requirements,
test coverage, open and closed tasks. `0000-plan.md` is an optional plan.

## STRATEGY

STRATEGY is optional. A project may keep only ADRs. Create a strategy file only
on the user's explicit request to describe a strategy. When initialising a project and when creating
an ADR, do not add a strategy file or an empty template automatically.

Every strategy sets the direction of the project's development on one theme. Describe what the project is aiming for,
why this course was chosen and which priorities will help choose between variants of decisions.
Record specific decisions in ADRs. Several strategies on different themes may be in force at the same time.

Create the files in `{{mak.decisions}}` without a number, a version or a `scope`. In place of `<theme>`, give
a short name of the theme, for example `product-growth`. The `decisions create` command and the
`ACTIVE.md` index cover only numbered documents.

Start every file with a YAML header. The `created` field holds the date the file was created and is kept
when the status changes. Only strategies with the status `active` serve as a guide for new ADRs.

**A strategy in force** — `STRATEGY-<theme>.md`.

```yaml
---
status: active
created: 2026-01-15
---
```

**An archived strategy** — `STRATEGY.archive-<theme>.md`. In `deprecated_at`, give the date
when the strategy stopped being in force.

```yaml
---
status: deprecated
created: 2025-06-10
deprecated_at: 2026-01-15
---
```

**An alternative strategy** — `STRATEGY.alternative-<theme>.md`. In `activation`, describe
a verifiable condition for switching to this course.

```yaml
---
status: waiting
created: 2026-02-01
activation: "The share of corporate customers exceeds 50% for two quarters in a row."
---
```

When the course changes, act in order.

1. If you are switching to an alternative, first make sure the `activation` condition is met.
2. For every strategy being replaced, rename the file to the archived name, set `deprecated`
   and fill in `deprecated_at`. If the name is taken, refine the theme from the content of the earlier strategy,
   keeping the existing archive.
3. Create a strategy in force, or rename the alternative's file to `STRATEGY-<theme>.md`
   and change `waiting` to `active`.

A change of strategy does not by itself cancel accepted ADRs.
