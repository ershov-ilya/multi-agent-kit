---
name: threat-review
description: >-
  External threat analysis at the design stage: a pass over an RFC, ADR, TASK or BRD through the
  eyes of an attacker from the internet. Attack surface inventory (open ports and service
  endpoints, public routes, webhooks, file upload, sign-in), adversary models, attack chains from
  entry point to goal, vector checks — scanning and reconnaissance, brute force of passwords and
  codes, credential stuffing, injections, XSS and CSRF, access to other people's objects, SSRF,
  resource exhaustion and DoS, leaked secrets, supply chain, prompt injection. Result: verdict,
  graded findings, requirements for the decision, TESTS scenarios. Use when an RFC or ADR is
  written or discussed and you need to know how it will be hacked before development starts;
  when it opens a new entry point, port, API, integration, role, storage or deployment; on
  requests like "check if this can be hacked", "look as an attacker", "threat model", "external
  threat analysis", "attack surface", "what if we get scanned or passwords get brute-forced".
metadata:
  version: "1.0.0"
---

# Threat review — the decision through an attacker's eyes

The skill answers one question: **how this decision will be broken into from outside and what must be written
in the document so that the break-in fails or is noticed**. It is applied at the design stage,
when a fix costs one paragraph in an ADR, not a rewritten module.

The work goes only over the project's documents, code and configuration. The skill does not scan hosts,
does not guess passwords and does not send requests to running systems. It proposes an active check
(scanning your own perimeter, fuzzing, a pentest) to the owner as a TESTS scenario
or a separate task.

## Its place among the neighbours

| Tool | What it does | When it alone is enough |
|---|---|---|
| `decision-review` | A broad review of a document: completeness, transitions, security and law in one pass | The decision does not change entry points, rights, data or deployment |
| `secure-by-design` (the `safety` pack) | The defender's knowledge base: vulnerability domains, controls, standards, checklists | A specific control has to be chosen or clarified |
| `threat-review` | A deep attacker's pass over one decision: the surface, adversaries, chains, requirements | The decision opens or changes an entry point, trust, storage, rights or infrastructure |

If `secure-by-design` is connected in the project, take from it how the controls are built and the links to
the standards by the domain number from the [vector catalogue](references/attack-vectors.md). If it is absent,
work from the catalogue and say in the report that the deeper pass by domains was not done.

## Algorithm

### 1. Collect the input

Read the whole document, then the related decisions it refers to and the ADRs in force
for the same components. Find in the project what really defines the perimeter: routes
and handlers, the configuration of the web server and proxy, the description of containers and the network, firewall
rules, migrations with database roles, the CI configuration. For every fact, keep one of three marks:

- **written** — a statement of the document;
- **seen** — confirmed by code or configuration, with the path to the file;
- **assumption** — not verified, stating where and how to verify it.

Do not present an assumption as an observation. Call a port, a version, a header or a setting you
did not see unverified.

### 2. Name the assets and the attacker's goal

What in this decision is worth stealing, damaging or stopping: people's data, money and paid
resources (SMS, email, model tokens, compute), accounts and rights, the availability of the service,
keys and secrets, the sender's reputation. For every asset, write the worst outcome in one sentence.
Without an asset there is no threat: a finding without damage gets the grade `note`.

### 3. Choose the adversaries

| Adversary | What they have | What they usually want |
|---|---|---|
| An automated scanner or bot | An address or a domain, ready wordlists and sets of checks, time | An open port, a known vulnerability, a weak password, someone else's resource for mailings and mining |
| An outsider without an account | Everything visible without signing in, plus public password leaks | An account, data, denial of service |
| A registered user | Their own token, their own objects, knowledge of the API from the client | Other people's objects, other people's rights, a way around limits and payment |
| A hijacked account or client | The victim's valid session, their device or browser | A foothold, data exfiltration, actions on their behalf |
| The external side of an integration | The ability to send a webhook, a file, an email, an API response, text for the model | To inject data that the system will execute or show to someone |

Take those who can reach the changed entry points. An employee with legitimate access is outside the scope
of external threats: note them in one line if the document widens internal rights, and pass that
to the general review.

### 4. Describe the attack surface

List all the entry points that the decision creates, widens or silently leaves open.
Look wider than HTTP: ports and service endpoints (SSH, the database, the cache, the queue, metrics, debugging, control
panels), subdomains and environments, public and "internal" routes, WebSocket and SSE,
webhooks and OAuth callbacks, file upload and serving, incoming email and messages,
outgoing requests to an address given by the user, the mobile and the browser client with its storage,
the text the model reads, the build pipeline and package registries.

| Entry point | Protocol and address or port | Who can reach it | How identity and rights are confirmed | What is behind it | Status |
|---|---|---|---|---|---|

In the "Status" column: new, changed, unchanged, not described. An entry point with the status "not described" is
the first finding: a decision cannot protect what is not in it.

### 5. Go through the vectors

For every "entry point × adversary" pair, open the needed sections of the
[vector catalogue](references/attack-vectors.md) and answer four questions:

1. **What will the attacker send or do?** One sentence, without a ready payload.
2. **What will the system do in response, according to the text of the document?**
3. **What will stop them?** Name the control and the place where it is enforced. If the document is silent,
   check the code and the ADRs in force. State a control that already works with its path and do not count it as a gap.
4. **How will this be noticed and what will the response be?** An event in the log, an alert, a block, a revocation, a rotation.

The document's silence after the code is checked is a finding, not a reason to assume that "this will be done
during implementation".

### 6. Assemble the chains

An attack rarely consists of one step. Link the findings into 2–5 realistic paths of the form
"entry point → foothold → goal": for example, a service page reveals the version and the list of
users, sign-in does not limit attempts, the hijacked account reads other people's objects by
number. For every chain, state the cheapest place to break it. Two `desirable` findings
that together give access to an asset raise the grade of the chain.

### 7. Assess

Likelihood — how reachable the entry point is from the internet, whether an account is needed, whether the attack
can be automated, whether the technique is known. Damage — from step 2. The grades match the `decision-review` scale.

| Grade | When to assign |
|---|---|
| `blocker` | A path to an asset without an account or with any account: other people's data, account takeover, code execution, an open service endpoint, a secret exposed, an irreversible action |
| `important` | The vector is described incompletely: there is no limit on attempts, no object check, no signature, no resource limit or no way to notice the attack |
| `desirable` | There is protection in one layer and no second one; the risk can be accepted with a record |
| `note` | There is no damage or the vector does not apply; wording that is worth clarifying |

Protection is proportionate to the asset. Do not demand hardware key storage where the asset is a draft
without personal data, and do not assign `desirable` to a database open to the internet.

### 8. Turn the findings into requirements

Every finding ends with a fix that can be made in the document:

- **the control** and its layer: prevent, limit, detect, recover;
- **the enforcement point**: a component, a configuration or a contract, not "on the backend";
- **the check**: a TESTS scenario that will fail if the control disappears. For the perimeter —
  a check of the list of open ports and of the unavailability of service endpoints from outside;
- **where**: this document, the TESTS in force or a new one, a new TASK or RFC.

Propose numbers (the code length, the window, the attempt threshold) as starting values with a reason.
The final choice stays with the author of the decision.

### 9. Produce the report

The format is below. Do not carry secrets, addresses, people's names or user texts into the report.

## Vector map

The full questions and the expected requirements are in the [vector catalogue](references/attack-vectors.md).

| # | Vector | The attacker's main question |
|---|---|---|
| V1 | Reconnaissance and scanning | What about the system is visible from outside without a single API request? |
| V2 | The network perimeter and service endpoints | Which port or panel listens to the internet by oversight? |
| V3 | Sign-in, brute force and access recovery | How many attempts will I get and what will I learn from the response? |
| V4 | Sessions and tokens | What will I do with a stolen or forged token, and for how long? |
| V5 | Injections | Where will my data become a query, a command, a template or a path? |
| V6 | The user's browser | What will my site or script do on behalf of the signed-in person? |
| V7 | Other people's objects and rights | What happens if I substitute someone else's identifier or an extra field? |
| V8 | Resource exhaustion and API abuse | How cheaply can I make you spend a lot? |
| V9 | Files and user content | What will execute or be revealed when you accept my file? |
| V10 | Outgoing requests and integrations | Where will the server go at my address, and whose webhook will it trust? |
| V11 | Secrets and configuration | Which key lies in the client, the repository, the log or a backup? |
| V12 | The supply chain and the build | Whose code will you execute during installation and the build? |
| V13 | Business logic and races | What will a repeat, a parallel request or a skipped step give? |
| V14 | A model and an agent inside the product | Which tools will my text get once the model has read it? |
| V15 | Detection and response | Will you notice me, and can you throw me out? |

A decision usually has 3–6 leading vectors. Close the rest with the line "does not apply, because…".
Always go through vector V15: an unnoticed attack goes on.

## Rules

- **First the entry point, then the vulnerability.** Do not start with a list of attack classes. No entry point — no vector.
- **Trust is not inherited.** "The internal network", "only our client", "the admin section"
  and "nobody knows this address" are not controls. Demand a mechanism.
- **Check the defaults.** What the document does not mention is dangerous: the bind address of a service,
  default credentials, debug mode, open registration, the absence of a limit.
- **The response is a channel too.** A difference in the text, the code or the time of a response reveals the existence
  of an account, an object, a version.
- **One layer will fail.** For a `blocker`, name at least two layers: prevention and detection,
  or limitation.
- **A scenario, not an exploit.** Describe the attacker's action so that a test
  can be written from it. Do not give ready payloads, wordlists or exploitation instructions.
- **One gap — one row.** If it is visible from two vectors, list both in the column.
- **Do not repeat the document.** Mention a well-closed vector in one line in the summary.
- **An accepted risk is a result too.** It is recorded with an owner and a condition for review.

## Report format

The verdict in one line: **can be accepted**, **can be accepted with open questions**,
**cannot be accepted**. Under it, the three main threats, one line each.

```
## Context
- The document and the related decisions: …
- The assets and the worst outcome: …
- The adversaries in scope: …
- What was verified in the code and configuration, what remains an assumption: …

## Attack surface
| Entry point | Protocol and address or port | Who can reach it | Identity and rights | What is behind it | Status |

## Attack chains
1. <entry point> → <foothold> → <goal>. Cheapest to break at: …

## Findings
| # | Grade | Vector | Place in the document | Attack scenario | What will stop it (control, place) | Check | Where |

## Scenarios for TESTS
| What we check | Action | Expected result | Level |

## Accepted and residual risks
| Risk | Why we accept it | Condition for review |

## Not checked
- …
```

For a short request ("take a look at what is going on with brute force here"), give the verdict, the findings on the named
vector and a line about which vectors you did not look at.

## When asked to apply the fixes

Change files only on a direct request in this conversation. Make `blocker` and `important` fixes
with the destination "this document" in the security section of the source RFC or ADR: the adversary
model, the attack surface, the controls with their enforcement points, the accepted risks. Add the scenarios
to the TESTS in force on the topic or propose a new one. Keep the meaning of an accepted ADR: changing
the decision requires replacing it under the project's rules. Do not change product code or configuration.
