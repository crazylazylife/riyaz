# Riyaz | Tutorial and Sarvam service

Beginner lessons for bansuri and guitar, taught one step at a time: understand, watch, listen, sing, play, riyaz. Work on codex/teaching inside teaching/ only. See the [ownership rules](../AGENTS.md), [v1 contract](../contracts/README.md) and [tutorial scope](docs/SCOPE.md).

## Run

Needs Node 20.12 or newer. Run from this folder.

```sh
npm install
npm start
npm test
```

Open [localhost:8787](http://127.0.0.1:8787/) for the first page, which leads to the lessons at /tutorial/. Sample prices are at /pricing; no payment is taken anywhere. Without a key, lessons run with on-screen text and the learner judges each note by ear. To turn on the guru's voice and live corrections, copy .env.example to .env, add SARVAM_API_KEY and restart. Tests use a pretend Sarvam and spend nothing.

## Spending credits

Every line is bought once. Audio, corrections and the ledger live in riyaz-teaching/ inside the common Git directory, so this checkout and the teaching/ folder on main share one budget and nothing can be committed. Set RIYAZ_DATA to move it. Without Git it falls back to .data/. Defaults stop at 800 credits in total and 150 per day. These commands print a cost and stop unless you add `--spend`.

```sh
npm run prepare-content -- estimate
npm run prepare-content -- audition
npm run prepare-content -- translate ta-IN te-IN
npm run prepare-content -- render hi-IN --lesson bansuri-sa-01
```

Audition the voices before choosing defaults in src/voices.mjs. Have a speaker of each language review its lessons, including the hand-written Hindi and Bengali. `npm run prepare-content -- bundle` copies the lesson lines already bought into voices/, which ships with the app, so they cost nothing there. The greetings on the first page (web/greetings.mjs) must be among them, and a test checks that. A deployed copy has its own ledger, so split the limit between them.

## Public link on Railway

teaching/Dockerfile builds the whole app from the repository root. RIYAZ_PUBLIC=1 is set there and lowers the limits. Nothing is deployed yet.

1. On the Hobby plan, make a project from this GitHub repository, branch main, with the root folder left as it is.
2. Under Variables add `RAILWAY_DOCKERFILE_PATH` = `teaching/Dockerfile` and `SARVAM_API_KEY`. Type the key there yourself. Never commit it.
3. Attach a volume at `/data`. It keeps the ledger. Without a volume the shared key is not used at all, because each restart would forget what was spent.
4. Under Networking, generate a domain. The first page is at / and the lessons are at /tutorial/. The camera and microphone need its https address.
5. Set a spending limit in Railway's usage settings.

| Limit on the public link | Default | Variable |
|---|---|---|
| All visitors, in total | 200 credits | SARVAM_BUDGET_CREDITS |
| All visitors, per day | 40 credits | SARVAM_DAILY_CREDITS |
| One visitor, per day | 8 credits | SARVAM_VISITOR_CREDITS |

A visitor is known by network address (Railway's X-Real-IP), so people on one network share the 8. The count is in memory and starts again on a restart. We have not confirmed that the address cannot be faked, so the daily and total limits are the real protection. When credits run out, lessons go on with text and the bundled lines.

Visitors can use their own Sarvam key, on the page where they choose an instrument or under Settings. The server checks it with an empty request, which Sarvam refuses before billing, and gives it back as a cookie that page scripts cannot read, for 12 hours. It is sent to this server with each request and used for that request only. It is never logged or written to disk, and neither is speech bought with it. Nothing is charged to our ledger.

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

When every item of Hold, Fingers or Lips has looked right, the learner holds the whole position still for two seconds, with a countdown. At least 80% of frames must be right. The count restarts if a fault, a lost view or a moved flute (5 degrees, or 0.12 face widths) lasts about half a second. A finger joint that cannot be read during the hold is not a fault while that hand stays on the flute.

Limits in web/posture.mjs come from one experienced player's clip and were tried on that same clip, so they are not an accuracy result.

## Settings, flute key and voice

- Settings holds the lesson language, the guru's voice, replying in the spoken language, left-handed guitar and the visitor's own Sarvam key. All but the key are kept in this browser.
- web/keys.mjs lists 25 flute keys, long and short flutes, C sharp included. "Find it by listening" names the key from the learner's Sa. In the Sa lesson, two steady notes 30 to 145 cents from the chosen key make the guru adopt the flute's own Sa and say so.
- Aparna is the guru in every language by default, the owner's choice on 27 Dec 2026. Turning off "Keep the same voice in every language" gives each language its own voice. Any Bulbul persona can speak any of the languages. Three voices were tried in five languages on 27 Dec 2026. Saaras understood at least 14 of 15 words in each sample, and the pitch range stayed close to the native voices. Accent was not judged. Outside English, Aparna's lines are bought when first played, because voices/ holds each language's own voice.
- Bengali lines and all spoken answers use a livelier delivery (temperature 0.8). Fixed English and Hindi lesson lines keep 0.5, so lines already bought are not bought again.

## Basics and Music

Each instrument has two sections. Basics teaches the notes. Music has three tunes, each cut into short parts and then whole. A learner can tap any part at the top and start there.

- Flute: Hot Cross Buns, Mary Had a Little Lamb (three-note version), a short turn of Raag Bhupali with low Dha. Guitar: an evening tune written for this course, Ode to Joy, Mary Had a Little Lamb. The last two add C and D on the second string.
- web/follow.mjs waits for each right note and marks a wrong one. It does not judge rhythm. All of it runs in the browser, without Sarvam.
- A note that is new in the lesson and does not come by itself is explained aloud: which finger, string and fret, or which holes. After seven more seconds the guru says it once more and plays the note. Playing the note cuts the guru short, and it counts. These lines are the ones from Basics.
- Asking to hear the tune again plays the whole part. One note is played only when it is named.
- On the guitar video the finger advice stays at the bottom. A request to move back is shown above it.
- The camera follows the fingers in tunes too. Flute: the note's hole pattern on the video, and an arrow on a wrong finger once a note has been due for 1.2 s, spoken if it lasts. Guitar: the string and the place behind the fret are marked on the learner's own neck, when prototype/neck.mjs finds it. That is a mark to aim for. The sound decides, and no finger on the guitar is called wrong.
- The picture joins the open microphone, so turning the camera on does not lose a note. Without a camera the tune goes on by sound.
- Add a tune with one `tune(...)` line in lessons/index.mjs, written as note:beats, plus its title and introduction in each language.

## Playing over the guru

A note can cut the guru short only in the steps where the learner plays: Play, the parts of a tune, and the first lessons' blowing, tuning and plucking. There it stops when a note is played over its voice, corrections included. While it explains or shows, it ignores notes, but it can be spoken to (see below). Before 27 Dec 2026 any stray sound there started the step again, so a step could go round without end. In a simulated room, with one player's recorded flute at its real loudness over the guru's real voice, 28 of 28 notes were noticed while the echo was up to about one and a half times as loud as the flute, and 22 of 28 at about three times, with no false stop in 63 s of the guru alone. It has not been measured in a real room. A note noticed this way counts from its beginning. The guru answers after a note has ended, and the end of a judged note is not taken for a new try. A breathy moment does not end a note.

## Session logs

On your own machine every visit writes a log to `.data/logs/`, one file per page load, named by local time: steps, what the guru says, notes heard and how they were judged, camera and tracking load times, frames per second, what the camera saw, answers and errors. `<date>-server.log` lists the requests with their status and time. The newest 40 sessions are kept, and Git ignores the folder.

Logs hold events and numbers only, never sound, pictures, the learner's words or keys. With `RIYAZ_PUBLIC=1`, as in the Dockerfile, logging does not exist: no file is written, the address answers with an error and the page sends nothing. The server prints which it is when it starts.

## Languages

English, Hindi and Bengali are hand-written. Marathi, Gujarati, Punjabi, Odia, Tamil, Telugu, Kannada and Malayalam were added on 27 Dec 2026 and are marked **beta** on the page, because no speaker has reviewed them.

- src/translate.mjs writes the lines with sarvam-105b-conversations and the lesson titles with Sarvam Translate (mayura:v1). Most titles were then rewritten by hand because they came back half in English. Checks refuse a line with a lost {slot}, a changed guitar note, a leaked foreign word, the wrong script or a missing sentence. Only refused lines are asked for again.
- The checks cannot catch a wrong meaning. We read the first flute lesson and the finger and string directions of the others, and corrected what was wrong by hand, for example "breathe in" for "blow", and the wrong finger in Telugu. The remaining lines have only passed the checks.
- Speech for the first flute lesson is bought and ships in voices/. Other lines are bought when first played.
- Sarvam sometimes takes short Hindi for Marathi, so a Marathi reply is given only in a Marathi lesson.
- To take a language out of beta, have a speaker review lessons/locales/, then change isBeta in src/voices.mjs.

## Guitar lesson

The first guitar lesson covers the parts, the hold, tuning the thinnest string, one pluck and five plucks. It uses the vision module's guitarTracker to see two hands apart, one at the neck and one at the strings, and marks the finger to use in later lessons. It does not see the neck, strings or frets, so notes and tuning are judged by sound only.

## Directions on the learner's video

The models load while the learner is still choosing a lesson. Every lesson with notes opens the camera at its first step; the first lesson of each instrument asks for it with a button. Once the camera is open in a flute lesson it stays open, through every step and into the next lesson, until the learner turns it off at the top or leaves the lessons. web/tutor.mjs runs one tracking loop (watch). web/directions.mjs draws on the video: a line where the flute should be, arrows for the way to move, and the current note's six holes above the fingers. The short six-hole scan is shown the same way, and a saved scan serves every later note while the camera is open.

- Sight in web/posture.mjs picks one direction at a time. Most of the last 1.8 seconds must agree, and it stays until put right.
- Hole directions follow the vision module's findings: lifts are read well, covered holes often are not. An unknown hole is never corrected, and a lifted finger is not called badly placed. When the right note sounds, fingers and lips are not corrected.
- "Face the camera" and "Bring the flute to this line" need proof: nobody in view, or hands clearly away from the mouth. A hand at the far end of the flute is often found as a second, weaker face, which used to stop all measuring. clearFaces drops it. On 113 frames of one learner's recording the flute was then found in 75 instead of 16, and the false prompts while holding and blowing went from 51 frames to none.
- If the arrow is not enough, the guru says the matching line, at most twice in a step and not within 12 seconds of the last one.
- These are estimates to guide the learner. They never decide whether a note passes, and never reach the coach. visionVerified stays false.

## Looking back at today

"Look back at today's practice", on the lesson list, shows how each try at a note went, which parts took longest, and a plan for tomorrow with three lessons to tap. The next day the plan is at the top of the list.

- web/diary.mjs keeps the day in this browser only: the result of each try, seconds per step, and which corrections of the hold were given. It starts afresh each day. Time is counted while a lesson is open and not paused, ten minutes per step at most.
- The dots and times are drawn from the diary. For the words and the plan, counts and seconds go to /api/tutor/review. src/review.mjs picks the weakest notes, the longest parts and the advice, and [Gemma 4 31B](https://docs.sarvam.ai/api/token-factory/models/gemma-4-31b.md) (`gemma4`) from Sarvam's Token Factory writes them in the learner's language and chooses the lessons.
- A reply is refused if it leaves out a mistake, names an unknown lesson, writes digits or is in the wrong script. It is asked for once more, then the page shows the notes and times alone.
- One review costs about 0.07 credits, measured on 28 Dec 2026. It is asked for only by the button, and again only after more practice. "Listen" buys speech for the main points.
- Tried on sample days in English and Bengali, not yet on a learner's real day. No speaker has reviewed the other languages.

## Sarvam calls

Lesson lines, tips and corrections are our own text, bought as speech once and then played from disk. Practising calls no chat model. SARVAM_REWRITE_TIPS=1 lets the model word corrections again. Everyday requests such as "next" or "play that again" are matched here after transcription. After five clips in a row that were not meant for the guru, listening rests until the learner taps it.

## Speaking to the guru

The learner's hands are on the instrument, so the guru listens whenever a lesson is open. It decides whether something was meant for it, then answers or acts: play the note (again, or slower), say it again, next or previous step, next or previous lesson, look at the hold again, pause, carry on. This works in every step, also over the guru's voice: it pauses, and if the words were not meant for it, the line goes on from half a second before the pause. After an answer the line is told again, once per step at most.

In a simulated laptop speaker with no echo removal at all (29 Dec 2026, one computer voice, one try each), "Go to the next section please" was heard over the guru when it was as loud as the guru's echo or twice as loud, and missed at half. The guru did not interrupt itself. Not measured in a real room. The Ask a doubt button silences the guru first. It is shown in the teaching steps and whenever listening is turned off at the top.

- web/ears.mjs opens a second, echo-cancelled microphone. [Silero VAD](https://github.com/snakers4/silero-vad) (MIT licence, from the @ricky0123/vad-web package, run with onnxruntime-web) finds speech in the browser. web/talk.mjs adds a pitch check, because the model alone mistakes long low flute notes and humming for speech. If the model cannot load, the pitch check works alone.
- In the steps where the learner plays, they can speak or play over the guru. web/talk.mjs measures how much of the guru's own sound comes back into the microphone, and takes only what is louder for the learner. The guru goes quiet at once and carries on if it was mistaken. Speech that stops together with the guru and repeats its line is treated as its own echo.
- A note played over the guru is found by comparing the microphone's spectrum with the guru's own sound (Join in web/talk.mjs). It is taken after about half a second, without pausing the guru first. In simulated rooms with 12 real voice lines and a real flute tone there were no false alarms. A normal note was heard in 12 of 12 at low and moderate echo, but in 4 of 12 with very loud speakers. Headphones avoid this.
- The answer comes in the language the learner spoke: any language that has lessons. Lessons stay in the language chosen under Settings unless the learner asks to change it. Settings can turn this off.
- Sarvam's streaming speech recognition has its own voice detection, but it would need the open microphone sent to it all the time. Here only clips with speech leave the browser, after the page has said so.
- A clip goes to Sarvam speech recognition (saaras:v4), and the words go to sarvam-105b-conversations with this lesson's notes. It returns an action, and the page carries it out. We do not store or log the clip or the words. A spoken answer is cached like any other line.
- The guru never judges the hold or sound in an answer, because it cannot see or hear them there. A request to check the hold runs the camera check. From a later flute lesson the learner is taken to that check and brought back afterwards.
- Every clip of speech costs a little, also when it is ignored: about 0.03 credits, or about 0.5 with a spoken answer. Without a key or credits listening is off.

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
| POST /api/tutor/ask?lesson=&step=&locale=&voice=&doing=&called= | Speech as a 16 kHz mono WAV, up to 20 seconds. Returns an action (or ignore), the words heard, and an answer, note or part when the action has one |
| POST /api/tutor/review?locale=&voice= | A day's counts and seconds. Returns what went wrong, what took time and a plan |
| POST, DELETE /api/tutor/key | Check and use a visitor's own Sarvam key, or remove it |
| GET /api/tutor/usage | Credits spent and left today. On the public link only whether Sarvam is on |

## Not yet verified

Interrupting, retuning and the guitar lesson were checked in a browser with a simulated microphone and generated notes, not with real loudspeakers, a guitar or a guitarist. The guitar hold was checked on a picture of a flute player, whose two hands are also apart.

Video directions were checked on one experienced player's clip, not on a learner. A flute held very steeply can be followed wrongly, so the arrow may name the fingers instead of the slope. The six-hole scan has only passed synthetic tests. Guitar tracking finds hands and fingertips only.

Speaking to the guru was checked live with computer voices fed straight to the page, and its decisions with 44 written sentences in English, Hindi and Bengali. Flute, guitar and humming were tested as generated tones only. Interruptions were tested with the guru's sound mixed into the microphone at two levels. Someone speaking more softly than that echo may be missed. Real loudspeakers, a noisy room, accents and Safari are untested. The four-second hold was checked with a clip frozen at six moments, not with a learner.

Live Sarvam speech was checked in all six voices, and live corrections once each in English, Hindi and Bengali (25 Dec 2026). No real flute, guitar or microphone has been tested: the full first lesson and note grading were run with a local clip as the camera and generated tones as the sound. No learner with a wrong hold has been filmed, so corrections are tested on constructed joints only. Native speakers have not reviewed the text. The coach receives pitch and hold time only, never finger estimates.

Finger placement follows [Ninad's bansuri notes](https://ninadbansuri.blogspot.com/2016/03/how-to-play-bansuri.html), which show the flat-finger style. [Fingertip playing is also an accepted style](https://bansurimyousuf.blogspot.com/2011/09/how-to-hold-bansuri.html). We teach one so that the advice is consistent.

The 3D guru in web/art/ is Business_Male_06, with recoloured clothes and skin, from [Microsoft Rocketbox](https://github.com/microsoft/Microsoft-Rocketbox), [MIT licence](web/art/guru-LICENSE.txt), posed with a bansuri we modelled. Each finger was placed on its hole by calculation, within about 2 mm on average. It is drawn with [three.js](https://threejs.org), MIT licence. Without 3D graphics the learner sees a still picture of it.

Design notes and references are in [docs/DESIGN.md](docs/DESIGN.md).
