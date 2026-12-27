# From a brief to a prototype

The workflow is meant for a new chat with no history. Find everything you need in the project: instructions, documents,
earlier mockups, the interface in force. Take the specific paths, technologies and numbers from there.

Pass the questions to the human and the answers during the work to the lead agent for ASK-HUMAN.
If you run the assignment yourself, record them under the Decisions rules and ask them in the chat.

## 1. Find the documents and the boundaries

The human may give a link to a file, a number, a topic or a screenshot. `TASK-0010`, `TASKS-0010` and
`0010-TASK-…` mean one and the same number. The documents are in `{{mak.decisions}}`. The usual file
name is `NNNN-TYPE-scope-topic.md`; `TASK-NNNN.md`, `TASKS-NNNN.md` and `RFC-NNNN.md` also occur,
with a hyphenated topic or without one.

1. Collect all the files with this number in any of these forms, and the documents they refer to in the text
   and in the `related` field. Check the project's numbering rule. A number may be shared by the whole request,
   or every document may have its own. In the second case, the relation is confirmed by links and the topic.
   A number that matches someone else's topic is not enough.
2. Take from each type what belongs to it.

| Document | What to take | What may be changed |
|---|---|---|
| BRD | The goal, scenarios, rules, texts, boundaries | Add a link to the mockups. Change requirements only after the human agrees |
| TASK | The result, states, acceptance criteria | Add decisions, transitions, links. Mark the verified criteria, update the status |
| RFC | The options and the proposed behaviour | Add decisions, transitions, links. Do not touch the approval status |
| TESTS | The scenarios, edge cases and known bugs that have to be shown in frames | Add a link to a frame if needed. Viewing a mockup does not give `covered` |
| ADR | The constraints that are mandatory for the design | In an accepted one — links only. Do not rewrite the decision |
| OPS | The pitfalls of past implementations | Usually nothing |

3. If the documents contradict each other, compare them **function by function** and propose
   the best option for each. Do not choose one document as a whole. Agree with the human a choice that changes
   behaviour, rights or data.
4. If there is no document, work from the request in the chat. Create a new TASK when the work has to be handed over
   or continued later, with `{{mak.cli}} decisions create TASK <scope> <topic>`.
   For a mockups folder without a document, take a name from the topic, without an invented number.
5. Ask a question only if you cannot continue without the answer. One at a time, with an example and a recommendation.
   Do not ask again about decisions already made. A request to discuss or to propose an idea does not require
   a prototype or edits of files.

## 2. Rely on the interface in force

- Look at the code of the screen, the styles, the components and the running application, if you have access. An old mockup
  may have diverged from the product, so the basis of the prototype is the current screen.
- Find the project's design system: tokens, components, rules. If there is a skill for it, read it.
  Take colours, sizes and motion from the tokens. Build a missing component inside the mockup
  from these tokens and mark it in the document as a proposal for the design system.
- Use the familiar elements of the product. A second variant of a window, a button or a gesture next
  to the one in force is needed only with an explanation.
- Read the suitable skills, if they are connected: `state-transitions` for state changes,
  `user-best-practices-and-habits` for people's habits, `secure-by-design` and `legal` for sign-in,
  access, money and personal data. If the needed skill is absent, continue and name the unchecked risk.

## 3. Build the prototype

**Place.** Continue the structure of mockup folders adopted in the project. If there is none, create
`design/` next to the interface code. Name the folder `NNNN-topic/` after the document
the request came with. If the request was on a BRD and it has a separate design TASK, take the TASK number.
If the number is already taken by mockups of another topic, refine the name; do not change someone else's folder.

**Contents.** What opens without a build is enough.

- An entry point, `index.html`, where the scenario can be walked through and the important variants switched:
  the role, the data, the screen size, the theme, the outcome of a request.
- A direct address for every important frame, for example `index.html?frame=error`. The documents link to it.
  Set the theme, the size, the data and the outcome of a request with parameters too, if a link to them is needed.
- `SOURCE.md` with the purpose of the files, the way to run it, the list of frames and back links to the documents.
  Note what will be useful to the developer and what only imitates the application.

Include the project's real styles by relative paths; do not copy them. The data is fictional.
The prototype does not call production services, does not store secrets and does not change records.

**Behaviour.** Show the path from the entry to the result and back. Check which cases apply:

- first and repeated entry; empty, ordinary and long data;
- waiting, success, an error with a retry, no connection, a conflict, no rights;
- a cancellation, leaving in the middle of an action, a double tap;
- the light and dark themes, if the product has them;
- a narrow phone, an ordinary phone, landscape orientation, a wide screen, text at 200%;
- the keyboard, the order and return of focus, announcements for a screen reader, reduced motion.

Propose one worked-out solution. Show several options when asked to
or when the choice is really debatable. Then say which one you recommend and why.

If the human opened a canvas or a file in a design tool and asks you to work there, update it
in place. Do not delete other people's frames, words and notes. Keep the source of the prototype in the project all the same.

## 4. Check it yourself

1. Open the prototype in a browser and walk through the whole scenario, including the cancellation, the error and the way back.
   Start a development server in the way adopted in the project.
2. Look at screenshots at different sizes and in the themes. Check that nothing is cut off or covered
   and the important buttons are reachable. Check many frames with a script: errors, overflow beyond the screen, overlaps.
3. Fix what you found and repeat the check of the affected frames.
4. Stop what you started, delete the temporary files. Do not touch other people's processes and files.

For the check, take the built-in browser or the tools already adopted in the project. Do not add new dependencies
to the project for the sake of a mockup. If there is no browser, say plainly that the mockup was not opened. Do not call verified what you did not see:
a real phone, a screen reader, the participants' reaction.

## 5. Write the mockups into the documents

**The links are mandatory** in every BRD, TASK and RFC of this request. If there is an ADR on the same topic,
add a link there too. When the documents have different numbers, follow the relations from the first section.

1. Name the section `## Mockups and decisions`. If such a section already exists, update it without creating a second one.
2. Give a link to the prototype and `SOURCE.md`; in a TASK and an RFC — to the key frames. In a BRD,
   a link to the prototype and to the document with the decisions is enough.
3. **Compute the path from the document's folder**, not from the project root. Do not write absolute paths,
   the home folder, `file://` or local server addresses. A link to an external canvas may be
   an addition to the relative link.

```bash
# the path from the document to the prototype
node -p 'path.relative(path.dirname(process.argv[1]), process.argv[2]).replaceAll("\\", "/")' \
  "{{mak.decisions}}/0010-TASK-web-returns.md" "web/design/0010-returns/index.html"
```

```markdown
## Mockups and decisions

- [Prototype](<path from the document>/0010-returns/index.html) and [description of the sources](<path from the document>/0010-returns/SOURCE.md).
- Frames: [waiting](<path from the document>/0010-returns/index.html?frame=pending), [error](<path from the document>/0010-returns/index.html?frame=error).
```

4. In the TASK or RFC, write down what cannot be seen in the picture: the chosen solution and the reason, the sizes
   and adaptation, the texts, the behaviour when space runs short, the product constraints found.
5. For a changing interface, add a `## Transitions` section to the design TASK, and if there is none, to the RFC.
   If the project's rules require it in the RFC too, add a section there with a link to the main one.
   The columns of the table: initial state, event, new state, what is visible at once, what after
   the server response, what on an error. Remove the unneeded ones. Describe the timings, edge cases and accessibility separately.
6. Reread the file before writing and keep other people's edits. Check that every relative link
   leads to an existing file and that a frame with that name opens. Check the back links from `SOURCE.md` too.
7. Mark a criterion as met only if you verified it. Move the design TASK to `done`
   when all the criteria are verified, and record the result of the check. Otherwise leave `in_progress` and name what remains.
   An imitation in a mockup confirms only the behaviour of the interface; note the server guarantees separately.
   Questions that do not concern the criteria do not prevent `done`. List them in the document and in the answer.
   A TASK is closed by a mockup only if its result is the design. If it also requires code, leave it open.
8. After changing a status or creating a document, run `{{mak.cli}} decisions index`.
   If the index is kept by hand, follow the local rules. Update the other
   registries and the project memory if its rules require it. If the memory does not accept such
   a document, say so and do not change its configuration.

## 6. Show the result and stop

First say what is ready and where to open it. Then briefly: the main decisions, the result of the check,
what was not checked, what the developer has to take into account. Give links to the prototype and the changed documents.
Wait for feedback.

- **The human's remark** relates to the detail named. Fix it in all the related frames
  and documents; keep the other agreements.
- **"Commit"** means a commit of your own mockups and the documents of the request, without a push to the repository.
  Look at the changes before the commit. If the shared registry holds other people's edits, take only your own lines.
  For a nested repository, commit in it first. In the answer, list what went in.
- **Implementation** is separate work. Start it only if the human asked directly and the project's rules
  allow it.

## Examples

- "Implement the design for TASK-0010" — find all the 0010 documents, build the prototype, write the links into the BRD and the TASK.
- "Do the design for RFC 85, 86, 87" — work through each one separately. If the screen is shared, one prototype
  can serve several documents; the link is needed in each.
- "Propose neater column headings" — show the solution on the current screen, then ask
  which document to attach it to, if that is not obvious.
- "RFC-0083 describes the same changes, choose the best" — compare by function, agree what is debatable,
  bring the mockup and the documents to one decision.
