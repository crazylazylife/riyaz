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
