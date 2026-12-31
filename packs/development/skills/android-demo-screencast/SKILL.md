---
name: android-demo-screencast
description: >-
  Recording a demo screencast of an Android app on the emulator: the story, fictional data, a clean
  status bar, typing Russian text on the on-screen keyboard, screenrecord with time marks, editing
  with captions and an honest note about sped-up parts, checking the finished video. Ships with
  recording and editing scripts. Use it when asked to record a demo, a screencast or a video of an
  Android app at work, show a scenario on the emulator, make a clip for a presentation, a client or
  a store, and also when Cyrillic text cannot be typed on the emulator or the end of a screenrecord
  file is cut off.
metadata:
  version: "1.0.0"
---

# Recording an Android demo screencast

The recipe was verified on one React Native app in December 2026: a Pixel 7 emulator, Android 16
(API 36), 1080×2400, 420 dpi, Gboard, a Mac on Apple Silicon. Another screen needs new key
coordinates. The project's rules outweigh the recipe.

**Result:** an MP4 with captions, the raw recording and a scenario that repeats it with one command.

**Boundaries.** The skill does not permit publishing the clip, signing in to other people's accounts
or showing data of real people. Hand the file to the person, publish it only when they ask.

## 1. Decide what to show

- One story per clip: a person's task → an action → a result. Aim for 60–90 seconds.
- Write down the steps and a caption for each, up to 40 characters.
- Decide who plays the other side: a reply, a consent, an incoming message. Sending them through the API from the scenario is simplest.
- **Do not pass a stub off as the real thing.** When you show AI or search, connect the real model. If you cannot, say so in the video and in the report.

## 2. Prepare

1. **Data.** A local stand or a test environment, fictional people, email in the `.test` domain. A reset to the initial state with one command: there will be several takes.
2. **Keys.** Call an external service with the key the project already uses for it. Do not print it or pass it to the app. Warn the person if takes cost money.
3. **Build.** Release mode, no developer panel, no banners.
4. **Sign in before recording.** The password and the code must not get into the frame.
5. **The Russian keyboard.** Add Russian once: Settings → System → Languages → Add a language. The script then turns the layout on. The commands `setprop persist.sys.locale` and `settings put system system_locales` did not work on Android 16.
6. **Programs.** `adb`, `ffmpeg`, Node 20+, Python 3.8+ with Pillow.

## 3. Write the scenario

Copy [android-demo.mjs](scripts/android-demo.mjs) and [montage.py](scripts/montage.py) into the project's tools. Take the element lookup from the project's end-to-end tests; without them `uiautomator dump` is enough.

```js
import { androidDemo, wait } from './android-demo.mjs';
const demo = androidDemo({ adb: 'adb', id: 'emulator-5554' });
let failed;
try {
  await demo.clean();                          // clock, battery, touches, layout
  await demo.start();
  await openApp(); await tapField();
  demo.mark('type'); await demo.type(RUSSIAN_TEXT, readField);   // readField() returns the text of the field
  demo.mark('send'); await tapSend();
  await waitForResult(); demo.mark('found');   // an API event or a screen element, not a blind pause
  await wait(3000);                            // the viewer reads
} catch (e) { failed = e; } finally {
  await demo.stop('raw.mp4', 'marks.json');    // the recording is needed after a failure too: it shows the cause
  await demo.restore();
}
if (failed) throw failed;
```

- A time mark on every step: captions and speed-ups are built from them.
- Scroll slowly, about a second per gesture. Give 2–4 seconds to read a card.
- Do not turn animations off, unlike in tests.
- A recording is at most 180 seconds long, the limit of `screenrecord`.

**Another screen or language.** Capture it with the keyboard open and pass `keyboard` shaped like `GBOARD_RU`: the first key, the height and the step of each row. `adb shell settings get secure selected_input_method_subtype` shows the layout code once the layout is chosen by hand.

## 4. Edit

```json
{
  "font": "/path/to/Bold.ttf",
  "note": "Demo, the people are fictional",
  "start": 1.6,
  "tail": 5,
  "captions": [[0, "Name: what it is"], [9, "1. Write the task"], [20, "2. Searching · video ×3"], [35, "3. The result"]],
  "fast": [[20, 35, 3]]
}
```

```bash
python3 montage.py raw.mp4 plan.json demo.mp4
```

Times in the plan are seconds of the raw recording. Speed up only the waiting and say so in the caption. Start a caption about an event when the event is visible, not when the request was sent.

## 5. Check

Do not hand over a clip you have not watched. A sheet of frames is a quick way:

```bash
ffmpeg -v error -y -i demo.mp4 -vf "fps=1/5,scale=240:-1,tile=9x2" -frames:v 1 frames.png
```

- [ ] Each caption matches what is on the screen.
- [ ] The last screen stays for at least 3 seconds.
- [ ] No passwords, keys, real people, stray notifications or debug panels.
- [ ] The text is typed without mistakes, the clock agrees with the message times.
- [ ] Speed-ups and fictional data are labelled.
- [ ] The stand and the emulator you started are stopped, the settings are restored.

In the report name the path to the file, its length, what is real, what is substituted and what is sped up.

## Pitfalls

| Symptom | Cause | Solution |
|---|---|---|
| Cyrillic text is not typed | `adb input text` knows only Latin | Taps on the on-screen keyboard, `demo.type()` |
| Garbage is typed instead of Russian | Another layout is open | `demo.clean()` before the field is opened |
| The keyboard disappeared after a settings change | `enabled_input_methods` was overwritten | Change only `selected_input_method_subtype` |
| The first letter is a capital only sometimes | Gboard turns capitals on by itself, but not always, and then Shift turns them off | Compare the field after a capital, `demo.type()` does it |
| The clip ends before the last mark | `screenrecord` does not write a still screen | `tail` in the plan holds the last frame |
| The recording does not open | The process was killed without SIGINT | `demo.stop()` |
| `No such filter: drawtext` | ffmpeg was built without freetype | `montage.py` draws captions with Pillow |
| An element is not found | The feed moved past the result | Search by scrolling both ways |
| The second take goes differently | Data of the first one is left | Reset the stand before every take |

**Not verified:** a physical phone, a tablet, recording with sound, keyboards other than Gboard, the letters yo (U+0451) and the hard sign (U+044A), digits and Latin letters in `demo.type()` — the script stops with an error on them.

The recipe for the app itself is the [mobile-app-from-web](../mobile-app-from-web/SKILL.md) skill, if it is installed.
