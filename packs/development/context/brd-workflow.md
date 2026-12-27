# From a conversation to a brief

Work on one topic until there is an explicit move to the next. When continuing in another chat,
find the documents already started on the topic and restore the context from them. Read the [Decisions rules](decisions.md)
and the project instructions in force. Do not carry over from the examples the specific numbers, paths, technologies
or mandatory steps of another project.

## 1. Restore the idea

- State the problem through a specific case. Who tried to do what, what happened,
  what result is needed and how to recognise it? For an internal process, the users
  may be developers, designers or operators.
- Distinguish verified current behaviour, the user's observation, the user's decision and your own recommendation.
  Verify the related requirements, the decisions in force, the mockups, the affected screens, the contracts and the tests.
  If you have no access, mark the gap. Do not present reading the code as a check of the running product.
- In a voice conversation, let the human finish the thought. A phrase repeated after a dropped connection
  does not create a second task. If you hear "hold on", stop and wait for the continuation.
  A new clarification on the same topic changes all the affected materials. Keep the other agreements.
- Ask **one question at a time**, in plain words. First resolve the fork that changes
  behaviour, rights, data safety or the boundaries of the work. Give a short example and a recommendation.
  Do not ask again about a choice already made. Find out yourself what can be checked in the project.
  For reversible details, propose an option and mark it as a proposal.
- If the project has a rule for choosing the release mode, follow it. Clarify the choice once
  for the whole change if the parts must be turned on together. For a flag, describe the scope,
  the owner, the initial and the safe values, turning it off at runtime and both branches of the checks.

## 2. Determine what the result consists of

If the human is asking for advice, propose the minimal set and explain it on an example, without writing files.
If they ask you to write, go on to the work within the stated scope. "Only a BRD" limits
the result to one BRD. Include separately requested documents in the same request. On a request to
"add to it", first update the suitable draft. Do not multiply documents for the sake of a formal set.

| Need | Result |
|---|---|
| A shared goal and rules of several pieces of work, or an explicit request for a BRD | A BRD with users, examples, boundaries, observable criteria and a way to measure the benefit |
| One executable fix, or the work of a specific executor | A TASK with the result, constraints, materials and acceptance. For standalone work of different roles, split the assignments |
| A coverage plan, the risk of a repeated bug | Update the suitable TESTS or create a plan. Link the criteria to the checks and the actual gaps |
| A choice has to be made between significant options | An RFC with alternatives, consequences and a selection criterion |
| A long-term constraint on how the system is built | An ADR with reasons and consequences. A proposal stays a proposal until it is accepted |
| Confirmed operating or implementation experience | An OPS with observations and reproducible checks |
| A direction of development instead of a separate change | A STRATEGY under the project's rules, without a number |

For a review of a finished document, the `decision-review` role is appropriate. Do not start other executors
only because a task has been prepared for them.

## 3. Think the behaviour through before writing

1. Describe the path from the entry point to the visible result. For forks, state the initial state,
   the action, the transition, the change of data and the way back. Check the applicable cases —
   first and repeated entry, an empty state, a cancellation, an error, no connection, a repeat,
   a change of rights and a simultaneous change. Do not add sections that do not apply.
2. If data is affected, clarify the source of truth, the moment of confirmation and the behaviour
   on a partial result. Prefer a choice before an irreversible action. Limit
   the disclosure of information and use fictional examples.
3. For design, state what to build and check on a prototype. Name the screens, the states,
   the action texts, the gestures, the alignment at different sizes, accessibility, the themes and the handover formats.
   For development, describe the affected contracts and the observable effect. If the detailing
   is assigned to the next role, separate the constraints from the implementation proposals.
4. Give the criteria stable labels. In TESTS, link each one to the data, the action, the expected
   result, the level of the check, the file and name of the test, the status and the way to run it.
   Check the existing tests. Mark proposed commands and target figures explicitly.
   Check a gesture scenario through the UI. For a repeated defect, describe the check before and after.
   Do not report a successful run without a result.

## 4. Save and check

- When working on an assignment, keep the questions and answers in ASK-HUMAN under the Decisions rules.
  Respect explicit limits on the set of files. When working through a lead agent, pass it the history.
- Before writing, check the `{{mak.decisions}}` directory, the allowed scopes, the registry, the local
  numbering rules and the unfinished edits. Use the project's CLI as the Decisions instructions say.
  If a single number per request is required, keep it for all the parts. For tasks of the same kind,
  prefer clear qualifiers by role or screen. Verify the actual name the CLI created.
  If the CLI gave a different number, follow the project's rules. Do not overwrite a taken name.
- If writing is refused, return the prepared text and the specific obstacle. If the result
  of the write is unknown, reread the directory and the file before repeating. Do not overwrite parallel edits.
  Do not rewrite an accepted ADR in order to change the decision.
- Verify the headings, the statuses, the relative links and the identical wording in the related documents.
  With an automatic index, run `{{mak.cli}} decisions index` after changing numbered files. Verify the resulting index
  and the project's pointers. Work with the project memory only if there is a corresponding rule,
  within its boundaries. Do not record unconfirmed guesses there as decisions.
- At the end, give openable links to the files created or updated. Name separately
  the significant assumptions, the remaining questions and the checks actually done.
  Distinguish honestly a finished brief, an implementation and a verified release.

## Examples of the choice

- "Users get lost on the first screen. Let's think about it for now" — analyse one situation, no files.
- "Describe the new overview, an assignment for the designer and the tests" — a BRD, a TASK for UX/UI and a TESTS with shared criteria.
- "Only a BRD about the team's parallel work" — one document about the process and the acceptance conditions.
- "Add a cancellation option to the previous task" — find it and align the description with the checks that already exist.
