# First proof of concept | Field test

**Budget the first 60 minutes** — 10 minutes for framing and playback, 15 for reference capture, 15 for isolated notes and 20 for a second take and review. [Start the browser lab](../README.md).

## Reference videos

- [Flute Sargam Tutorial — finger placement](https://www.youtube.com/watch?v=BQkrHLE3hRY) is a candidate for seeing the fingers move.
- [Beginners Flute Lesson 5 — Sa Re Ga Ma](https://www.youtube.com/watch?v=LwA0CWgVzjY) is a candidate for comparing the first few notes.

These were selected from public titles and descriptions. Framing, audio quality, reference poses and permissions for reuse have not been verified. Watch in the YouTube player. Note useful timestamps, which holes are visible and whether the teacher plays alone. Pause the tutorial before opening the mic. The lab does not read a YouTube URL. For pixel analysis use your own local footage or a file supplied with permission. [YouTube developer policies](https://developers.google.com/youtube/terms/developer-policies) apply to integrations. Keep private footage outside the public repository.

## Record one reproducible take

Use a fixed laptop camera, plain background, diffuse front light and a contrasting flute. Aim for all holes to span most of the frame. Use a helper or a stable support for calibration. Do not rotate the tube between states. Number the six playing holes 1–6 from the blowing end. Exclude the blowing hole. If the instrument has a different layout, pause and verify the map first.

| Approximate time | Action | Expected evidence |
|---|---|---|
| 0–5 s | All six open, no sound | Six clear centres for manual clicks |
| 5–10 s | All six covered, no sound | Second reference, same camera coordinates |
| 10–15 s | Cover only holes 1, 2, 3 and hold Sa | 111000 and known tonic |
| 15–20 s | Lift finger 3 and hold Re | 110000 and about +200 cents |
| 20–25 s | Lift finger 2 and hold Ga | 100000 and about +400 cents |
| 25–30 s | Return to Sa, then stop | Repeatability and silence rejection |
| 30–40 s | Deliberately move the flute, obscure a hole, then restore | Identify confident errors and mark unusable windows |

The three patterns assume a common six-hole Hindustani layout. Confirm with the actual player. Use a separate tuner or known reference to label notes independently. Do not infer the visual answer from the sound or vice versa.

**Current moving tracker** — See the [setup guide](../README.md). Freeze once, select two bands bracketing the holes and six centres. Use the all-covered frame as a test rather than a second calibration. Check that the gold crosses follow both bands. Keep the mouth visible. Discard overhead and demonstration-only angles. Compare the app with independently annotated held poses, separately reporting unknowns and incorrect confident estimates.

## Proposed acceptance gates

Treat each held pose as one example. Use fresh takes after calibration. Do not tune thresholds on the final take. These are internal targets and are not Sarvam scoring rules.

| Test | Method | Initial target |
|---|---|---|
| Six-hole pattern | 30 aligned holds, ten per target in shuffled order. Count a ? as incomplete. Also log each hole separately. | At least 24/30 complete patterns correct. Include extra open/covered changes for holes 4–6 before claiming broader support. |
| Isolated flute pitch | 30 sustained notes compared to an independent tuner after attack | At least 27/30 within 35 cents of the reference reading, correct octave |
| Bad input | Five silence/noise trials and five shifted/obstructed poses | Zero false lesson passes. Suppress camera advice if any confidently wrong pose survives. |
| Responsiveness | Time from stable sound to displayed result over ten notes | Median under 500 ms on the demo laptop |
| Guitar | Five plucks each of E4, F4, G4. Let previous string decay. | At least 12/15 correct within 35 cents. No chord claims. |
| Coaching | Ten labelled scenarios including uncertain and conflicting observations | Zero invented causes, correct retry target on all ten |

**Decision** — Keep camera scoring only if the visual and bad-input gates pass. Otherwise show an alignment guide and user-confirmed diagram, grade audio, and disclose the limitation in the demo. If pitch fails, inspect octave errors and competing audio before changing lesson rules.

## Evidence log

| Date | Input | Observed | Verdict |
|---|---|---|---|
| Dec 25 | Synthetic steady tones at 82.41, 261.63, 293.66, 329.63 and 440 Hz plus digital silence at 48 kHz | After fixing a low-frequency false peak, estimates were within 0.01 Hz. Silence returned no pitch. | Controlled check passed |
| Dec 25 | Chrome with simulated camera stream and locally generated WebM, fixed contrasting patches and a 440 Hz tone | Preview opened. Clip returned 111000 and 440.0 Hz. | Basic plumbing passed |
| Pending | Real bansuri and laptop mic | Record camera angle, layout, independent tuning, correct/total, unknowns and latency | Unverified |
| Pending | Real guitar | Record per-note results | Unverified |

For each real attempt record take ID, time, target, observed ground truth, estimated six-hole pattern, reference Hz, detected Hz, delay, uncertainty and action. Save anonymised counts in Git. Keep identifiable clips private unless explicitly cleared for publication.

## Dec 25 · YouTube feasibility check

**Partial result.** The [first tutorial around 1:29](https://www.youtube.com/watch?v=BQkrHLE3hRY&t=89s) shows fingering during explanation. The [second tutorial around 3:25](https://www.youtube.com/watch?v=LwA0CWgVzjY&t=205s) shows three exposed distal holes. Approximately two seconds later the last hole shifts about 16 pixels horizontally and 13 vertically in the displayed view, already beyond the fixed sampling patch. In the [playing passage around 4:15](https://www.youtube.com/watch?v=LwA0CWgVzjY&t=255s) the flute rotates and the holes face away. These are human observations. Neither sampled view yielded aligned open and covered calibration frames. No six-hole predictions were scored.

The second lesson supplied a short system playback sample. Ran the prototype frequency function on 24 kHz mono, 4096-sample windows every 2000 samples, with its three-reading stability and median filter. Compared against the strongest bin of a Hann-windowed, zero-padded 65536-point FFT on the same samples. In the later portion of the capture (7.4 s onward), 58 of 59 stable readings agreed within 35 cents rounded to the nearest cent. The first three sustained groups there had median estimates of 524.0, 592.9 and 664.9 Hz. With C5 as the provisional Sa, these are consistent with Sa, Re and Ga. The tonic is inferred. Browser buffering prevents exact frame-to-sample synchronisation.

This measures agreement between algorithms on overlapping windows, excluding abstentions. Harmonics can dominate the spectrum. Across the full mixed capture, 65 of 84 stable readings agreed. Speech also produced readings. No labelled accuracy, physical microphone performance or combined video/audio pass can be inferred. Next test tracking relative to the tube before scoring finger placement, and reject speech during instrumental grading. No lesson audio or video is included in the repo.

## Dec 25 · Dynamic tracking replay, v2

Used visible browser frames in the local still-frame inspector. No tutorial media was committed or sent to a model API. This is a feasibility check on selected, correlated frames. It does not establish accuracy on unseen students or live webcam throughput.

- [First lesson at 1:29](https://www.youtube.com/watch?v=BQkrHLE3hRY&t=89s) — MediaPipe saw two hands. The flute is angled away from the mouth during a demonstration. Excluded from the playing set. The second clip’s calibration did not transfer, as expected.
- [Second lesson around 4:18–4:24](https://www.youtube.com/watch?v=LwA0CWgVzjY&t=258s) — The teacher faces the camera with the instrument at the mouth. Freeze once. In the 900 × 565 browser capture the approximate band centres were (574,235) and (417,277). The six estimated positions were (551,236), (533,240), (517,244), (491,251), (478,254), (456,260). Some holes were hidden. The playing fingers informed initial calibration. No per-frame re-marking. A separate lowered-instrument example was excluded.
- Replay 20 subsequent browser snapshots in order. Browser buffering can repeat a pose. Two hands appeared in 17 frames. A face check withheld one result and the band/geometry checks withheld seven. Of 12 frames with at least one estimate, nine were partial and three complete. Full estimates increased from two to three after adding a raised-finger check and a movement penalty in band matching. Both iterations used the same sequence.

Raw estimates from the final pass, near-to-far, excluding calibration. 1 = likely covered, 0 = likely open, ? = abstain.

```
01–05   ?????? ?????? ?????? 101?00 1?1?00
06–10   ?????? 101??1 1?1??? ????11 ??????
11–15   11?111 ?????? 111111 111111 ??????
16–20   111?1? 11110? 111100 ?111?0 ??????
```

Frames 13 and 14 show essentially the same apparent all-down pose. Frame 18 shows two distal fingers raised. These are plausible visual matches. No independent six-hole ground truth or airtight seal is available. A raised finger can still project onto a hole. The calibration pose itself produced a possible false contact at hole 4. Keep visionVerified false. The tracker has not passed the 24/30 independent holds gate. Next collect labelled holds with visible bands and two camera distances. Reject roll and test true overhead cuts independently. The face and mouth checks are heuristics, not viewpoint classification.

## Dec 26 · Automatic mode, no manual marks

The default path uses the detected mouth and hand direction to search for parallel shaft edges. It estimates the far end, projects a fixed relative six-hole layout and searches locally for dark openings. Dashed centres are geometric estimates. Aperture candidates can be shadows between fingers. Finger proximity does not establish a seal. No pitch or expected exercise is used for vision.

Browser replay ran the local MediaPipe and tracking modules at a 960-pixel processing width. Each excerpt used 150 sequential player screenshots, including transitions and possible repeated poses. Silent local review exports replay samples at 12 fps. No images or recordings are tracked in Git.

| Source and approximate start | Shaft candidate | Any hole state | Six states |
|---|---:|---:|---:|
| [Angled demonstration, 1:23](https://www.youtube.com/watch?v=BQkrHLE3hRY&t=83s) | 0/150 | 0/150 | 0/150 |
| [Seated lesson, 4:14](https://www.youtube.com/watch?v=LwA0CWgVzjY&t=254s) | 106/150 | 105/150 | 0/150 |

The first clip is a rejection check. Its steep handheld demonstration differs from the intended playing view. For the second clip, 45 samples had no state, 10 had one, 27 had two, 32 had three, 27 had four and 9 had five. These are coverage counts. No independent six-hole labels were available. Thresholds were adjusted on the same footage. The run cannot be compared directly to the prior manual 20-frame sample. Eight automated tests pass including controlled six-aperture scenes in both directions. Do not enable visionVerified. Next collect independent frontal holds with holes facing the lens before playing, then measure position error and incorrect confident states as the tube rotates.

## Dec 26 · Lift rejection, six-hole prompt and selected pitch

The playing view assumes an upright, front-facing player. Exclude the pinky, check tip height relative to the shaft and require three consecutive contact observations in the lab. Loss of evidence clears the covered state immediately. After sustained uncertainty the app asks the learner to roll the flute in place. Three consistent exposed rows save relative centres in memory. The app may briefly reuse the shaft geometry to find the openings if hand detection is lost during the roll. Reset clears the map. The optional scan times out after 12 seconds.

Replaying the same 150 seated frames with cached MediaPipe landmarks reduced covered estimates from 243 to 12 across 900 possible slots. Open estimates increased from 70 to 77. No full row was saved on that footage. The angled excerpt remained excluded. These counts show much more abstention and do not prove a lower error rate. The scan passed synthetic tests only. Keep visionVerified false.

Chrome simulated microphone check with Sa set to 261.63 Hz and Re selected at 293.67 Hz. Inputs of 261.63, 283, 304, 293.67 and 587.34 Hz respectively showed wrong note low, 64 cents low, 60 cents high, on target after a second and one octave high. Only pitch is assessed. Test with a real flute and independent tuner next.

## Matched replay for flute alignment and far hand

Compared 0e0f2c6 with the revised vision modules using the same 150 saved samples from each of [Music Paathshala at 4:14](https://www.youtube.com/watch?v=LwA0CWgVzjY&t=254s) and [Flute Sargam at 1:23](https://www.youtube.com/watch?v=BQkrHLE3hRY&t=83s). For each version, run fresh MediaPipe detection on each 960 px wide frame, then call track with no calibration and posture from teaching 9d1f270 with the returned pair. No smoothing or audio. Keep samples and overlays local.

Both versions found the flute in the same seated samples (zero-based 38–143) and withheld it in all 150 angled samples. Among those 106 seated detections:

| Measurement | Before | After |
|---|---:|---:|
| Two hands together | 79 | 106 |
| Tutorial assigned a far hand | 81 | 106 |
| Tutorial read two or more far finger crossings | 55 | 95 |
| Same crossings with both wrists present | 53 | 95 |

A short line can make the tutorial assign a single near hand to the far side. Prefer the two-wrist comparison. A crossing means the projected finger intersects the projected axis. It cannot establish a seal or even contact.

A manual spot check interpolated the visible tube centre between x=450 and 700, then compared vertical offsets at x=510 and 600 in samples 44, 52, 61, 69, 75, 82, 90, 98, 106, 114, 122, 130, 138 and 142. Mean absolute offset fell from roughly 4.6 to 2.5 pixels and worst from 23.6 to 6.5. Several small offsets increased. These are approximate development measurements on one player. Test independent front-facing webcam footage, lifted fingers, hand loss and latency before grading.

## Six-hole replay on five YouTube excerpts

Baseline f7cdd4b and current track() ran on the same 960 px wide images and cached MediaPipe observations. One fresh memory object per clip, sample elapsed milliseconds, no manual marks, no roll, no microphone. The replay compares raw automatic tracking before the lab's additional practice logic. Only the baseline lift loop was instrumented to record which indices it assigned. Videos are silent 10 fps review copies. Images, recordings and landmarks stay out of Git.

| Source and approximate start | Frames | Mean movement before → after, px |
|---|---:|---:|
| [Music Paathshala](https://www.youtube.com/watch?v=LwA0CWgVzjY&t=254s) | 150 | 4.34 → 2.50 |
| [Divine Bansuri](https://www.youtube.com/watch?v=P2MBTF3LPmM&t=564s) | 90 | 4.89 → 1.96 |
| [Sargam lesson](https://www.youtube.com/watch?v=w1M587oARx0&t=5s) | 90 | 2.83 → 0.91 |
| [Alankar](https://www.youtube.com/watch?v=ma2yfC9vXfk&t=1s) | 90 | 4.50 → 2.31 |
| [Madhu Chapai, demonstration away from lips](https://www.youtube.com/watch?v=mQ9ch7ptMHM&t=395s) | 90 | 7.85 → 3.02 |

The first four clips had 2,232 adjacent slot comparisons. Their mean Euclidean displacement fell from 4.15 to 1.94 px. This includes real motion and tracking lag. A manual horizontal check of seven visible far openings on Divine Bansuri frames 38, 48 and 70 gave approximately 2.5 → 2.9 px mean absolute error. One projected centre missed by about 14 px. Stability alone cannot establish precise alignment. The demonstration yielded 158 individual coverage calls before and zero after. The earlier angled control remained excluded in 150/150 samples in a separate check.

Across 24 selected frames, 65 far-hand positions could be judged approximately by eye. The detector found 15 → 28 of 33 lifts and 8 → 10 of 32 apparent contacts. Misses include abstentions. These clips were used during development. No independent seal labels, near-hand recall estimate or live latency measurement. The tutorial currently takes only pair. The optional local six-entry raised array has true for a lift, false for apparent contact and null for uncertainty. A lift alone leaves a hidden hole unknown. Keep visionVerified false and the coaching contract unchanged.

To rescore saved private measurements run node tools/score-holes.mjs with five JSON paths in table order. Each file is an array of {i,r} records with zero-based sample index i and r containing baseline and candidate track results in order. For the old classifier, record lifted as the indices assigned in its final lifts loop. No images or learner identifiers are needed for scoring.

## Lower lip and conditional rotation

Compared 381bad0 with the updated checks on the same 510 samples above. Reused hand and coarse face observations, ran the cropped FaceLandmarker on each available face and replayed the finger check separately from the lips check. Counts below are individual in-range decisions, before the tutorial's time gate. These development clips have no independently labelled lip contact.

| Clip | Old in range | New in range | Roll requested |
|---|---:|---:|---|
| Music Paathshala | 102/150 | 99/150 | No |
| Divine Bansuri | 3/90 | 87/90 | Yes |
| Sargam | 89/90 | 90/90 | Yes |
| Alankar | 82/90 | 88/90 | Yes |
| Away from lips | 0/90 | 0/90 | No |

44 seated samples had no shaft. The demonstration now withholds judgement instead of giving 86 raise cues. No clip showed a complete stable row and none saved calibration. A synthetic roll test verified persistent uncertainty, three-frame acquisition and suppression after saving. A synthetic mouth bias test checked correct, high and low placements in both directions. Check a real laptop and facial hair before assuming the issue is resolved.

During the finger step the prompt requires at least three unexplained slots for 900 ms and ten weak observations, with both hands detected. A visible lift does not count as unexplained. The existing note area shows one optional prompt, with a 12 second timeout. A complete exposed row can be learned silently. Closing capture clears the layout. The model file lips.task is installed by setup.sh. With missing lip evidence the learner can continue manually. No grading contract changes.
