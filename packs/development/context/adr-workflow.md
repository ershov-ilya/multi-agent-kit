# From a task to an architecture decision and a regression plan

The result is an ADR from which the change can be implemented, and a TESTS from which it can be verified
now and at the next rework. In a consultation, describe the approach without writing. If only
an ADR is asked for, give the acceptance criteria and a link to the existing checks in the decision itself.

## 1. Restore the context from scratch

1. Determine the project root from the agent instructions and `multi-agent-kit.json`. Read
   the applicable rules in the root and in the affected subprojects. Check the `decisions` section, the
   `{{mak.decisions}}` directory, the allowed scopes, the current phase, the index and the state of the working files.
   In a monorepo, distinguish the shared and the local registries. Choose one canonical directory.
   If there is no configuration, find the existing documents and follow their conventions.
   Do not create a directory from an unfilled template and do not initialise a project for the sake of one ADR.
2. Find the source document by the file, number or topic you were given. Read it in full, then the documents
   from `related`, the links, the index and the neighbouring materials on the topic. Verify the scope and the content.
   A number in the archive, in another phase or in another subproject does not by itself prove a relation.
3. Open the master ADR and the branches you need, if they exist. Start with the latest decisions in force,
   check the replacements, the release constraints, OPS and the strategies with the status `active`, including the shared
   level above the phase. Use an old decision to find out the reasons or the remnants still in force
   in the code. Use the project memory under the local instructions, verify what it says against the primary sources.
4. Trace the real path from the user's action or the API call to the write, the read and the display.
   Check the public contracts, the schemas, the latest migrations, the handlers, the queues, the tests, the build
   commands and CI within the permitted boundaries. If someone else's service is available only by contract, say so.
   Distinguish observations from OPS, the current code, the version in operation and the desired behaviour.
   For an unverified fact, state what has to be checked and where.

| Source | What to carry into the decision |
|---|---|
| BRD | Long-lived business rules, users, exceptions, goals, criterion identifiers. |
| TASK or TASKS | The result of the specific work, priorities, boundaries, dependent tasks and readiness. |
| RFC | The status of the proposal, the chosen options, the remaining trade-offs. Note which points the ADR covers. |
| Design | Links to the prototype, states, transitions, sizes, texts and accessibility. Verify the mockup against the existing components. |
| ADR, OPS | What is already mandatory, what was observed, how to reproduce it, what is still a hypothesis. |
| TESTS | The protected behaviour, the existing scenarios and the gaps, including those of neighbouring functions. |

If the sources disagree, state the specific points and the consequences. Reflect the user's latest explicit
clarification as a requirement for the change. If it changes an accepted decision, prepare
a replacement under the Decisions rules. Do not attribute consent to the owner. Mark a safe technical assumption
in the text. Clarify only what changes the meaning, the rights, compatibility or the risk of data loss.
Do not block independent parts. If there is a local rule about flags, check the choice already made.

## 2. Keep the number of the source work

**First choose the exact file name, then the number.** Use the four digits next to the type in the name,
including leading zeros. Do not take a number from a heading, a date, a link to a dependency or a counter.

| Input | Result in the standard Decisions format |
|---|---|
| `TASKS-0042.md`, `TASK-0042-web-refunds.md` or `0042-TASK-web-refunds.md` | `0042-ADR-web-refunds.md` and, if there is no plan, `0042-TESTS-web-refunds.md` |
| `RFC-0007.md` or `0007-RFC-platform-retries.md` | `0007-ADR-platform-retries.md` and a new `0007-TESTS-platform-retries.md` when there is none in force |
| TASK-0042 refers to the shared BRD-0005 and RFC-0007 | For an assignment on the TASK, take 0042. For a separate decision on the RFC, take 0007. State the other relations as links. |

- An explicitly named primary document determines the number. If several standalone
  tasks or RFCs are given, prepare separate decisions under their numbers, with the shared guarantees in one place
  and links between them. For the parts of one request with a shared number, agree on one decision.
  If it is unclear which of the different numbers is the main one, clarify before writing.
- If only a BRD, an OPS or a topic is given, find the related TASK or RFC. With several candidates,
  check the goal and the relations. For a standalone decision without a source, use the project's numbering
  rules. Do not create a fictitious TASK for the sake of a number. If a specific source document is named and it
  is not found, say so and ask for the path; keep the content you prepared.
- Keep the scope and topic of the source document if they fit. Otherwise take an allowed scope and
  a clear topic of the architecture decision. Check all ADRs with the needed number, including a different suffix.
  Continue a related draft. Keep the meaning of an accepted decision. For a replacement, use
  `supersedes` and a separate free name under the project's rules. Do not rename existing
  documents. On a conflict with mandatory numbering, or when the number is taken by someone else's work,
  return the exact contradiction and the options. Do not silently pick another number.

## 3. Design the change

Write the ADR as a self-contained assignment. In the first part, name the expected result and the source documents;
at the end, give the order of actions and the condition of readiness. Inside, use the three sections below.
For complex dependencies, add a diagram of the data relations or a sequence of interactions.
Clearly separate the proposed tables, interfaces and files from the existing ones.

State what the developer must remember about this decision in six months and which error
each constraint prevents. Compare the applicable options by the same criteria
(correctness, complexity, compatibility, the cost of maintenance and of a rollback). Choose one
and explain what has to be accepted along with it. Remove the sections that do not relate to the change.
If the data or the API stay the same, say so explicitly, with the reason.

### Context

At the start of the ADR, state the goal, the observed problem, the sources, the statuses and the boundaries of the work.
Link the decision to the active strategies. List the affected components, the owners of their data,
the existing mechanisms to reuse and the dependencies. Give relative paths
to the points of change and the names of the key functions or contracts. For a new module, mark the path
as proposed. For several services, show the request flow and the order of rollout.

### The decision as an assignment for the developer

- **Behaviour.** Define the entities, their identity, the allowed states and the transitions.
  For a complex case, make a table "state → event → check → effect → refusal".
  Show on one set of control data what will change on the screen, in the response and in the storage.
  Take into account a repeat, a cancellation, concurrency, a lost response, an old client and recovery.
  For the UI, describe waiting, an empty result, an error, re-entry, an action available
  without a gesture and the preservation of input. Highlight the differences from the prototype.
- **Data and the database.** Go from the current schema to the target one. For every affected table, list
  the changes of fields, the types, nullability, default values, PK, FK, uniqueness, CHECK,
  the indexes for specific queries and the transaction boundaries. Explain ownership, isolation, versions,
  retention periods and deletion. For a computed value, define the source of truth and the way it is calculated.
  State how duplicates and the loss of a concurrent edit are prevented. For another storage,
  describe the equivalent guarantees and its real limitations.
- **Migrations.** Check the runner and the latest version. Propose separate names and the order of migrations
  under the conventions of the storage. The ADR number does not determine the migration version. Describe the check of old
  records, the filling of data and of unknown values, the handling of duplicates, locks, batching,
  a repeat after a failure, the reconciliation of counts and relations. Separate the schema expansion, the update of readers
  and writers, the switch and the removal of the old format. State up to which step a rollback is possible
  and how to keep the new data after it.
- **Contracts.** For every changed API, event or command, state the producer,
  the consumers, the fields and types, the difference between a missing and an empty value, the rights, the errors,
  the versions, idempotency, the delivery order and compatibility. Give minimal examples
  of a success and a refusal. Take into account filtering, pagination, time, limits, repeated reads and the cache where
  they affect the result. State the schemas, documentation and client checks to be updated.
- **Implementation and release.** Break it down into stages with the dependencies, the result and the completion
  criterion of each. Separate the mandatory work from later improvements. State the check
  on a clean project and on an update, the observed metrics, the conditions for stopping and rolling back.
  Give verifiable signs of readiness, including the absence of unwanted side effects.

### Consequences and constraints

Write down separate verifiable rules for future changes. Every rule must have
a reason, a boundary of effect, an enforcement point, a related TESTS scenario and a condition for review.
State which changes will require a new contract version, a migration or a replacement of the ADR.
Separate the mandatory guarantees from the current implementation details. Name the remaining risk and the way
to detect it. Do not promise future compatibility without a check.

## 4. Prepare TESTS together with the ADR

Find the plan in force by behaviour and links, including plans with a different number. Extend it
and keep the number, the statuses of the verified rows and the history. If there is no plan, create a TESTS with the number
of the source document. Protect the main scenarios, all acceptance criteria and the long-lived constraints of the ADR.
Link them both ways with stable labels, for example `C2 → ADR-0042 §3 → T-04`.
For a new row, fill in the columns of the Decisions template. Add the expected number of records,
events and external calls when correctness depends on it.

An example for the rule "one refund request when the request is repeated" from TASK-0042.

| ID | Preconditions and data | Action | Expected result | Level | Automated test (file and name) | Status |
|---|---|---|---|---|---|---|
| T-04 · C2 | The request is saved, the response is lost | Repeat the request with the same key and body | The same ID, one request, one payout command | Integration | Proposed `tests/refunds.test.js`, `retryAfterLostResponse` | planned |

For the same example, check two simultaneous requests, a different body with the same key and a request
from another user. Take the expected errors and the absence of a second payout from the ADR contract.

- Check the current tests by files and names. Separate the existing ones from the proposed ones.
  Where applicable, add scenarios of a migration with old data, a repeated run,
  compatibility of an old client, denial of access, a dependency failure and a regression of neighbouring functions.
- Describe the synthetic data, isolation, cleanup, controlled time and external responses.
  State the commands, the working directories, the standard suite and the place of the run in CI. Label explicitly
  the proposed commands and the missing automation. For the UI, check the real action.
- For a defect, state the reproduction from OPS, why the earlier test did not catch the error and what
  one and the same test must prove before the fix and after it. If the cause is unknown, propose a check.
  Leave the results as "not run" until there is evidence of a run.
- Use `planned`, `partial`, `covered`, `deprecated` as in Decisions. Review the status
  of the file when adding scenarios. A manual check does not give `covered`. Keep cancelled scenarios
  with the reason and a link to the replacement. Planning does not mean writing automated tests.

## 5. Write and check

In a project with a standard automatically created index, run the CLI from the configuration root.
Pass to `--from` the exact name of an existing file in the Decisions directory, without a path.
For the example with task 0042, the creation commands are needed only for the missing documents.

```sh
{{mak.cli}} decisions create ADR web refunds --from 0042-TASK-web-refunds.md
{{mak.cli}} decisions create TESTS web refunds --from 0042-TASK-web-refunds.md
{{mak.cli}} decisions index
```

In place of the example, substitute your scope, topic and source document. Verify the names right after creation.
If the installed CLI does not know `--from`, the directory is non-standard or the index is kept by hand,
use the way the project permits. When writing by hand, take a neighbouring template,
create only the free files of the needed number and update the pointers under the local rules.
Do not run auto-indexing over a manual registry. If writing is refused, return the prepared
text and the exact reason. If the result is unknown, first reread the files and the index.

- A new ADR has `status: proposed` and `implementation: pending` by default. On explicit
  acceptance, use `accepted`. Follow the local scheme of statuses. Do not close a TASK or an RFC
  and do not write an OPS about a release on the strength of the design.
- Insert relative links from every document to the source document, the ADR, the TESTS and the mockups
  needed. Add back links in the permitted places. Do not carry over personal data, secrets,
  absolute paths, local infrastructure names or the chat history.
- After filling in, update the standard index and check the diff, the statuses, the numbers, the resolution of links,
  the file names and that every criterion matches at least one check. On a repeated request,
  extend the same draft and the scenarios by ID. Do not overwrite parallel edits.
After writing, go through section 6 and only then return the result.

## 6. Check the decision for external threats and rework it

The work on the ADR is not finished until the decision has passed an attacker's review. The step is done after
the ADR and TESTS are written. In a consultation without writing, do not run it: name which entry points are worth
checking once the decision is written up.

1. **Decide whether the check is needed.** It is mandatory if the decision opens or changes an entry point, a port,
   an API, an integration, a webhook, file upload, user sign-in, roles and rights, data storage,
   secrets, dependencies, the build or deployment. If none of this is affected, skip the step
   and name the reason in the summary in one line.
2. **Call `security-agent` as a subagent.** Pass it the paths to the ADR, the TESTS and the source document, the list
   of the affected components with paths to the code and configuration, the assumptions made and the risks already
   named. Ask for a report in the format of the `threat-review` skill, without editing files. Do not retell
   the decision instead of giving links, and do not hint at the expected conclusion. If you yourself were started as a subagent
   and cannot start others, do not imitate the check: return to the lead agent a ready assignment for
   `security-agent` and note that the ADR is waiting for the report.
3. **Verify the report against the primary sources.** A report is a claim, not proof. For every
   finding, open the named place in the document, the code or the configuration. Reject a finding that was not
   confirmed, with the reason, and record this in the summary.
4. **Rework the decision.** For every confirmed `blocker` and `important` finding, add the control
   to the ADR: what it does, where it is enforced, which constraint it leaves for future changes.
   Add the scenarios from the report to TESTS and link them by labels to the sections of the ADR. Update the order of work
   and the conditions of readiness. Add `desirable` findings if they do not change the amount of work, otherwise
   leave them as an open question. Put together a security section in the ADR: adversaries, attack
   surface, controls, accepted risks.
5. **Agree expensive measures with the human.** A measure is expensive if it noticeably increases the amount of work
   or the time: a new component or service, a new dependency or a paid resource, a change of the data
   schema or of a public contract, a separate migration, an additional release stage, work
   in someone else's zone. Do not add such a measure silently and do not discard it silently. Collect them into one question
   in the form of a table and continue what does not depend on the answer.

   | Risk and attack scenario | Grade | What closes it | What it will cost | What happens if accepted | A cheaper substitute | Recommendation |
   |---|---|---|---|---|---|---|

   Ask directly: which risks the human accepts, which must be closed now, which to defer
   to a separate task. Give the cost estimate in the project's units and separate guesses from it.
   For a `blocker`, always offer an option cheaper than the full one: narrow the entry point, turn the function off
   with a flag, limit the circle of users. Only the human can accept a `blocker`, by an explicit answer.
6. **Record the human's decision.** Also keep the request and the answer in the ASK-HUMAN history under the Decisions rules. Add the measures to be closed to the ADR and TESTS. Write up the deferred ones
   as a link to a TASK or as an open question with the condition under which deferring is no longer possible.
   Record an accepted risk in the ADR: the scenario, why it is accepted, who accepted it, the condition for review and how
   to notice an attack. Do not attribute consent: without an answer the risk stays an open question,
   and the ADR stays in the `proposed` status.
7. **Recheck what changed.** If the edits added an entry point, a component, a role or a contract,
   call `security-agent` again, only on the changed sections. One repeat is enough:
   return the remaining discrepancies to the human instead of starting a third round.

- Return the relative paths, the main decisions and assumptions, the order of work, the open questions
  and the checks actually done. Name separately what still has to be implemented.
  On the threat check, give the `security-agent` verdict, what was added, what was rejected and why,
  which risks the human accepted and which are waiting for an answer. If the check was not run, say so.
