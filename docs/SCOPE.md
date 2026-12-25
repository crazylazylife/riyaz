# Riyaz | Scope of work

**Version 0.2 · 25 December 2026 · Proposed track: Learn a New Skill**

**Decision to make first** — Can a beginner change one finger, play again and see a correct change in both the visual estimate and the note? Prove this with a stationary six-hole North Indian bansuri before investing in a larger curriculum.

## Product boundary

| Stage | Deliverable | Completion evidence |
|---|---|---|
| P0 · local lab | Live camera and microphone, microphone alone, local video with audio, two bands and six marked positions, local MediaPipe hands, uncertainty, pitch, cents and calibrated Sa/Re/Ga | Run the [field test](FIELD-TEST.md). Save counts and failure cases. |
| P1 · flute lesson | Align instrument, set tonic, practise three isolated notes, listen to a short original drill, play back, receive one spoken cue, retry the weakest transition | Record one uninterrupted wrong attempt, correction and improved retry. |
| P1 · guitar lesson | Standard tuning, one string at a time. Start on the high E string with open E4, fret 1 F4 and fret 3 G4. Show target diagram, detected note, hold duration and spoken retry. | Demonstrate each target and one deliberate wrong note. Label this lesson audio-based. |
| P2 · if time remains | Track two removable markers for flute motion, optional guitar fret overlay, spoken repeat/slower commands, session recap | Keep only features that improve measured results or complete the demo. |

Only flute and guitar are in the hackathon. Assumptions include desktop Chrome, one player, a quiet room, stable daylight, a fixed camera and one instrument at a time. Verify access to both instruments or original recordings on day one. No chord grading, full song library, advanced ornamentation, automatic posture diagnosis, user accounts or model training this week. A pitch alone cannot establish which string or finger produced it.

## What the learner experiences

1. Choose instrument and language. Show camera usage, local processing and a stop control before requesting access. Allow mic-only practice. Offer a replay of a consented example for judges without instruments.
2. Calibrate the instrument. For flute confirm the six-hole layout and tonic with a known player or tuner. For guitar check standard tuning. Show a simple alignment guide.
3. Display one target, its fingering diagram and duration. Play a reference, then mute playback before listening. Keep the camera preview active. Display the raw observations separately from the requested note.
4. After the attempt show one correction with a reason. Let the learner retry, slow down or hear the example again. Do not talk over the player.
5. End with first vs last attempt, scoreable attempts, uncertain attempts and one suggested next drill. Keep state in memory by default.

## Implementation sequence

| Date, IST | Intermediate target | Exit condition and fallback |
|---|---|---|
| Dec 25 | Run lab, record reference sets, test mic and camera separately. Create the first real Sarvam coaching call in a server-side endpoint. | Record baseline numbers. Return a spoken correction for one measured attempt. If footage is unavailable mark camera validation pending. |
| Dec 26 | Validate new takes, add alignment warning and flute lesson with retry. | Demonstrate a working flute loop. If visual accuracy misses the gate, use a manual alignment guide, disable automatic fingering advice and retain audio scoring. |
| Dec 27 | Add guitar adapter, original drill playback, timing and language selection. | Both instruments complete a lesson. Test English and one Indian language with a speaker. Add another only after verification. |
| Dec 28 | Integrate dynamic coaching, deploy over HTTPS, test on a second laptop, collect feedback. | Fresh visitor can start without developer credentials. Capture a demo with real input. Freeze features at day end. |
| Dec 29 | Fix blocking issues, record final demo, update README, verify links, submit. | Aim for 16:00 IST submission if the form is open. Keep a receipt and monitor Discord until confirmed. |

If solo, work in table order. If split across a team, assign owners for vision and data, audio and lessons, Sarvam and web UI, and QA and submission. One person maintains the [daily checklist](HACKATHON.md).

## Technical plan and decision rules

- **Vision** — The initial baseline sampled a 9 × 9 pixel patch around each click on a 960-pixel-wide canvas. Compare mean RGB against the two references. Small reference separation, poor matches or ambiguous distances produce ?. These are provisional thresholds. Movement can still produce a confident wrong reading. The current version matches two calibrated bands by normalised correlation and transforms hole positions. MediaPipe supplies hand and face landmarks. Compare fingertip segments and local hole contrast. Roll remains unresolved.
- **Audio** — The lab estimates the period by normalised autocorrelation over 4,096 samples, checks three consecutive readings and maps to A4 = 440 Hz. Display cents as 1200 × log2(measured / target). Calibrated Sa, Re and Ga use 0, 2 and 4 semitones for this introductory equal-tempered exercise. Confirm the player's flute and teaching convention. Reject noise, silence and octave mistakes. Test breathy attacks and harmonics.
- **Timing** — Use monotonic timestamps for live input and media time for playback. For the first lesson, ignore the first 200 ms of a note and score a stable one-second hold. Use a provisional ±35 cents tolerance for at least 80% of that second. Count missing frames separately. Never award a pass on silence. For later rhythm work measure onset error separately from pitch.
- **Fusion** — Require aligned, stable visual observations over the same window as the sound. Matching pitch and expected shape earn combined success. If pitch matches but the visible shape conflicts, recheck alignment. If both indicate the same wrong fingering, highlight the differing hole and ask for a retry. If the shape matches but pitch misses, report the measured deviation without claiming to know its physical cause. When vision is uncertain, give pitch-only feedback and label it accordingly.
- **Exercises** — Begin with isolated notes, then generate short original drills from the verified note set and tempo. Store note IDs and beat lengths so playback and grading use the same reference. Repeat the most frequently missed transition at a slower tempo before expanding range. Keep a replayable seed for debugging. Avoid third-party recordings in the app.
- **Sarvam** — Send a compact attempt summary to a server-side [Sarvam model](https://docs.sarvam.ai/api/api-guides-tutorials/models) for a single grounded cue and next exercise choice. Require structured fields for cue, target and retry action, validate against allowed observations and lesson notes. Speak the cue using [Bulbul](https://docs.sarvam.ai/api/api-guides-tutorials/text-to-speech/overview). Use Saaras only for explicit voice commands during a listening pause. Never treat instrumental audio as speech.
- **Reliability and privacy** — Keep raw frames and instrument audio local. Obtain consent for voice commands and any shared recordings. Keep keys in server environment variables. Limit request rate, cache common spoken prompts and log latency and credit use without raw media. If unavailable, display deterministic feedback and disclose fallback mode. Test permission denial, noisy input, missing devices, slow network and stop/restart.

### Lesson contract

Use the [shared v1 schema, fixtures and agent interface](../contracts/README.md). The app owns measurements, targets and permissible actions. The teacher may not invent physical causes.

## Definition of done

- [ ] Document observed test results, typical delay, footage permissions and supported conditions.
- [ ] A beginner completes a flute lesson and a guitar lesson without developer intervention.
- [ ] Demonstrate an incorrect attempt, a grounded spoken cue and a successful retry. Also demonstrate the uncertain state.
- [ ] Confirm both language paths, no accidental recording, device release and usable fallback after API failure.
- [ ] Public repository, clear setup, live HTTPS link, accessible demo and separate final submission confirmed.

**After the hackathon** — Validate across flute sizes, left/right orientations, skin tones and lighting. Expand Sargam, intervals and original call-and-response drills. Add teacher-authored lesson review before introducing new instruments.

## Sarvam Vision feasibility · Dec 25

[Sarvam Vision](https://docs.sarvam.ai/api/api-guides-tutorials/models/sarvam-vision) powers Document AI for PDFs, scans and structured extraction. No documented live hand-landmark or instrument-pose output. A future use is digitising teacher-authored text and tables with human review. The [v2 chat API](https://docs.sarvam.ai/api-reference/chat/chat-completions-v2) separately lists image-capable hosted models such as gemma4 and glm5.3-flash. An opt-in comparison on consented, cropped still images could test coarse feedback. Check entitlement, latency, cost and agreement with independent labels first. The current v1 coaching contract sends no images. No remote vision inference was attempted.
