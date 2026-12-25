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
| Lessons, order, languages, pass and retry ladder | Camera, microphone, pitch and hole measurements |
| Tutorial screens, diagrams, reference notes, guru voice | Listening for one attempt, grading it, calling the coach |
| Coach and speech service, credit limits | App routes, single origin, contract changes |

An earlier stand-in grader was removed from this folder. It remains in commit 44fd430 at web/attempt.mjs, with tests, if integration wants it.

## Connecting the app

1. Serve the module on the app's origin. Either forward /tutorial/ and /api/ to port 8787, or mount the handler: `createHandler(services())` from server.mjs and src/setup.mjs is a plain (req, res) function.
2. Load a script on the tutorial page, or run it from the app, that connects one function:

```js
import {connectPractice} from '/tutorial/tutor.mjs'
connectPractice(async ({lessonId, instrument, locale, voice, target, previousHz}, {signal, onPitch}) => {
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
| GET /api/tutor/usage | Credits spent and left today |

## Not yet verified

Live Sarvam speech was checked in all six voices, and live corrections once each in English, Hindi and Bengali (25 Dec 2026). No real flute, guitar or microphone has been tested. Native speakers have not reviewed the text. Corrections use pitch and hold time only and ignore finger estimates. The practice hook has been tried with simulated results only.

Design notes and references are in [docs/DESIGN.md](docs/DESIGN.md).
