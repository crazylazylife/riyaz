# Riyaz | Tutorial and Sarvam service

Beginner lessons for bansuri and guitar, taught one step at a time: understand, watch, listen, sing, play, riyaz. Work on codex/teaching inside teaching/ only. See the [ownership rules](../AGENTS.md), [v1 contract](../contracts/README.md) and [tutorial scope](docs/SCOPE.md).

## Run

Needs Node 20.12 or newer. Run from this folder.

```sh
npm install
npm start
npm test
```

Open [localhost:8787/tutorial](http://127.0.0.1:8787/tutorial/). Without a key, lessons run with on-screen text and the learner judges each note by ear. To turn on the guru's voice and live corrections, copy .env.example to .env, add SARVAM_API_KEY and restart. Tests use a pretend Sarvam and spend nothing.

## Spending credits

Every line is bought once. Audio, corrections and the ledger live in riyaz-teaching/ inside the common Git directory, so this checkout and the teaching/ folder on main share one budget and nothing can be committed. Set RIYAZ_DATA to move it. Without Git it falls back to .data/. Defaults stop at 800 credits in total and 150 per day. These commands print a cost and stop unless you add `--spend`.

```sh
npm run prepare-content -- estimate
npm run prepare-content -- audition
npm run prepare-content -- translate ta-IN te-IN
npm run prepare-content -- render hi-IN --lesson bansuri-sa-01
```

Audition the voices before choosing defaults in src/voices.mjs. Have a speaker of each language review its lessons, including the hand-written Hindi and Bengali. A deployment starts empty, so copy the data folder or render there. A deployed copy has its own ledger, so split the limit between them.

## Who does what

| Teaching, this folder | Vision and integration |
|---|---|
| Lessons, order, languages, pass and retry ladder | Hand, face, flute-line and hole measurements in prototype/vision.mjs |
| Tutorial screens, diagrams, reference notes, guru voice | Accuracy of those measurements, and the test bench at prototype/index.html |
| Coach and speech service, credit limits | Contract changes |

This page is the one learner screen, by the owner's decision on 26 Dec 2026. The lab at prototype/ is a test bench for tracking.

## Camera checks

The first flute lesson opens the camera, shows the learner beside the picture and continues by itself. It needs the models from `sh setup.sh` at the root. Without them, or without permission, the learner compares with the picture and taps Continue.

| Step | Confirmed by | What it cannot tell |
|---|---|---|
| Hold | Flute line at the lips, each hand along it, slope, head tilt | Thumbs, wrists, shoulders |
| Fingers | Which part of index, middle and ring crosses the flute line | Whether a hole is airtight. The right hand is often hidden and may be marked not checked |
| Lips | Height of the flute line against the mouth | The breath hole itself, how much the lip covers, the angle of the air |
| Blow, riyaz | A steady tone for one second, once and then five times | Which note it is |

An item needs 70% good frames out of those where it can be seen. A correction needs 60% bad ones. Between the two the guru stays quiet.

When every item of Hold, Fingers or Lips has looked right, the learner holds the whole position still for four seconds, with a countdown. At least 80% of frames must be right. The count restarts if a fault, a lost view or a moved flute (5 degrees, or 0.12 face widths) lasts about half a second. A finger joint that cannot be read during the hold is not a fault while that hand stays on the flute.

Limits in web/posture.mjs come from one experienced player's clip and were tried on that same clip, so they are not an accuracy result.

## Doubts

The learner can interrupt with a question, by speaking or with the Ask a doubt button. The guru stops, answers in the lesson's language and returns to the same step. Hands-free listening works in the first flute lesson once the camera is open. In other lessons, use the button.

- web/ears.mjs opens a second, echo-cancelled microphone. web/talk.mjs tells speech from the flute by its low, moving pitch.
- Only the clip of the question is sent, after the page has said so. It goes to Sarvam speech recognition (saaras:v4), and the words go to sarvam-105b-conversations with this lesson's notes. We do not store or log the clip or the question. The spoken answer is cached like any other line.
- The guru is told never to judge the learner's hold or sound in an answer, because it cannot see or hear them there.
- One doubt costs about 0.5 credits. Without a key or credits the button is hidden.

## Replacing the listener

web/practice.mjs listens, grades and calls the coach. Integration can replace it.

1. Serve the module on the app's origin. Either forward /tutorial/ and /api/ to port 8787, or mount the handler: `createHandler(services())` from server.mjs and src/setup.mjs is a plain (req, res) function.
2. Load a script on the tutorial page, or run it from the app, that connects one function:

```js
import {connectPractice} from '/tutorial/tutor.mjs'
connectPractice(async ({lessonId, instrument, locale, voice, target, previousHz, phrase}, {signal, onPitch}) => {
  // Listen for one attempt at target. Call onPitch(hz or null) for the live display.
  // Grade it, then call the existing coach client.
  return {pass, heard, cue} // cue is a v1 cue or null. Return null if nothing can listen now.
})
```

`target` is a v1 target. `previousHz` is the note just played in a phrase, which may still be ringing. Within a phrase, skip the coach when a note passes and return a null cue, so the phrase keeps flowing and no credits are used. Stop when `signal` aborts. To use the chosen voice, or a language outside v1, send the same attempt to /api/tutor/coach?voice= with the coach client's third argument.

| Route | Use |
|---|---|
| POST /api/v1/coach | The v1 contract, unchanged: English, Hindi, Bengali |
| GET /api/v1/speech/{id} | MP3 for a speechUrl. 503 when speech fails, so keep the text visible |
| POST /api/tutor/coach?voice= | Same message in every language that has lessons |
| GET /api/tutor/languages, /lessons, /lessons/{id} | Languages, lesson list, one lesson. saHz is required for graded flute lessons |
| POST /api/tutor/ask?lesson=&step=&locale=&voice= | A doubt as a 16 kHz mono WAV, up to 20 seconds. Returns question and answer |
| GET /api/tutor/usage | Credits spent and left today |

## Not yet verified

Doubts were checked live once in Hindi and twice in English with a computer voice fed straight to the page. Echo from real loudspeakers, a noisy room, accents and Safari are untested, and bass flutes may need the button because their low notes overlap with higher voices. The four-second hold was checked with a clip frozen at six moments, not with a learner.

Live Sarvam speech was checked in all six voices, and live corrections once each in English, Hindi and Bengali (25 Dec 2026). No real flute, guitar or microphone has been tested: the full first lesson and note grading were run with a local clip as the camera and generated tones as the sound. No learner with a wrong hold has been filmed, so corrections are tested on constructed joints only. Native speakers have not reviewed the text. The coach receives pitch and hold time only, never finger estimates.

Finger placement follows [Ninad's bansuri notes](https://ninadbansuri.blogspot.com/2016/03/how-to-play-bansuri.html), which show the flat-finger style. [Fingertip playing is also an accepted style](https://bansurimyousuf.blogspot.com/2011/09/how-to-hold-bansuri.html). We teach one so that the advice is consistent.

The 3D guru in web/art/ is Male_Adult_15 from [Microsoft Rocketbox](https://github.com/microsoft/Microsoft-Rocketbox), [MIT licence](web/art/guru-LICENSE.txt), posed with a bansuri we modelled. Each finger was placed on its hole by calculation, within about 2 mm on average. It is drawn with [three.js](https://threejs.org), MIT licence. Without 3D graphics the learner sees a still picture of it.

Design notes and references are in [docs/DESIGN.md](docs/DESIGN.md).
