---
name: web-video-publish
description: >-
  Publishing a video on a web page: preparing the MP4 and the poster with ffmpeg, uploading to a CDN
  with a version in the name, CSP media-src and img-src, an accessible player with a play button,
  muted autoplay and a fallback text, checking it in production. Ships with the player code and the
  preparation and check scripts. Use it when asked to put a clip, a demo, a screencast or a background
  video on a landing page or in docs, upload a video to a CDN, build or fix a player, and also when a
  video does not play: an empty frame, a CSP block, broken seeking, no start in Safari or on an
  iPhone, the old clip still showing after a replacement.
metadata:
  version: "1.0.0"
---

# Publishing video on web pages

The recipe was put together in December 2026 on two landing pages with short silent demos. The project's rules outweigh the recipe.

**It fits** clips of up to a couple of minutes in a single MP4 file. Long video, a choice of quality and
download protection need HLS or a video host.

**Boundaries.** An upload to a CDN is a publication: the clip may stay in caches even after deletion. Upload
when the person has asked for it, and only what you have watched yourself. The skill does not permit widening
`script-src` and `style-src`.

## 1. Watch the clip

```bash
ffmpeg -v error -y -i demo.mp4 -vf "fps=1/3,scale=240:-1,tile=6x2" -frames:v 1 frames.png
```

Look for real people, emails, phone numbers, keys, stray notifications. Found any — stop and ask. A sheet of
12 frames covers 36 seconds; use a larger step for a longer clip.

## 2. Prepare the files

```bash
node scripts/prepare-video.mjs demo.mp4 out demo-search-v1 --width 720 --poster 9
```

[prepare-video.mjs](scripts/prepare-video.mjs) makes H.264 yuv420p with `faststart`, strips metadata and sound
(`--audio` keeps it), cuts the poster and prints the size for the markup. The clip is already compressed — add `--copy`.

- **The poster** is a telling frame, not the first one: clips often start empty. Everyone sees the poster, not everyone plays the clip.
- **A version in the name** is required. CDNs often serve files with a long cache and `immutable`: visitors
  would see an overwritten file weeks later. A new clip is `-v2`.
- Keep the MP4 out of git unless the project has decided otherwise.

## 3. Upload to the CDN

Take the path and the method from the project's documents, leave the neighbouring files alone. Link to the final
address without a redirect: CSP checks both the original domain and the one it leads to.

## 4. Open the CSP

Find the policy in force: `curl -sI https://site.example/ | grep -i content-security`. Without `media-src`
the browser falls back to `default-src`, and a clip from the CDN silently does not load.

```text
media-src 'self' https://cdn.example.com; img-src 'self' https://cdn.example.com
```

The poster needs `img-src`. The mask `https://*.example.com` does not include `example.com` itself: if you need both, write both.
With `style-src 'self'`, `style="…"` attributes and `<style>` do not work: keep the layout in classes.

## 5. Insert the player

Take [player.html](assets/player.html), [player.css](assets/player.css) and [player.js](assets/player.js).
Put in your own addresses, sizes, texts and colours. In React and Vue move the logic into a component and keep the behaviour.

| Mode | When | How |
|---|---|---|
| By button, the default | a demo, a screencast, a clip with sound | as in the sample; with sound remove `muted` |
| Autoplay | a short silent clip that is clear without text | `data-video-autoplay` on `figure`, `loop` on `video` |

What the player guarantees and why it must not be lost:

- **Nothing but the poster is downloaded before the press:** `preload="none"`.
- **There is one button.** The script hides the native controls until the start: an iPhone draws its own button over the frame. Without the script they stay.
- **The button is visible on any frame:** the poster around it is dimmed.
- **The space is reserved in advance:** `width` and `height` in the markup.
- **`playsinline`**, otherwise an iPhone opens the clip full screen.
- **A fallback text** on an error and after 12 seconds of silence from the CDN. The countdown starts only after the start: with `preload="none"` nothing loads before it, and the timer would fire for everyone.
- **Blocked autoplay is not a failure:** `NotAllowedError` brings the button back.
- **Autoplay happens once**, when the clip is visible. It does not resume after a manual pause. With `prefers-reduced-motion` the button is shown instead.
- **Accessibility:** `aria-label`, the caption through `aria-describedby`, the focus moves to the clip after the press. If there is speech, add captions with `<track kind="captions">`. From another domain they need `crossorigin` and CORS.

## 6. Check

After the page is deployed:

```bash
node scripts/check-video.mjs https://site.example/ https://cdn.example.com/demo-search-v1.mp4 https://cdn.example.com/demo-search-v1.jpg
```

[check-video.mjs](scripts/check-video.mjs) looks at the response, the type, partial content, the cache and the CSP.
Then the browser, on the production address with the CSP on:

- [ ] A press starts the clip: `currentTime` grows, `videoWidth` is above zero.
- [ ] Seeking works, the console has no CSP errors.
- [ ] Width 320–390 px: no horizontal scroll, the button fits.
- [ ] Failure: change `src` to an address that does not exist and **press the button** — the text appears. Without the press nothing happens, and that is not a bug.
- [ ] Keyboard: the button can be reached, the focus is visible.

In the report name the addresses, the size, the start mode and what was not checked.

## Pitfalls

| Symptom | Cause | Solution |
|---|---|---|
| An empty frame, `violates … media-src` in the console | The CDN is not in the CSP | Step 4 |
| Plays locally, not in production | The local server sends no CSP | Check with the production headers |
| The layout from a prototype fell apart | CSP blocks inline styles | Classes in a file |
| The old clip after a replacement | A long cache, `immutable` | A new name with `-vN` |
| Does not play in Safari, no seeking | The server does not answer `206` to `Range` | Turn it on at the CDN; a plain send of a file from memory cannot do it |
| Starts only after a full download | `moov` is at the end of the file | `faststart`, the script does it |
| Sound but no picture | HEVC or yuv444 | Re-encode without `--copy` |
| Everyone gets the fallback text after 12 seconds | The timer starts before the press | Count after `play()` |
| Autoplay does not fire | No `muted`, battery or data saving | The button instead of the clip, this is normal |

**Not verified:** a real iPhone and Safari, clips with sound and captions, HLS. The advice on them comes from
browser documentation. Checked in Chromium at widths of 320–1440 px.

The [android-demo-screencast](../android-demo-screencast/SKILL.md) skill, if it is installed, helps to record the clip itself.
