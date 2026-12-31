# Stages

Do not move to the next stage until "Done when" is met. Look for failures in the [pitfalls](pitfalls.md).

## Stage 0. Environment

1. Check the tools.

```bash
node -v; java -version; xcodebuild -version; xcrun simctl list runtimes; ls "$ANDROID_HOME/ndk"; "$ANDROID_HOME/platform-tools/adb" devices; df -h .
```

2. Set the variables. The paths depend on the machine.

```bash
export JAVA_HOME=/opt/homebrew/opt/openjdk@17/libexec/openjdk.jdk/Contents/Home ANDROID_HOME="$HOME/Library/Android/sdk" LANG=en_US.UTF-8
```

```bash
export BUILD_TOOLS="$ANDROID_HOME/build-tools/$(ls "$ANDROID_HOME/build-tools" | sort -V | tail -1)"
```

3. Install the iOS simulator runtime of **the same version as the SDK of the installed Xcode**.
4. Leave at least 8 GB free on the disk. Let the build script check the space itself and stop.
5. Create the Expo project and pin the versions. Run `npx expo-doctor`. Build an empty screen for both platforms locally, without the cloud.

**Done when** an empty app in release mode starts on a simulator and an emulator without Metro.

## Stage 1. Checking the environment on a device — before the screens

Release mode, Hermes bytecode, both platforms. Write a small check that computes examples on the device and compares them with Node.

| What to check | How to tell it works |
|---|---|
| Dates, time zones, `formatToParts`, clock changes, recurrences | They match the reference examples. Spaces and letter case are normalised |
| Cryptography | A known SHA-256 or PKCE example matches. It comes from `expo-crypto` |
| A stream from the server | An event is visible before the connection closes |
| An SQLite transaction | The process is killed in the middle of a write; after a launch either everything or nothing is written |
| The queue | After `force-stop`, the same order and the same keys |
| Secure storage | A write and a read after a restart. The size of the value is measured: some iOS versions refused values above 2048 bytes |
| Reinstall | An old Keychain key does not revive the previous session |

**Done when** every row passed on both platforms, or a replacement is chosen for the one that failed. Do not start the screens earlier: replacing the storage or the dates later touches everything.

## Stage 2. Logic and theme from the web

1. The generator reads files through `git show <commit>:<path>`, not from the working folder: someone else's unfinished edits may be there.
2. Take the order of the files from the `index.html` of the same commit. Assign each file to a group: taken whole, only pure functions taken, not taken. **An unknown new file stops the build.**
3. Wrap each file in a function. Pass `window`, `document`, `localStorage`, `indexedDB`, `fetch`, `crypto` as parameters. Pass `module` as `undefined`, otherwise Metro takes the file down the CommonJS branch.
4. Analyse the free names with Babel. An unfamiliar name is a build error, not a crash on the phone.
5. Keep a lock file next to it: the commit, the hashes of the sources and of the result. `core:check` compares them and is part of the general check.
6. Build the theme from the CSS tokens in the same way, with a contrast check.
7. Run the web's unit tests on three variants: the sources, the built file, the built file after Babel. The storage under them is the app's adapter.
8. List the rules that live inside the screens on the web (for example, the time zone at first sign-in). The generator will not move them; each needs a manual move and its own scenario.

**Done when** the web tests pass on the app's adapters, and one deliberately spoiled byte in the logic file fails `core:check`.

If the web has no complex logic of its own, make a shared package and connect it with an ordinary import. The requirement to pin the commit stays.

## Stage 3. Server

1. A separate public client, PKCE, sign-in without `Origin`. The web's `Origin` check stays as it was; fix this with a test.
2. The minimum version and the store address are in the server's open capabilities response. No response means the app keeps working.
3. Headers with the platform, the version and the build number are for the log. Do not grant rights by them.
4. Extend the API only: old builds live with people for months.
5. Treat the "unknown client" answer with a live session as temporary. **Erase neither the session nor the queue.**
6. If a service checks a list of allowed clients, add the new one before turning on strict mode.
7. A local stand: real servers from the sources, a temporary database, fake sending of codes. Each parallel run has its own database.
8. **First deploy the server, then hand out the build.** Otherwise sign-in fails for everyone.

**Done when** the server tests pass without skips, and after deployment a check with the test marker confirmed sign-in by the new client and the previous behaviour of the web.

## Stage 4. The first end-to-end path

Before the other screens, make one whole path: sign-in → main screen → a new record → an offline edit → closing the app → an offline launch → sending → the same record on the web. Add sign-out, an emergency screen and "Update the app".

Mandatory properties of the launch:

- the logic, the database and the screens load inside `try`. The emergency screen does not depend on them and can look for an update;
- the running app is kept once per JavaScript environment, otherwise a recreated Activity opens a second queue on the same database;
- all state outside React is reset on every change of person;
- going to the background: wait for the queue to be written, close the stream, cover other people's data and secrets before the system takes a snapshot.

**Done when** the path is passed on an emulator and a simulator in release mode. This is the best moment to show the result to the owner.

## Stage 5. Screens

1. Make a matrix: screen, states, the web's source file, platform difference, wave. It divides the work and shows what is forgotten.
2. Work in waves: foundation → end-to-end path → main section → account and settings → wide screen and accessibility → store requirements. Commit after each finished part, if commits are allowed.
3. Give parallel agents files that do not overlap. One agent changes the shared parts (`src/ui`, navigation, the stand).
4. **Compare a screen with the web right after layout**, frame next to frame, in the light and the dark theme. Compare the colours, not only the contents.
5. Look at every screen on both platforms: some defects appear only on an iPhone.
6. For each screen, one short automated scenario: open, do the main action, see what was saved.

**Done when** no row of the matrix is left unmarked and the intentional differences are recorded.

## Stage 6. Store requirements

- Account deletion in the app and a working page on the web. A dropped connection or a `503` does not prove that the account is intact: first ask for the state of the request, then claim anything.
- The privacy policy mentions the app and is reachable from it.
- Extra permissions are removed. Check the finished file, not `app.json`.

```bash
"$BUILD_TOOLS"/aapt2 dump permissions app-release.apk
```

- The database is excluded from backups: `allowBackup: false` on Android, on iOS the attribute is set on the directory before the first file. A restored old queue may repeat long-past commands.
- The data questionnaires are compared with the real headers and bodies of requests. It is easy to forget the permanent installation number, the time zone and the version.
- Diagnostics and test screens did not get into the `store` build. Look for a characteristic string in the uncompressed bundle.
- Icons: iOS — light, dark and monochrome. Android — foreground, background and a monochrome layer.
- The screenshots for the listing are taken from the finished app, with invented data.
- The reviewer needs an ordinary account with permanent password sign-in, without a code from an email. The owner passes the access through the console fields. The password does not get into the repository or the chat.

## Stage 7. Android build and signing

**For your own phone — an APK.** From a clean working copy at the right commit:

```bash
APP_VARIANT=store NODE_ENV=production npx expo prebuild --platform android --clean
```

In `android/build.gradle`, before `apply plugin: "expo-root-project"`, state the installed NDK with the line `ext.ndkVersion = "<version>"`, then:

```bash
cd android && APP_VARIANT=store NODE_ENV=production ./gradlew :app:assembleRelease -Pandroid.builder.sdkDownload=false -PreactNativeArchitectures=arm64-v8a --no-daemon
```

The file is `android/app/build/outputs/apk/release/app-release.apk`. **The path is the same for all variants**, the next build overwrites it. Copy the file under a name with the version and check at once what is inside:

```bash
"$BUILD_TOOLS"/apksigner verify --print-certs app-release.apk
```

```bash
"$BUILD_TOOLS"/aapt2 dump badging app-release.apk
```

**For Google Play — an AAB.**

1. Take a clean copy of the commit through `git archive`. The variables of the stand and of updates are not set.
2. After `prebuild`, in `android/app/build.gradle` replace `signingConfig signingConfigs.debug` of `release` with `signingConfig null`: the Expo template signs a release with the debug key.
3. Build `./gradlew :app:bundleRelease`, without limiting the architectures.
4. Sign with the upload key. The password comes only from a file: in the arguments it is visible in the process list.

```bash
"$JAVA_HOME/bin/jarsigner" -keystore upload.p12 -storetype PKCS12 -storepass:file password.txt app-release.aab <alias>
```

5. Check: `jarsigner -verify -strict` with the same keystore and key name (without them a self-signed upload key gives warnings), the certificate fingerprint, `bundletool validate`, the identifier and `versionCode` in the manifest.
6. Record the commit, the web version, `versionCode`, the SHA-256 of the file and of the certificate.

**The upload key** is created once and kept by the owner outside Git and outside this machine. Exclude the folder from Git **before** creating the key. Generating it again gives another pair, and Google rejects the update. Every new upload needs a greater `versionCode`, even if the previous file was not published.

**Signatures are incompatible.** An APK with the debug key and the version from Google Play do not install over each other. Removing the app erases unsent edits: wait for synchronisation first.

## Stage 8. Google Play

1. Create the app, fill in the listing, the questionnaires, the rating and the reviewer's access. The console opens some questionnaires only after others.
2. Upload the AAB to internal testing, install it on a real phone and go through sign-in, a write and synchronisation.
3. Submission for review and publishing are a separate "yes" from the owner. Check the countries, the rollout share and the managed publishing mode.
4. Raise the minimum version on the server only after the new build is available to everyone.

In the original project, installing through internal testing before the submission was skipped. Do not repeat this.

## Stage 9. iOS — not verified

A build for the simulator does not install on a real iPhone. TestFlight and the App Store need an active Apple Developer membership, a certificate and a profile. The assumed order: renewal → a record in App Store Connect → a signed build (Xcode or EAS) → TestFlight → a physical iPhone → Apple's review. Start with the shortest check: a signed empty build on the owner's phone. Add the experience here.

## Stage 10. Updates and a new web version

**Over-the-air updates** change only JavaScript and images. A native module, a permission or an SDK version needs a new build.

- `runtimeVersion` with the `fingerprint` policy. The fingerprint also includes the `scripts` section of `package.json`: editing a command cuts finished builds off from updates. Decide before the release whether to exclude it.
- Reject with an error a `store` build that has an update address but no certificate.
- The automatic rollback works only if the new version crashed before the first screen. So load the logic and check the database before it.
- Do not restart the app with an open form or an unwritten queue.
- A signed production channel is **not verified**.

**Moving to a new web version:**

1. The owner confirmed the commit and the platforms.
2. `core:build` and `theme:build` at the new commit. Sort out the new files and names.
3. Run the tests **without touching the screens**: you will see what the logic itself broke.
4. Take the difference of the web's screen files between the commits and spread it over the matrix.
5. Find the code in the app that reads the queue and the snapshot bypassing the logic. It breaks silently.
6. Check an update over the previous version with a **non-empty** queue. Take the old logic from Git.
7. An independent review if synchronisation, access or sign-in changed.
