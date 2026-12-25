# Riyaz | Tutorial and Sarvam service

Beginner lessons for bansuri and guitar, taught one step at a time: understand, watch, listen, sing, play, riyaz. Work on codex/teaching inside teaching/ only. See the [ownership rules](../AGENTS.md), [v1 contract](../contracts/README.md) and [tutorial scope](docs/SCOPE.md).

## Run

Needs Node 20.12 or newer. Run from this folder.

```sh
npm install
npm start
npm test
```

Open [localhost:8787](http://127.0.0.1:8787/). Without a key, lessons run with on-screen text and prepared corrections. To turn on the guru's voice and live corrections, copy .env.example to .env, add SARVAM_API_KEY and restart. Tests use a pretend Sarvam and spend nothing.

## Spending credits

Every line is bought once and kept in .data/, which is not committed. Defaults stop at 800 credits in total and 150 per day. These commands print a cost and stop unless you add `--spend`.

```sh
npm run prepare-content -- estimate
npm run prepare-content -- audition
npm run prepare-content -- translate ta-IN te-IN
npm run prepare-content -- render hi-IN --lesson bansuri-sa-01
```

Audition the voices before choosing defaults in src/voices.mjs. Have a speaker of each language review its lessons, including the hand-written Hindi and Bengali. A deployment starts with an empty .data/, so copy it or render there. Each copy has its own ledger, so split the limit between them.

## Interface for integration

| Route | Use |
|---|---|
| POST /api/v1/coach | The v1 contract, unchanged: English, Hindi, Bengali |
| GET /api/v1/speech/{id} | MP3 for a speechUrl. 503 when speech fails, so keep the text visible |
| POST /api/tutor/coach?voice= | Same message in every language that has lessons |
| GET /api/tutor/languages | Languages and voices on offer |
| GET /api/tutor/lessons?instrument=&locale= | Lesson list and labels |
| GET /api/tutor/lessons/{id}?locale=&voice=&saHz= | Steps and ordered v1 targets. saHz is required for graded flute lessons |
| GET /api/v1/usage | Credits spent and left today |

`buildLesson(id, {locale, saHz})` in lessons/index.mjs is the content builder. The page listens for `riyaz:frame` on its own window, or from the lab embedded at /prototype/. web/attempt.mjs is a stand-in grader with the provisional rules from the project scope. Replace it with the app's grader by keeping `push(frame)`.

## Not yet verified

No live Sarvam call, real flute, real guitar or real microphone has been tested. Voices have not been heard. Native speakers have not reviewed the text. Corrections use pitch and hold time only and ignore finger estimates.
