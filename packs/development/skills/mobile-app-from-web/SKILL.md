---
name: mobile-app-from-web
description: >-
  A recipe for an iOS and Android app on Expo and React Native made from a working web
  application or PWA: questions to the owner, decisions before code, stages from the environment
  to the stores, moving the logic and the theme from a pinned web commit, local build and signing
  of APK and AAB, Google Play and App Store requirements, over-the-air updates, moving to a new
  web version, and a table of pitfalls "symptom → cause → solution" for builds, Hermes, SQLite,
  Keychain, gestures, the keyboard and checks. Use it when asked to make a mobile app, bring a
  site or PWA to phones, build an APK or AAB, prepare an app for a store, move it to a new web
  version or investigate a failure in an Expo app. Works without a web version too: skip the
  stage that moves the logic.
metadata:
  version: "1.0.0"
---

# A mobile app from a web application

The recipe comes from the experience of one app that went from a PWA to Google Play in December
2026. The rules and decisions of the current project outweigh the recipe.

**How to read.** Before you start, read this whole file. Then follow the [stages](references/stages.md)
and do not move on until "Done when" is met. On a failure, look for the symptom in the
[pitfalls](references/pitfalls.md). Before handing out a build, go through the checklist at the end of this file.

**The versions everything was verified on.** Expo SDK 58, React Native 0.88, React 19.3, Reanimated 4.7,
Xcode 26.4, JDK 17, target Android API 36, a Mac on Apple Silicon. On other versions, first
recheck the points about the tools against the Expo documentation.

**What experience has not confirmed.** An iOS build for the store, a physical iPhone, TestFlight, signed
over-the-air updates in the production channel, linking to the domain. The stages mark them
**"not verified"**: do not present that plan as experience.

**Boundaries.** The recipe does not permit deployment, a paid build, a store submission or publishing.
Each of these actions needs a direct instruction from the human.

## Does the recipe fit

| Condition | What to do |
|---|---|
| There is a working web app with offline mode, gestures and its own synchronisation logic | This recipe: take the logic ready-made, write the screens anew |
| The web app is simple, with almost no local data | The recipe fits, but shorten stage 2: the logic can be moved as ordinary modules |
| There is no web app | Stage 2 is not needed. The other stages and the pitfalls apply |
| Showing the site in a shell is enough | The recipe is excessive. Note that the stores may reject an app that only opens a site |

**The main principle.** Behaviour is developed and verified on the web. A version that is already verified is moved to the app. In the native part, verify only what a browser does not have: storage, gestures, the keyboard, the background, navigation, the build.

**How long it took in the original project.** A matrix of 34 rows of screens and states. From the assignment to waves 0–5 being ready took about 10.5 hours in one day, together with the documents, the mockups and the server part, with several agents in parallel. Moving to the next PWA version took about 40 minutes from the owner's command to the commit. Excessive checks ate a noticeable part of the time, see "How much to verify". Store accounts and store review are not included; their speed does not depend on the agent.

## What to find out from the owner before the start

Ask in one list and record the answers in the brief. The first five items change the architecture or take the human's time, so they cannot be postponed.

1. **The app identifier.** `bundleIdentifier` and `package`. It does not change after publishing. The internal build needs its own, so that both can live on one phone.
2. **Store accounts.** Are there Apple Developer and Google Play accounts, are they paid for, who owns them. Without a paid Apple Developer membership there is no TestFlight and no App Store. Ask to renew at once: a human does this step, and it can take days.
3. **Account deletion.** If people can sign up in the app, the stores require account deletion inside the app, and Google also requires a web address for the request. This is server work, often larger than the screens. Start it in parallel.
4. **The reference.** Which exact web commit is being moved, and to which platforms.
5. **Over-the-air updates.** Are they needed from the first release. The server address and the certificate are baked into the build; adding them later takes a new build.
6. Is the feature permanent or behind a flag.
7. Tablets, rotation, minimum system versions.
8. What to hide in the store build: stubs, "coming soon", diagnostics.
9. Analytics, advertising, audience age, countries, the support address.
10. Where to do the design and whether there are design system tokens.

**Tell the owner in advance** what an interim build cannot do. An example of a mistake: the first APK "for our own server" turned out to be the internal variant that sees only test data, and the production server did not know the client yet. The human installed it and saw a refusal.

## Decisions to make before code

| Question | Recommendation | Why |
|---|---|---|
| Logic | One generated file from a pinned web commit | No two diverging implementations of synchronisation. Moving to a new version means rebuilding the file and comparing the screens |
| Screens | Write anew in React Native | Gestures, the keyboard, lists and accessibility feel foreign in a WebView |
| Colours and sizes | Generate from the web's CSS tokens | A manual copy diverges at once |
| Platform | A layer of adapters with the same interface as the browser's | The logic does not know it runs in an app |
| Place of the code | A separate repository | Its own build history; neighbouring projects do not get into the archive |
| Build variants | `internal` and `store`, chosen at build time | The test environment physically cannot reach the users |
| Client on the server | A separate public client without `Origin` | An app has no `Origin`. Do not forge it and do not weaken the check for the web |
| Secrets and data | The refresh token in Keychain and Keystore, the data and the queue in SQLite, the short-lived token in memory | Different levels of protection |
| Local database schema | Extend only | JavaScript can roll back, the database cannot |
| Minimum version | An "Update the app" screen in the **first** build handed out | An old build cannot be taught this |

**Repository structure (an example).**

```text
app.json, app.config.js      settings and build variants
core.config.json             the web commit, the include / pure / exclude lists
tools/core-build.mjs         builds the logic from the commit, --check verifies
tools/theme-build.mjs        builds the theme from CSS
tools/lib/native.mjs         local build, install, launch
tools/lib/stand.mjs          real servers on a temporary database
tools/smoke.mjs              environment check on a device
tools/e2e.mjs                end-to-end scenario on an emulator
src/core/*.generated.js      logic, not edited by hand
src/platform/                storage, secrets, network, background, Intl
src/app/                     controllers without React
src/screens/, src/ui/        screens and shared parts
modules/                     your own native modules
tests/{core,app,ui,stand}/   checks by level
```

## Stages

| Stage | What to get |
|---|---|
| 0. Environment | An empty app in release mode on a simulator and an emulator |
| 1. Check on a device | Dates, cryptography, the stream, the database and the storage work in Hermes |
| 2. Logic and theme | Files built from a web commit, the web tests on the app's adapters |
| 3. Server | A separate client, a minimum version, a local stand |
| 4. The first end-to-end path | Sign-in, writing offline, restart, sending |
| 5. Screens | A closed correspondence matrix |
| 6. Store requirements | Account deletion, questionnaires, permissions, icons |
| 7. Android build | Signed APK and AAB with verified contents |
| 8. Google Play | Internal testing, then a release on instruction |
| 9. iOS | A plan, not verified |
| 10. Updates | Over-the-air updates and moving to a new web version |

The commands, the order and the readiness conditions are in the [stages](references/stages.md).

## How much to verify

The most expensive mistake of the process: the web scenarios were repeated in the app, and verifying one task took hours. The owner stopped it. The amount in force is this.

| When | What to run |
|---|---|
| While working | Tests of the affected part |
| Before a commit | One full local suite: types, lint, comparison of the generated files, logic, screens |
| Synchronisation, sign-in, access or the database changed | Also the stand with real servers and one independent review |
| Before handing out a build | A short path on a device, about three minutes, once per platform |
| A specific native part changed | Only its scenario, with the `--only` key |
| A full pass on a device | Only at the owner's request |

In the native part, verify: storage and stopping the process, the background and the network, Back and gestures, the keyboard and system windows, dates in Hermes, updating over an old version, the snapshot in the app switcher, large font sizes, screen readers, a tablet.

Record a result only after the run has finished, together with the commit. If a run was not done, say so.

## Checklist before handing out a build

- [ ] The owner confirmed the web commit and the platforms.
- [ ] The working folder is clean, the commit is recorded.
- [ ] The server with the new client is already deployed and verified.
- [ ] The variant is right: the identifier, the server address, production or test environment.
- [ ] The version is visible in the settings, `versionCode` or `buildNumber` is greater than before.
- [ ] The signature is the one this way of installing needs. The fingerprint is compared.
- [ ] There are no extra permissions or diagnostics inside.
- [ ] Clean install: sign-in, a write, closing, launch.
- [ ] Install over the previous version with an unsent edit: the session, the data and the queue are intact.
- [ ] The file is saved under a name with the version, its SHA-256 is computed.
- [ ] The owner is told where to install it, what to check and what the build cannot do.

## An assignment to an agent for a wave

```text
Repository: <path>, branch <name>. Web reference: <commit>, read through git show.
Screens: <matrix rows>. Only these files are yours: <list>. Do not change shared parts, ask the lead agent.
Read: the ADR, the matrix rows, the transition tables, the pitfalls and the amount of checks from the mobile-app-from-web skill.
Class: ordinary | dangerous change. Checks: <from the "How much to verify" table>, nothing beyond them.
Comparison: every screen next to the web, both themes, both platforms.
Not allowed: editing generated files, the web app, the production server. Do not publish.
Return: what is done, what is not verified, new pitfalls "symptom — cause — solution", questions to the human.
```

## How to extend

Add a new pitfall as a row in the [table](references/pitfalls.md) only if it was reproduced.
Remove the "not verified" mark after a real pass, and state the versions of the tools. Keep a project's
private details, addresses and names in its own OPS.
