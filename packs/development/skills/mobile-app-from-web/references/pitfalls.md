# Pitfalls: symptom → cause → solution

Every row was met in real work. The versions of the tools are stated in the [skill](../SKILL.md).

## Build and tools

| Symptom | Cause | Solution |
|---|---|---|
| Xcode does not see the simulator, the scheme or `actool` fails | The simulator runtime is not of the same version as the Xcode SDK | Install the matching one. Workaround: build targets, not the scheme |
| The build froze for a long time, disk space melts away | Gradle silently downloads its own NDK, about 3 GB | State the installed `ndkVersion` and `sdkDownload=false` |
| CocoaPods complains about the encoding | The locale is not set | `LANG=en_US.UTF-8` |
| Old behaviour on the phone after a "successful" build | The build failed, the previous file stayed in the folder | Check the exit code, the version and the time of the file |
| The build talks to the wrong server | The file was overwritten by another variant | Check the identifier and the address inside the file, keep named copies |
| The APK does not install over the previous one | A different signature | The same key for all builds for the phone. In Expo it is `android/app/debug.keystore` from `prebuild`, not the key from `~/.android` |
| A permission that is not in the settings | The template or a library brought it | `blockedPermissions`, for Face ID — `faceIDPermission: false` |
| The file does not go through in the chat | The APK is over the limit | Give the path to the file. Example: 32–33 MB for arm64 alone |
| The `timeout` command is not found | macOS does not have it | Limit the time in a Node script |

## Hermes and data

| Symptom | Cause | Solution |
|---|---|---|
| The tests pass, on the phone the form hangs forever | Node has a global `crypto`, Hermes does not | `expo-crypto`. Remove the global `crypto` in the test environment. Show in the form an error that happens before the request |
| Dates differ by one letter or a space | Different language data: Android puts the narrow space U+202F, iOS a capital letter of the day | Normalise in the platform layer |
| After a reinstall on an iPhone an old session appeared | Keychain survives removal, the database does not | An installation mark in the database. No mark — erase the keys |
| Data is lost when the secure storage fails | Two storages have no common transaction | Think through the order of writes. A Keychain failure after `COMMIT` does not roll the database back |
| Foreign queries got into a transaction | An ordinary `expo-sqlite` transaction is not isolated | `withExclusiveTransactionAsync` |
| One command was sent twice, "storage: Error" | The Activity was recreated, a second logic was started | One instance per JavaScript environment |
| A change disappeared while the screen was rereading data | An earlier read finished later than the write | A read does not replace what is already being changed or sent |
| A person sees the previous person's data | State stayed outside React | A reset on every change of person, a test for it |
| Thrown to the sign-in screen after a server deployment | "Unknown client" was taken for the end of the session | Treat it as a temporary refusal |

## Screen, gestures, keyboard

| Symptom | Where | Solution |
|---|---|---|
| A solid background instead of dimming under a sheet | Both | `FadeIn` brings the `opacity` of its layer to 1. Give the transparency to a nested layer |
| The top of capital letters with marks above is cut off | iOS | A line taller than the font size, compensate the padding |
| A grid of seven columns shifted | iOS | Do not lay out by wrapping at a fractional width. Each week is its own row |
| A field is under a button or the keyboard | iOS | Scroll to the field yourself: both on focus and on a height change |
| Double padding at the bottom | iOS | The keyboard height already includes the home indicator |
| The keyboard stayed after leaving the screen | Android | Remove the focus before the transition |
| A list jumps when rows are added at the top | Both | A fixed range with heights computed in advance |
| Scrolling opens now at the right place, now at zero | Both | `sharedValue.set()` is not visible at once. Count from the set target, not from `get()` |
| A button disappeared after rotation | Both | Both layouts set the same set of properties with different values |
| Input is erased after rotation | Both | One React tree; the styles change, not the wrappers |
| A gesture conflicts with Back | Both | Give the edges to the system: 24 points. On an iPhone, keep the order of layers yourself |
| A closed invitation link opened again | Android | `getInitialURL()` gives it to every new Activity. Accept it once, tie the mark to the link itself |
| Private data is visible in the app switcher | Both | JavaScript is too late. Android 13+ — `setRecentsScreenshotEnabled(false)`, older — `FLAG_SECURE`, iOS — your own cover on `willResignActive` |
| Text is cut off at a large font size | Android | `maxFontSizeMultiplier` does not limit `lineHeight`, fix it in the shared text component |
| VoiceOver speaks the wrong language or is silent about an error | iOS | Your own labels of states, `announceForAccessibility` |

## Checks

| Symptom | Cause | Solution |
|---|---|---|
| "All tests passed", but the database did not take part | The tests were silently skipped without a database address | Look at the number of skipped tests |
| Hundreds of failures on a new database | The initial schema was not applied | The schema is created in the test setup |
| `node --test` or Jest does not finish | Open connections and timers | `--test-force-exit`, `forceExit` |
| Jest does not start Reanimated | It needs its own environment | A substitute with final values. Check motion on a device |
| The server's response is lost, the launch waits 10 seconds | A synchronous `adb` stopped the server in the same Node process | An asynchronous driver, `am start` without `-W` |
| An empty screen tree or old data | `uiautomator` waits for idle, the previous file stayed | Delete the file before a snapshot. Do not read a screen with a countdown |
| An element is in the tree, a person does not see it | The tree contains hidden layers | Check the bounds and the order, look at the frame |
| Cyrillic is not typed | `adb input text` knows only Latin letters | Latin data; Cyrillic by pasting on iOS |
| The app is online in airplane mode | `adb reverse` keeps working | Stop the server or remove the forwarding |
| Stylus help over a field | Gboard on a clean emulator | Turn off `stylus_handwriting_enabled`, then put it back |
| Random failures, an "isn't responding" window | A build and an emulator run at the same time | Do not combine them |
| A scenario fails late in the evening | The "today" data went past midnight | Set the time, check the scenario around midnight |
| Two frames have the same hash | The screen did not have time to change | Wait for a state, treat equal hashes as an error |
| Web frames look different from what people see | A brand font is installed on the Mac | Load the font explicitly |
