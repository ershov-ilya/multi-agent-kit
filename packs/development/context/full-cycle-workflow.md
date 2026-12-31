# The full cycle: from an assignment to a verified result

The workflow is meant for any project. Take the paths, technologies, addresses and numbers from the current project
and the conversation. The project's rules take precedence over this workflow.

## 1. Take the assignment

1. Read the project instructions, the `{{mak.decisions}}` registry, the related documents and the current changes
   in Git. Check what has already been done: continue a started request from the stage where it stopped.
2. State the result, the boundaries and the sign of readiness. Check the local conditions: the choice
   "permanent or behind a flag", the order of platforms, the confirmation of a port, the bans on deployment.
3. Determine the stages needed. There is no mandatory chain: for a fix without a new interface, skip
   the design; for a ready RFC, skip the brief. Name what was skipped and the reason.
4. Collect the questions that really cannot be resolved without the human. Ask them together with a recommendation
   and continue what does not depend on the answer.

If the brief or earlier briefs about the same behaviour have a FEEDBACK, pass its unclosed
items to every stage and update their statuses at the end. Keep one ASK-HUMAN per brief. Collect the requests of all stages, ask them in the chat and record them at once
under the Decisions rules. Pass the answer to the executor and add it to the history. Before
moving on to the release, check the open items. In the summary, give the links and the consequences of skipping them.

### Check the memory bank

A mandatory step if the project's rules or skills describe a knowledge bank. Before the first stage:

1. Find out in the project which bank is the right one and how to check it. The name of the connection does not prove
   that the right bank is selected: verify its identifier or address.
2. Read a known document from the bank and find past experience on the topic. Verify the findings against the project files.
3. Check that the loader covers all the document types of the request: BRD, TASK, ASK-HUMAN, FEEDBACK, TESTS, RFC, ADR and OPS.
   A missing type is a gap. Fix it if the loader belongs to the project, otherwise tell the human.

If the bank is unavailable or someone else's bank is selected, do not write to it and do not switch to another one. Work from the files,
tell the human at once and repeat the check before the next stage. If the project has no bank,
note this in one line and do not create one yourself.

### Where to do the design

If the design stage is needed and the place is not named, ask:

- an existing canvas, file or artifact — ask for the link and clarify whether this is a new page or an edit of frames;
- a new canvas or artifact — clarify the tool;
- a mockups folder in the project — the recommendation if there is no external place.

Record the answer in the TASK or BRD of the request, in the `## Mockups and decisions` section, and pass it to the executors in the assignment.
Do not put the link into roles, skills, rules or the shared pack. In another project and for another request, clarify the place again.
Check access before delegating. Keep other people's pages and frames. If the external tool is unavailable,
keep the mockups in the project and say so. The source of the prototype is kept in the project in any case.

## 2. Run the stages

| Stage | Executor | What to get | When to move on |
|---|---|---|---|
| Brief | `brd-agent` | A BRD or TASK, the boundaries, acceptance criteria, a TESTS plan | The criteria are verifiable, what is debatable is named |
| Design | `design-agent` | Mockups in the agreed place, states, transitions, links in the documents | The frames are opened and looked through, the links work |
| Architecture | `adr-agent` | An ADR, the readiness of the API and the database, contracts, migrations, TESTS scenarios, the outcome of the threat check | The server gaps are found in the code, each has a decision |
| Threat analysis | `security-agent`, usually called by `adr-agent` | The attack surface, chains, graded findings, requirements for the decision, TESTS scenarios | There are no blockers, or they are added to the RFC or ADR; the accepted risks are confirmed by the human |
| Development | `dev-agent` | Code, automated tests, build results, OPS | The criteria are verified by running, not by reading the code |
| Verification | you, an independent reviewer if needed | The criteria checked against the facts | Every criterion is met or named as a gap |

- Design and architecture can run in parallel if they do not change the same files.
  Start the code when the questions its structure depends on are resolved.
- Threat analysis comes after the architecture and before the code if the decision opens or changes an entry point,
  a port, an API, an integration, rights, data storage or deployment. `adr-agent` itself calls
  `security-agent` and reworks the decision from the report: its summary must have the verdict, what was added
  and what was rejected. If there is no summary or `adr-agent` could not run the check, run
  `security-agent` yourself, return the `blocker` and `important` findings to the architect and recheck what changed.
  Do not repeat a check that is already done. Explain a skipped stage.
- Pass the `adr-agent` question about expensive measures and acceptable risks to the human in full, with the table.
  Do not accept a risk for them. While there is no answer, do not start the code for the debatable part.
- A stage may send the work back. If the architecture changes the behaviour, fix the brief first.
- Split a large development into vertical parts that can be run and verified. First the foundation
  and one end-to-end scenario, then the other screens.
- Two executors do not write to the same files at the same time. Assign one for the registry and the shared documents.

### Porting an application to another platform

The reference is the product in force, not an old mockup. Ask `brd-agent` to make a correspondence matrix:
screen, scenario, states, source file, porting status, platform difference. Reuse the shared
logic; do not rewrite it. Run the earlier tests against the shared code, repeat the screen
scenarios on the new platform. Record every intentional difference with the reason.

**An iOS or Android app.** Before the brief, read the
[mobile-app-from-web](../skills/mobile-app-from-web/SKILL.md) skill: questions to the owner, decisions before code, stages,
pitfalls and the amount of checks. Pass the relevant sections to the executors. Unless the project's rules say otherwise,
in the app verify the platform differences and one short scenario per screen, not all the web scenarios again.
If the project does not have the skill, say so and work from the documentation of the tools. Write new pitfalls into the OPS
of the request and suggest that the human extend the skill.

## 3. Pass on the full context

An executor has a clean context. In every assignment, state:

- the goal and the readiness criterion of this part;
- the exact files: the brief, the decisions, the code, the mockups, the place of the design;
- the established facts and the decisions made, marking what is verified and what is an assumption;
- what may be changed, what may not, who is working nearby;
- the request number and the set of documents;
- the answer format: what was done, the checks with the actual output, the gaps, the questions.

An executor's answer is a claim, not proof. Open the result: files, the diff, test output,
screenshots. Return a discrepancy to the executor with a specific example.

## 4. The number and the experience

All the documents of a request carry one number, unless the project's rules say otherwise. Take the number under
the Decisions rules before the first file is created and pass it to the executors.

Write experience into an OPS with the number of the brief **as the work goes on**: the environment, the symptom, the cause or a hypothesis,
the solution, the check. The limitations of the tools and the commands that worked go there too. The executors
return their observations to you, or extend the OPS themselves if they are its only author at the moment.
Do not record secrets and personal data.

### Synchronise the documents with the bank

After every stage and before the end, with the project's standard loader:

1. Wait until the executors finish writing. Upload the new and changed documents in full.
   Do not replace them with a retelling. Do not send secrets and personal data to the bank.
2. Verify the index against the files: the document is there, the text matches, the search finds it. An "accepted" answer
   without verification does not count as a result.
3. On an error, fix the cause or name the files that were not uploaded. If a document changed afterwards, repeat.

One lead agent does the uploading; the executors tell it about the changed files.

## 5. Finish

Verify every criterion against a check, the statuses of the documents, the links both ways and the index
(`{{mak.cli}} decisions index`, if it is kept automatically). Do the last synchronisation with the memory
bank and give its outcome. Check that the processes you started are stopped.
Show the human what is ready and where to open it, which decisions were made without them, what was not checked
and which actions are available only to them: accounts, payment, signatures, publishing.

## Examples

- "Take refunds from the idea to the code" — the request number, the question about the place of the design, four stages, verification.
- "RFC-0007 is approved, take it to the release" — no brief, architecture and development, deployment on instruction.
- "Repeat the web application on phones, the design is here" — the place is already named, start with the `mobile-app-from-web` skill and the correspondence matrix.
