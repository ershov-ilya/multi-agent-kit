# Catalogue of external vectors

For every vector: what the attacker does, by which signs in an RFC or ADR the vector applies,
what must be written in the decision and how to check it. The "Domain" column points to the section of
`secure-by-design` where the control is covered in detail, if that skill is connected in the project.

Reference classifications: STRIDE for threat types; OWASP Top 10, API Security Top 10 and the Top 10
for LLM applications for vulnerability classes; MITRE ATT&CK and CAPEC for attacker techniques;
OWASP Automated Threats for bots. The catalogue restates them in its own words and does not replace them.

## V1. Reconnaissance and scanning

Domain D9, D10. The attacker is not breaking anything yet: they scan ports, enumerate subdomains
and typical paths, read headers, errors and public repositories.

| Sign in the document | What must be in the decision | Check |
|---|---|---|
| A new host, domain, environment, service | A list of what listens on the external interface and of what must be unreachable from outside | A comparison of the open ports with the list after deployment |
| A test or staging environment | Closed from the internet or protected the same way as production; without production data | A request without an account is refused |
| API documentation, metrics, a health check, debug routes | What of this is public and why; the rest is behind authentication or on the internal interface | A request from outside to a service path |
| Error messages, response headers | A single error format without a stack trace, a version or internal paths | An erroneous request does not reveal how the system is built |
| Static files and the deployment directory | Service directories, settings files and backups are not served | A request to typical service paths |

Scanning cannot be forbidden; it can be made useless: only what is intended is visible from outside,
and requests to non-existent paths go into the log.

## V2. The network perimeter and service endpoints

Domain D9. The most frequent cause of a break-in without a vulnerability in the code: a database, a cache, a queue, a panel or
a debug port listens on all interfaces.

| Sign in the document | What must be in the decision | Check |
|---|---|---|
| A new database, cache, queue, search, object storage | The bind address (local or the internal network), authentication, a separate role with minimal rights | A connection from outside is impossible; the application role cannot change the schema |
| Containers and port forwarding | Which ports are published to the host and on which interface; a firewall on the principle "everything is forbidden except the list" | The list of listening sockets matches the list |
| Remote administration | Sign-in by key, no sign-in by password or as the superuser, a restriction of sources or access through a closed network | A password sign-in attempt is rejected |
| A control panel, an admin section | Separate authentication, a second factor, unreachable from the general internet or a limit on attempts | A request without the right gets the same response as one to a non-existent path |
| Communication between services | Encryption and mutual verification where the network is not entirely your own; an "internal" call checks the right too | A call to an internal route without the service's credentials |
| Cloud storage, backups | Closed access by default, encryption, separate credentials | Anonymous reading is impossible |

## V3. Sign-in, brute force and access recovery

Domain D3, D11. Brute force of a password against one account, one password against many accounts, a check
of leaked login–password pairs, brute force of a one-time code, finding out which accounts exist.

| Sign in the document | What must be in the decision | Check |
|---|---|---|
| Sign-in by password | A limit on attempts per account and per source, an increasing delay, a check of the password against lists of leaked ones, a slow salted hash | The N+1-th attempt is rejected; the correct password after a lockout does not pass until it is lifted |
| A one-time code or link | The length and lifetime, the number of attempts, single use, binding to the recipient and the session of the request | The code does not pass a second time, after expiry or after the attempt limit |
| Registration, sign-in, recovery | The same response in text, code and time whether the account exists or not | The responses for an existing and a non-existent account are indistinguishable |
| Access recovery | No weaker than sign-in: the same limit, revocation of the earlier sessions, a notification to the owner | After a password change the old sessions are invalid |
| Account lockout | Does not let an attacker lock someone else's account forever: temporary, with an alternative path | The owner can sign in after a series of someone else's failed attempts |
| Sending codes by SMS or email | A limit per recipient and per source, protection against inflated costs | A series of code requests hits the limit |
| Sign-in through an external provider | An exact comparison of the return address, a check of `state`, binding to the session that started it | Someone else's return address and a replayed response are rejected |

A limit only by the source address does not stop distributed brute force. A limit per account
and an anomaly signal are needed as well.

## V4. Sessions and tokens

Domain D3, D6.

| Sign in the document | What must be in the decision | Check |
|---|---|---|
| An access token, a refresh token, an API key | The lifetime, the way to revoke it, rotation on refresh, the reaction to reuse of a revoked one | A revoked token is not accepted |
| A signed token | A fixed algorithm on the server side, a check of the expiry, the issuer and the audience | A token with a different algorithm or without a signature is rejected |
| A session cookie | Not accessible to scripts, only over a secure channel, a restriction on cross-site sending, a new session after sign-in | The session identifier changes on sign-in |
| A token in an address, a log, the client's storage | A justification of the storage place and what happens if someone else's script reads it | The token is absent from logs and addresses |
| A password change, sign-out, a change of rights | What happens to the valid sessions and the issued tokens | The rights change without waiting for the token to expire, or the token lifetime is short and stated |

## V5. Injections

Domain D1. The attacker's data reaches an interpreter: a query to the storage, the command line,
a template, a file path, a header, a format parser.

| Sign in the document | What must be in the decision | Check |
|---|---|---|
| Search, a filter, sorting, arbitrary fields | Parameterised queries; field names and the sort direction from an allowlist | Special characters in a parameter do not change the structure of the query |
| Running an external program, processing a file with a utility | A call without a shell, arguments as a list, an allowlist of values | An argument with special characters is treated as text |
| Templates of emails, pages, reports | The user's text is template data, not the template itself | A template expression in a field is output as text |
| A file name or a path from the request | The server generates the name; the path is checked for leaving the directory after normalisation | A path with an upward traversal is rejected |
| Accepting XML, archives, serialised objects | External entities are disabled, nesting and size are limited, there is no deserialisation into arbitrary types | A malicious document is rejected without reading files or the network |
| The request body is mapped onto the model as a whole | An explicit list of the modifiable fields | An extra field (role, owner, price) is ignored or rejected |
| Writing the user's text into a log, a header, an email | Encoding for the output context, line breaks forbidden | A line break does not create a new entry or header |

A filter of "bad characters" is not a control. Demand a mechanism that separates data from code.

## V6. The user's browser

Domain D2. The attacker acts through the browser of a signed-in person: their script on your page
or their page calling your server.

| Sign in the document | What must be in the decision | Check |
|---|---|---|
| Output of the user's text, markup, file names | Encoding for the context, sanitising the markup by an allowlist, a content security policy for the page | Markup with a script is output as text |
| A state-changing action with cookie authentication | Protection against cross-site request forgery: a token or a strict cookie policy plus a check of the origin | A request from someone else's origin is rejected |
| Access to the API from other origins | A list of the allowed origins, without reflecting an arbitrary origin together with credentials | Someone else's origin does not get a response with data |
| A redirect by a parameter | Only to addresses from the list or to relative ones | An external address in the parameter does not lead to a redirect |
| Embedding the page, message exchange between windows | Embedding on other sites is forbidden, the origin of a message is checked | The page does not open in a frame of someone else's site |
| Third-party scripts and widgets | The list, integrity control, what they see on the page | A modified script is not loaded |

## V7. Other people's objects and rights

Domain D4. The first thing a registered user tries: to substitute someone else's identifier,
to call a method of another role, to send a field they are not supposed to change.

| Sign in the document | What must be in the decision | Check |
|---|---|---|
| A route with an object identifier | A check of the right to this object on every request, in one place on the server | User B is refused on user A's object for every method |
| A list, search, export, counters | The filter by owner or tenant is set by the server, not by a parameter | The output has no other people's records; a counter does not reveal other people's |
| Roles and administrative functions | A check of the role on the server for every method; deny by default for new routes | An ordinary account is refused on an administrative method |
| Several tenants or communities | Where isolation is enforced: the query, the storage policy, a separate schema | A request with another tenant's identifier returns nothing |
| Sequential or guessable identifiers | Unpredictable identifiers as a second layer, not instead of the check of the right | Enumerating neighbouring numbers gives no data |
| The response to "no object" and "no access" | The same response, if the existence of the object is a secret | The responses are indistinguishable |
| Invitations, sharing links | The lifetime, single use, revocation, the extent of the rights given by the link | An expired or revoked link does not work |

## V8. Resource exhaustion and API abuse

Domain D5, D9, D11. The attacker does not need access to bring the service down or to run up a bill for you.

| Sign in the document | What must be in the decision | Check |
|---|---|---|
| A public route without authentication | A request limit per source, the body size, timeouts | Exceeding the limit gives a refusal; the service stays available to the others |
| Lists and search | Mandatory pagination with an upper bound, a limit on filter complexity | An "everything at once" request is rejected or truncated |
| An expensive operation: a report, an export, media processing, a model call | A queue, a limit per user, a limit on parallelism, a budget | A series of runs hits the limit |
| A paid external resource: messages, email, a payment gateway, a model | A spending limit, an alert on a spike, protection against automated registration | The spend under abuse is limited to the stated amount |
| Nested queries, batch operations, regular expressions over user input | A limit on the depth, the number of elements and the execution time | A deep or heavy request is rejected quickly |
| Mass data collection | What counts as a normal reading rate and what happens when it is exceeded | Walking through all the records in a row is noticed |
| A dependency failure | The behaviour when it is unavailable: a refusal without opening access and without a cascading failure | When the verifying service fails, access is not opened |

## V9. Files and user content

Domain D2, D1.

| Sign in the document | What must be in the decision | Check |
|---|---|---|
| File upload | Allowed types by content, a limit on size and number, the name is set by the server | A file with a spoofed extension is rejected |
| Storage and serving | Outside the directory of executable code, from a separate origin or with a forced download and an exact type | An uploaded page or script does not execute in the context of the service |
| Processing images, documents, archives | An isolated process, limits on unpacking, libraries that are kept up to date | An archive with a huge compression ratio does not exhaust the disk and memory |
| Access to what was uploaded | A check of the right or a signed link with a lifetime | Someone else's file is not reachable at a guessed address |
| Metadata | Removal of geotags and service fields, if others see the file | The served file has no original metadata |

## V10. Outgoing requests and integrations

Domain D5. The server calls an address that the user gave, or trusts what
came from an external system.

| Sign in the document | What must be in the decision | Check |
|---|---|---|
| Loading by a link, a preview, an import, a callback address | A list of the allowed schemes and hosts, internal and service addresses forbidden after name resolution, redirects forbidden or rechecked | An internal network address and the cloud's service metadata address are rejected |
| An incoming webhook | A signature check, a timestamp and a window, replay protection, idempotent processing | A request without a signature, with someone else's signature and a replay of an old one are rejected |
| A response of someone else's API | A check of the schema and the size, treated as untrusted input | An unexpected response does not break processing and does not reach an interpreter |
| Integration credentials | Minimal rights, separate ones per environment, a rotation plan | The key gives no more than the scenario needs |
| Incoming email, messages, files from a partner | A check of the sender, the same parsing as for user input | A forged sender is not accepted |

## V11. Secrets and configuration

Domain D6, D9.

| Sign in the document | What must be in the decision | Check |
|---|---|---|
| A new key, password, token | Where it is stored, who reads it, how it is changed, what to do on a leak | The secret is not in the repository, the client build or the logs |
| A key in the client application | It is considered public: limited by rights and origin, or moved to the server | A key from the client does not open server operations |
| Default settings | No default credentials, debug mode is off, examples and test data are removed | Sign-in with typical credentials is impossible |
| Backups, exports, snapshots | Encryption, closed access, a retention period | A copy cannot be read without the key |
| Environment variables and settings files | File permissions, unreachable through the web server and the error page | A settings file is not served on request |

## V12. The supply chain and the build

Domain D8.

| Sign in the document | What must be in the decision | Check |
|---|---|---|
| A new dependency or image | The reason for the choice, a pinned version, a check for known vulnerabilities in the build | The build fails on a dependency with a critical vulnerability |
| Internal packages | Protection against substitution by a public package of the same name | Installation takes the package only from the specified source |
| The build pipeline | Secrets are unavailable to builds from other people's branches, third-party steps are pinned to an immutable version | A build of an external merge request does not see the secrets |
| Installation scripts, downloading and executing from the network | Forbidden, or a checksum is verified | Installation does not execute arbitrary network code |
| Delivery of updates to the client | A signature and an integrity check | A modified artifact is not installed |

## V13. Business logic and races

Domain D11. Every request on its own is correct; the order and the repeat are what is vulnerable.

| Sign in the document | What must be in the decision | Check |
|---|---|---|
| A debit, a credit, a limit, a one-time action | An atomic check and change, an idempotency key | Two simultaneous requests give one effect |
| A multi-step process | The server checks that the previous steps were completed | A direct call of the last step is rejected |
| The price, the discount, the quantity, the role come from the client | The server computes the value | A value changed by the client is ignored |
| Promo codes, invitations, bonuses | A limit per user and device, protection against mass registration | A repeated use is rejected |
| Mass actions | What distinguishes a human from an automaton and what happens on automation | A script hits the limit before it does damage |

## V14. A model and an agent inside the product

Domain D12. The text the model reads may come from the attacker: a message, a document,
a page, a tool result.

| Sign in the document | What must be in the decision | Check |
|---|---|---|
| The model reads someone else's text | It is separated from the instructions and treated as data | An instruction inside a document does not change the behaviour |
| The model has tools | A minimal list, the rights of the calling user, confirmation by a human for actions with a side effect | An injected instruction does not lead to an action without confirmation |
| The combination: private data, someone else's text and a channel to the outside | At least one of the three is broken | Data does not leave through a link, an image or a tool call |
| The model's output goes into a page, a query, a command | It is handled as untrusted input | Markup and commands from the response are not executed |
| Memory and document search | Isolation by user and tenant, a check of the source of the records | One user's record does not get into another's context |
| The spend on calls | A limit per user and an overall budget | Abuse hits the limit |

## V15. Detection and response

Domain D10. Always gone through.

| Question | What must be in the decision |
|---|---|
| Which security events appear | A failed sign-in, a lockout, a denial of access, a change of rights and credentials, a triggered limit, a rejected signature — with the request identifier and without secrets or personal data |
| What will raise an alert | A spike of sign-in failures, of access denials, of the spend on a paid resource, of requests to service paths |
| How to respond | Revocation of sessions and tokens, blocking an account or a source, key rotation, turning the function off with a flag |
| Who is responsible | The owner of the alert and the order of the first actions |
| What will remain for the investigation | The retention period of the logs and their protection against modification |

If the decision does not answer "how will we know" and "how will we throw them out", every finding above stays
open longer than the attacker needs.
