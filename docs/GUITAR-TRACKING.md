# Guitar tracking and teaching handoff

Start with the existing first-string lessons. Use the learner's laptop camera and keep the current tutorial at /tutorial/. The guitar may fill the image without the learner's face. The first milestone is a browser measurement module. The tutorial still grades pitch only.

| Lesson | Existing target | Visual question to validate later |
|---|---|---|
| guitar-hello-01 | Hold the instrument | Can we see the nut, first three frets and both hands? |
| guitar-e-01 | Open high E4, 329.63 Hz | Is the first string clear of fingers? |
| guitar-f-01 | F4, 349.23 Hz | Is the index tip just behind fret 1 on that string? |
| guitar-g-01 | G4, 392 Hz | Is the ring tip just behind fret 3? |
| guitar-efg-01 | E F G F E | Do the fingers move in time with each attack? |

## Development path

| Stage | Bansuri precedent | Guitar work and exit check |
|---|---|---|
| 1. Hands and fingers, implemented | Full image and a second pass for a missed hand | Track two palms and all five fingertips. Replay single-hand views, mirrored orientation, motion and dropped frames. Validate on a real laptop next. |
| 2. Instrument geometry, next | Follow the two shaft edges | Find both neck edges, nut and fret wires. Estimate perspective, headstock direction and scale from the observed fret spacing. Withhold roles on uncertain views. Test acoustic, electric, left-handed and mirrored players against labelled corners and fret lines. |
| 3. Stable positions | Project six holes and request a roll when needed | Map the strings and frets into neck coordinates, smooth across frames and reset on cuts. Ask for a brief view of the first three frets only after sustained missing geometry. Measure error relative to local string spacing before assigning strings. |
| 4. Fingering | Separate lift, visible aperture and apparent contact | Compare fingertip distance to the first string and fret wire. Test hovering, hidden tips, wrong string, wrong fret and slides. Report false corrections and unknowns separately. A single camera cannot prove pressure. |
| 5. Teaching | Check pitch independently from posture | Pair stable placement with microphone onset and sustained pitch. Test silence, buzz, alternate strings producing the same pitch, and denied camera access. Preserve pitch-only fallback. Review independent learner footage before enabling visual corrections. |

## Shared responsibilities

Vision owns prototype/guitar.mjs, replay evaluation and regression tests. Teaching owns camera permissions, lesson timing, localised guidance, drawing and Sarvam. Teaching can use this local API for diagnostics in the existing camera loop. Do not route guitar frames through flute analyse() or posture(). No new screen is needed. Record each change on the [shared board](../PROGRESS.md).

```js
// Once per camera session, using the same vision module and models as bansuri.
const tracker = tools.guitarTracker()
const result = tracker.detect(still, models, performance.now())
for (const hand of result.hands) {
  const {id, role, points, tips} = hand
  // tips.index and tips.ring are [x, y] in raw canvas pixels or null.
}
tracker.reset() // on stop, seek, camera or instrument change
```

Use one tracker per stream. Status is lost, ambiguous, one or two. Missing hands disappear immediately. IDs associate nearby observations across gaps up to 300 ms. They are temporary, can switch during crossings and never identify learners. The 21 points follow MediaPipe order. Named tips are thumb, index, middle, ring and little. In-frame tips can still be inferred under occlusion. Mirror once for display. Role defaults to null. With a known raw image headstock side, pass {headstock: 'left'} or {headstock: 'right'} to the factory. Only separated hands get provisional fretting and picking roles. This module does not detect a guitar.

Keep v1 unchanged. Guitar holes remain null and visionVerified stays false. Keep media and coordinates local. Send only the current permitted attempt fields. Any future contract proposal needs joint review.

## First replay

Chrome, 960 px canvas width, 60 displayed samples per excerpt. Compare the same model on the full image with the tracker using overlapping side crops when fewer than two hands appear. These counts describe model output. They do not measure correct finger identity, frets or contact.

| Source | Full image, two hands | Tracker, two hands | Tracker, one hand |
|---|---:|---:|---:|
| [Seated strumming](https://www.youtube.com/watch?v=5rcCiXqAShY&t=306s) | 28 | 59 | 1 |
| [First string](https://www.youtube.com/watch?v=rQfSfzPZaus&t=6s) | 0 | 0 | 59 |
| [Fretting close-up](https://www.youtube.com/watch?v=329ZLlr1jRk&t=60s) | 0 | 0 | 60 |
| [Exercise with a camera cut](https://www.youtube.com/watch?v=jqw-BOxzRzE&t=157s) | 33 | 35 | 25 |
| [Talking and amplifier cutaways](https://www.youtube.com/watch?v=8AMFhkbRx4g&t=200s) | 8 | 8 | 0 |

The two close-ups show one hand. The final clip includes gesturing, which reinforces the need for a neck check. Mean tracker processing time by clip ranged from 50 to 66 ms on this development machine. Run node --test tests/guitar.test.mjs for deterministic checks. Private replay media is excluded from Git.
