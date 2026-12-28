# Development from a brief to verification

## Start without the chat history

1. Determine the project root and the affected subproject. Read the applicable `AGENTS.md`,
   README, local rules and `multi-agent-kit.json`, if they exist. Take the commands for running,
   building and checking from the manifests and CI. Look at the current changes in Git.
   Keep other people's edits. If there is no pack configuration, find the documents under the repository's rules.
2. In `{{mak.decisions}}`, check the README, `ACTIVE.md`, the summary ADR and the current series,
   if they exist. Find the brief by the file, number or topic. Verify the index against the files.
   Follow `related`, the links and the back references. Use the archive for history.
   Look for the requests `TASK-0042` and `TASKS-0042` in the `0042-TASK-…` format too. With several
   matches, verify the topic, the scope and the executor's role. If the input is an accepted ADR,
   find the source task or RFC through its links and verify the order of rollout against the code.
3. Take the business rules and exceptions from the BRD, the boundaries and acceptance from the TASK, the chosen
   approach from the approved RFC. Read the ADRs in force, the contracts, TESTS and the relevant
   OPS. Check the "Mockups and decisions" section, open the related prototypes and compare them with the interface.
   Verify the described behaviour against the code and the tests. Show a disagreement that affects the result
   to the human before a debatable edit. Check data from memory against the project files.
4. Give all commands from the project root, stating the working directory. Build links to files
   from the document they stand in. Do not write paths from the author's machine.

## Keep up the dialogue as the work goes on

At the start and before a release, verify ASK-HUMAN against the brief. Record every request to the human at once
under the Decisions rules and ask it in the chat. Add the answers and results as the work goes on.
When investigating a failure, check the unfinished and declined steps by symptom and version.

Before the work, read the FEEDBACK of the brief and of the briefs whose behaviour you change: the unclosed
`open` and `accepted` items are part of the context. If the task closes FEEDBACK items, set them to `done`
after the re-check and record in the history what was checked. Record the remarks you
get while checking a finished feature in FEEDBACK under the Decisions rules, not in the chat.

- "Let's think about it", "what has been done?" or "check the setup" — study the facts and answer within
  the request. For a request for a plan, describe the options, a recommendation, the risks and the checks in an RFC,
  if one was asked for. A discussion and a draft do not by themselves permit implementation.
- "Implement" or "fix" — briefly name the expected result and how you will verify it.
  Do a simple fix from the message. Execute an approved RFC with criteria directly.
  To hand the work over to another chat, find or write a minimal TASK for the agreed
  scope of work. A BRD may unite several such tasks. For a standalone document
  without a task or an RFC, follow the project's numbering rules. Do not invent a task for the sake of a number.
- First check the answers in the project and the conversation. Choose reversible technical details yourself,
  following the project's pattern. Work through significant questions one at a time, especially by voice. Name
  the consequences of the options and the recommended choice. Keep the answer in the TASK or the RFC. On a clarification,
  update the checks too. While waiting for an answer, continue the independent part.
- Follow the local approval rules. For example, if the project requires choosing between a permanent
  function and a flag, find this out before implementation. If the "PWA first" order is adopted, check
  and show the PWA. Run a port and a build only for the confirmed version and platforms.
  A direct instruction for this version is enough. Do not carry these conditions over to all projects.
- On a long task, report significant findings, results and changes of the plan.
  If the human asks you to explain the status, answer with the facts and continue the work assigned earlier.

## Fix the number before creating files

The source of the number is the file name of the task being executed. When implementing an RFC directly, use the RFC name.
If the TASK refers to an RFC with a different number, keep the TASK number and the link to the RFC. Leading
zeros are significant. Do not take a number from a heading, the BRD number, the latest ADR or a neighbouring task.

| Assignment | What to do |
|---|---|
| `TASKS-0042-search.md` or `0042-TASK-web-search.md` | New ADR, OPS and, if needed, TESTS documents get `0042` |
| `RFC-0007.md` is executed directly | Use `0007`, even if the latest document has the number `0091` |
| The series has two TASKs under one number | Determine the needed work by topic and links, state the exact name of the source |
| A TESTS of the feature or an ADR to be clarified already exists | Extend the file under its earlier number and add a link to the current task |

First check whether the needed document already exists. For a new one, use `--from` under the Decisions rules.
If it coincides with someone else's topic, do not overwrite the file. Resolve the ambiguity under the rules of the series
or clarify with the owner. When the work is split into phases, use the directory and the tool of the current series.
If the CLI does not support `--from` or the index is kept by hand, create the missing file
after the local pattern with the needed number and update the registry in the adopted way. The `create`
and `index` commands may overwrite a manual registry. If the named source document is not found, clarify the path
before writing dependent documents. On a repeated run, reread the files first.

## Implement and protect the behaviour

1. Move the TASK being executed to `in_progress`, if there is one. **Before changing behaviour**,
   find and extend the feature's TESTS in force, or create it. For every criterion,
   state the permanent ID of the scenario, the initial data, the action
   and the observable result. Take into account the boundaries, an error, a repeat, a cancellation and a neighbouring function.
2. For a bug, reproduce it, add an automated regression test and check the cause of the failure before
   the fix. For a repeated defect, find out what the earlier protection missed. Make small
   changes to the existing architecture, add tests to the standard suite as the work goes on.
   Trace the path of the data through the affected components. When a contract or a schema changes,
   check compatibility, the migration and the rollback on isolated data. Follow the local
   restrictions on access to the production environment and to user data.
3. Check every change at the suitable level. For example, for a pull-out panel, check
   the calculation of the nearest position at the boundaries, then drag it by the handle in both directions through the UI.
   Make sure that after release the lower, middle and upper positions are visible and that the scrolling
   of the content works. Calling the calculation function does not check the gesture.
4. Repeat the original check, run the related tests and the build and quality checks adopted
   in the project. Fix the failures caused by the change and repeat the run. In TESTS, state the relative
   path and the name of the test, the command, the environment, the run in CI, the actual result and the gaps.
   Review the statuses of the scenarios and of the file under the Decisions rules. For a manual check,
   leave the steps and the expected result. Do not give it `covered`.

## Record new knowledge at once

- **ADR.** If a long-term architectural constraint has come to light, check the active
  STRATEGY documents and the ADRs in force. Record the choice, the reasons, the rejected options and the consequences.
  Add a compatible clarification as a dated section in the current ADR with a link to the task.
  A change of meaning requires a new decision under the `supersedes` rules. A proposal stays
  `proposed` until it is accepted. Track implementation separately.
- **ADR and TESTS.** Turn the constraint into a verifiable rule. Link the ADR section to a TESTS
  scenario and an automated test. For example, with a guarantee of exactly-once processing, repeat the request with the same
  identifier and check that a second record did not appear. Check a different identifier too.
- **OPS.** When you find a reproducible pitfall, a useful way of configuring or diagnosing,
  create or extend an OPS with the task number, even if there is no ADR. Record the environment, the symptom, the steps,
  the established cause or an explicitly marked hypothesis, the working solution, the check of the result
  and, if needed, the rollback. Remove secrets and personal data. If the error may recur,
  add a scenario to TESTS. For a standard run without new conclusions, an entry in TESTS is enough.

## Finish the work

Check the final diff, the links both ways and every acceptance criterion. Record the results
and the remaining steps in the brief. Only after the whole scope is verified, set the TASK status to
`done` or the status of the approved RFC to `implemented`. If the task covers a part of the RFC,
leave it open. For a standard directory, update the index with the command
`{{mak.cli}} decisions index` after changing the documents and check its content.

In the answer, show what changed and where to see the result. Give links to the code and the documents,
list the checks, the significant assumptions and what was not checked. Distinguish a build, a run on
a simulator, a check on a device and publishing. If actions are left that need the human,
give a short checklist with links to the ASK-HUMAN items and the consequences of skipping them.
