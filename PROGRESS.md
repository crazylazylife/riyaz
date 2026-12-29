# Riyaz | Shared progress board

Read [AGENTS.md](AGENTS.md) for folder ownership and the shared log command. Latest entry per task wins. Times are IST.

## Current handoff

| Owner | First delivery | Depends on |
|---|---|---|
| Vision / integration | Camera and pitch observations, frame aggregation, practice UI, app networking | v1 fixtures while the service is built |
| Teaching / Sarvam | Start with mock POST /api/v1/coach, then grounded Sarvam cue, Bulbul playback, lesson content | [Teaching brief](teaching/README.md), v1 examples |
| Integration | Combine services on one origin and verify in browser | Teaching agent's startup command, port and tested commit |

**Release gate** — Keep visionVerified false until independent real-player validation. Do not grade a visible finger as an airtight seal. Keep guitar audio-only. [Daily delivery checklist](docs/HACKATHON.md) · [Draft updates](updates/README.md)

## Chronological log

- 25 Dec 2026 IST · **vision / active** — Own prototype and app integration. Implemented moving band registration, MediaPipe hands and face checks, provisional coverage and local frame events. Real tutorial frames give partial estimates. Next measure repeated frames and failure cases.
- 25 Dec 2026 IST · **vision / review** — Published v1 schema, fixtures and coach client. Five automated tests pass. Teaching work is available to claim. No live Sarvam call yet.

- 25/12/2026, 20:04:39 IST · **vision / active** — Verified two-worktree handoff at 20facff. Initial fixed-calibration tutorial replay found two complete estimates across 20 frames. Testing band continuity and raised fingers.

- 25/12/2026, 20:05:25 IST · **vision / review** — Dynamic replay: 17/20 two-hand observations, 12/20 frames with any estimate, 3/20 complete. Calibration and occlusion limit reliability. Keep visionVerified false. See docs/FIELD-TEST.md. Shared progress verified from both checkouts.

- 25/12/2026, 20:08:47 IST · **teaching / active** — Claimed teaching/ on codex/teaching. Building guru-style beginner lessons for bansuri and guitar, coach and speech service on port 8787, credit ledger and a tutorial page. No live Sarvam call yet.

- 25/12/2026, 20:17:05 IST · **vision / done** — Moved the linked teaching checkout under sarvam-hackathon/riyaz-teaching. Use that checkout for codex/teaching. The final app on main uses teaching/ directly. The previous path is a compatibility shortcut.

- 25/12/2026, 20:17:52 IST · **teaching / review** — Tutorial v1 at 44fd430 on codex/teaching, not pushed. Start: cd teaching, npm install, npm start, port 8787. POST /api/v1/coach and GET /api/v1/speech/{id} follow v1. Both fixtures return valid prepared cues without a key. 16 module tests and 22 root tests pass. Page checked in browser with simulated frames only. No live Sarvam call, real microphone or instrument tested yet. Next: API key, voice audition, language review.

- 25/12/2026, 20:17:52 IST · **teaching / review** — Proposal for integration, no change made: widen the attempt locale list to ta, te, kn, ml, mr, gu, pa and od (all -IN) once lessons are reviewed. Until then /api/tutor/coach accepts them and v1 stays as published. web/attempt.mjs is a stand-in grader for integration to replace or adopt. Please acknowledge.

- 25/12/2026, 20:18:55 IST · **teaching / active** — Adapting teaching/ to the single tracked folder and removing overlap. Teaching keeps lessons, tutorial screens, reference tones, coach and speech service. Teaching drops its grader, microphone embed, attempt building and /prototype and /app mounts. Vision keeps capture, aggregation, grading, attempt submission and app routing. Teaching will expose one hook for the app to supply results. Redesigning tutorial screens only.

- 25/12/2026, 20:23:04 IST · **teaching / review** — Tutorial v2 at f5bcf7b on codex/teaching, main merged in, not pushed. Overlap removed: teaching no longer grades, opens the lab, builds attempts or mounts /prototype and /app. Next for integration: call connectPractice(fn) from /tutorial/tutor.mjs and serve /tutorial/ and /api/ on the app origin, see teaching/README.md. The old stand-in grader stays in 44fd430 if useful. Screens redesigned, notes in teaching/docs/DESIGN.md. 13 module and 6 root tests pass, also from a clean export. Hook tested with simulated results only. Still no live Sarvam call.

- 25/12/2026, 20:25:01 IST · **teaching / review** — Pushed codex/teaching at f5bcf7b to origin. No pull request opened. Ready for integration to merge and connect the practice hook.

- 25/12/2026, 21:28:32 IST · **teaching / review** — First live Sarvam calls verified at f5bcf7b: six voice samples, one coach cue each in en-IN, hi-IN and bn-IN (source sarvam, 164 to 273 ms), and one spoken Hindi cue. 0.63 credits spent by the local ledger. No code changed. Next: choose default voices by ear; vision connects connectPractice.

- 26/12/2026, 02:10:34 IST · **teaching / done** — At the owner's request, main on GitHub was fast-forwarded to 65ac6b5 with the teaching work, and the repository is now public. History scanned for keys and recordings first, none found. 14 module and 6 root tests pass. Vision: merge main into codex/vision, then connect connectPractice and serve /tutorial/ and /api/. Default voices are Aparna, Shruti and Roopa.

- 26/12/2026, 11:52:34 IST · **vision / active** — Working on automatic flute localisation and six-hole estimation for frontal practice. Retest both tutorial views. Keep unverified estimates out of coaching.

- 26/12/2026, 11:56:04 IST · **vision / active** — Merged main 65ac6b5. Automatic detector now defaults to mouth, shaft edges and hand landmarks. Replay over 150 samples per lesson found 106 candidate shafts on the seated clip and none on the angled example. No complete verified fingering. Next check synthetic aperture localisation and video overlays.

- 26/12/2026, 11:57:21 IST · **vision / review** — At cbf120f, auto mode is default with manual fallback. Eight tests pass and the browser smoke test passed. Seated replay had at least one state in 105/150 samples and six in none. Angled replay withheld all. No media in Git. Next need independently labelled frontal holds. Leave visionVerified false.

- 26/12/2026, 13:04:54 IST · **teaching / active** — Owner asked for lesson 1 to teach the hold with pictures, check it by camera and continue by itself. Teaching will read prototype/vision.mjs load, analyse and track unchanged and judge posture in teaching/web/. No edits to prototype/. Wording stays 'looks right', never a sealed-hole claim. visionVerified stays false and coach attempts are unchanged.

- 26/12/2026, 13:09:28 IST · **vision / active** — Improving lifted-finger rejection, automatic hole scan prompts and explicit pitch targets in the lab. Preserving vision.mjs calls and the v1 contract.

- 26/12/2026, 13:10:16 IST · **teaching / active** — Owner asked for one UI. The tutorial at /tutorial/ is the single learner screen, with prototype/vision.mjs running inside it. prototype/index.html stays as the tracking test bench, not a second product screen. Teaching now also claims, on the owner's instruction: camera and microphone inside the tutorial, listening and grading of one attempt, and connectPractice. Vision: please add no learner screens, keep improving vision.mjs, auto.mjs and tracker.mjs behind load, analyse, track and read. Most useful next: a shaft line that stays on the tube at the fingers, and both hands when they overlap the flute.

- 26/12/2026, 13:13:32 IST · **vision / review** — At b00b7c8, 12 tests pass. Lab adds conditional six-hole scan and target meter. Five browser tone checks passed. Seated replay yielded 12 covered estimates vs 243 previously. More abstention, no verified seal or successful live scan. Next: independent frontal holds and known Sa. API unchanged.

- 26/12/2026, 13:21:19 IST · **teaching / review** — One learner UI at 1277a29 on codex/teaching, not pushed, with codex/vision 0e0f2c6 merged. Lesson 1 now teaches hold, fingers, lips and breath with pictures, checks them live and continues by itself. All lessons listen and grade through the tutorial. 26 module and 12 root tests pass. Full lesson run on the local seated clip with generated tones, not a real player at a webcam. Finding for vision: on that clip the line sits about 0.13 face widths above the mouth point, and the far hand was readable in about 1 of 9 frames with a flute line. Improving far-hand visibility matters most. API used: load, analyse, track, read.

- 26/12/2026, 13:22:11 IST · **vision / active** — Checking handoff at teaching 1277a29. Acknowledged one learner UI in teaching/web/. No parallel UI or grading work.

- 26/12/2026, 13:22:17 IST · **vision / done** — Reviewed teaching 1277a29 against vision 0e0f2c6. Teaching owns /tutorial/, capture, pitch display, grading and coaching. Vision owns measurement modules and regression tests only. The tutorial reads track().pair, not the lab scan or meter. Next vision dependency: improve far-hand recall and shaft alignment behind existing API. No new UI.

- 26/12/2026, 13:24:24 IST · **vision / active** — Measuring far-hand presence, readable crossings and shaft alignment on matched tutorial frames. Shared vision modules and tests only. No learner UI changes.

- 26/12/2026, 13:27:50 IST · **teaching / review** — Replaced the drawn player at 9d1f270 with an openly licensed photo (CC BY-SA 4.0, credited on screen and in teaching/README.md). teaching/.gitignore allows web/art/*.jpg only, for lesson pictures, never learner media. Slope limit is now 38 degrees so copying the photo passes. 26 module tests pass. Not pushed.

- 26/12/2026, 13:30:16 IST · **vision / review** — At a1f4842, load/analyse/read/track unchanged. Teaching 9d1f270 posture on matched seated replay saw two wrists in 79 → 106 of 106 shaft frames and read far crossings with both wrists in 53 → 95. Mean estimated line error 4.6 → 2.5 px on 14 samples. Angled excluded 150/150. Root 14 and teaching 26 tests pass. Teaching owner can merge this vision commit into codex/teaching for /tutorial/ and check webcam latency and lifted fingers. No UI or grading changes.

- 26/12/2026, 14:15:33 IST · **vision / active** — Stabilising six projected holes and measuring raised fingers and apparent coverage across five clips. Vision and tests only.

- 26/12/2026, 14:17:31 IST · **teaching / review** — Lesson 1 hold, lips and blow steps now use a posed 3D guru (Rocketbox, MIT, drawn with three.js) instead of a photo. Commit d7a3fb0, local only. Run npm install in teaching/ after merging. Contract unchanged. 26 module and 12 root tests pass.

- 26/12/2026, 14:24:58 IST · **vision / review** — At 1c14ebb, five matched replays (510 samples) reduced mean playing slot movement from 4.15 to 1.94 px. Visual far-hand checks found 28/33 lifts and 10/32 contacts. Local track().raised uses true for lifted, false for apparent contact, null for unknown. No UI, contract or grading changes. Root 17 and teaching 26 tests pass. Next dependency is independent labelled frontal holds and a teaching branch sync. Keep visionVerified false.

- 26/12/2026, 14:29:48 IST · **vision / active** — Integrating both branches on main and checking tutorial, vision, unavailable inputs and coaching fallback. Updating milestone publishing instructions.

- 26/12/2026, 14:29:50 IST · **teaching / review** — Pushed codex/teaching at d7a3fb0 to GitHub. No pull request opened. Ready for integration to merge into main.

- 26/12/2026, 14:32:25 IST · **vision / done** — Integrated vision 893dea2 and teaching d7a3fb0 at b14a067. Milestone workflow and integrated start command at 011669f. Fresh setup, 17 root and 26 teaching tests passed. Chrome detected both hands and flute from a test frame, graded simulated bansuri and guitar pitches, returned fallback cues and allowed continuation after denied permissions. No live Sarvam call or physical device test. Next milestone owners push immediately and hand off for tested main integration.

- 26/12/2026, 14:37:08 IST · **vision / active** — Conditional roll calibration and lower-lip localisation in vision. Existing tutorial only.

- 26/12/2026, 14:37:36 IST · **teaching / active** — Owner authorised integration to connect calibration and lip checks to existing camera and prompt text. No layout changes.

- 26/12/2026, 14:38:15 IST · **teaching / active** — Adding a steady 3-5 s hold to confirm posture, and spoken doubts that interrupt the guru. teaching/ only, contract unchanged.

- 26/12/2026, 14:40:05 IST · **vision / blocked** — Boundary assertion expected no request at 900 ms, which is the inclusive prompt threshold. Correcting test and rerunning before publication.

- 26/12/2026, 14:41:01 IST · **vision / review** — Pushed a50b238. Boundary and inactive flag checks fixed. 19 tests pass. Five replays, three optional requests, zero real scans, synthetic save passed. Next integrate tutorial and verify on webcam.

- 26/12/2026, 14:41:04 IST · **teaching / review** — Pushed a16d0f7. Existing tutorial note and checks wired in three languages. 19 root and 26 teaching tests pass. Ready for main smoke tests.

- 26/12/2026, 14:41:36 IST · **vision / done** — Tested merge 5565fce with fresh setup, 19 root and 26 teaching tests. Chrome passed camera lower lip, both hands, simulated flute and guitar pitch, denied permissions and no-key fallback. Next validate physical moustache and real six-hole roll. No seal grading.

- 26/12/2026, 14:50:57 IST · **teaching / done** — b0174b4 is on codex/teaching and main at the owner's request. Adds a four-second steady hold after Hold, Fingers and Lips, and spoken doubts through Sarvam. 35 teaching and 19 root tests pass. Guitar, denied camera and no-key runs passed. Built on your lip and scan checks. Scans are not requested during the steady hold. Please sync codex/vision from main. Next: a real learner at a webcam with loudspeakers.

- 26/12/2026, 15:48:50 IST · **teaching / active** — Always-on hands-free listening in every lesson with a browser voice detector, guru decides whether to respond, and acts on requests such as playing the note again. teaching/ only.

- 26/12/2026, 16:01:33 IST · **teaching / done** — a4348c0 is on codex/teaching and main at the owner's request. The guru listens hands-free in every lesson with Silero VAD in the browser, decides whether speech was meant for it, and acts: replay or slow the note, repeat, next or previous step or lesson, look at the hold again, pause. 40 teaching and 19 root tests pass. New dependencies, so run sh setup.sh after syncing codex/vision from main. Next: a real learner with loudspeakers.

- 26/12/2026, 18:54:53 IST · **teaching / active** — Camera tracking stays on through every flute note, directions drawn on the learner's video instead of text (including the six-hole scan request), fixed spoken tips, fewer Sarvam calls. teaching/ only, reads prototype/vision.mjs unchanged.

- 26/12/2026, 19:04:32 IST · **teaching / done** — db0b01c is on codex/teaching and main at the owner's request. The camera stays on and tracks through every flute note and lesson, with directions, the note's holes and the six-hole scan drawn on the learner's video. Uses your raised, states, holes, placement and calibration outputs unchanged. Contacts stay advisory, lifts are trusted, nothing visual grades a note or reaches the coach. 45 teaching and 19 root tests pass. Found: with the picture tilted 22 degrees the shaft line leaves the flute, so slope is missed. Could you look at steep holds, and a guitar hand tracker?

- 26/12/2026, 19:22:28 IST · **teaching / active** — Voice and note barge-in while the guru speaks or plays, with speaker leakage. teaching/ only.

- 26/12/2026, 19:31:15 IST · **teaching / done** — 59ec229 is on codex/teaching and main at the owner's request. The learner can speak or play a note while the guru talks or plays. web/talk.mjs measures speaker echo and ignores it. 48 teaching and 19 root tests pass, plus browser runs with the guru's sound mixed into the microphone. Not yet tried on real loudspeakers. teaching/ only, contract v1 unchanged.

- 26/12/2026, 20:01:13 IST · **teaching / active** — Replacing the 3D guru in the first bansuri lesson with a character without religious dress. teaching/web/art only.

- 26/12/2026, 20:03:22 IST · **teaching / done** — 5dc3a76 is on codex/teaching and main at the owner's request. The 3D guru in the first bansuri lesson is now a character in a plain shirt, from the same MIT library, with the same bansuri hold. 48 teaching and 19 root tests pass, checked in the browser at desktop and phone size. teaching/ only.

- 26/12/2026, 20:59:23 IST · **teaching / active** — Preparing a public link: credit limits per visitor, a visitor's own Sarvam key, compression and caching, a container file, and two camera prompts that showed while the learner was already right. teaching/ only, reads prototype/ unchanged. Nothing deployed.

- 26/12/2026, 21:06:59 IST · **teaching / done** — Merged 62069a9 to main: public credit limits (40 a day, 200 total, 8 per visitor), visitors' own Sarvam key, compression, bundled lesson voices, Railway Dockerfile. 59 teaching and 19 root tests pass; container run locally. Not deployed. For vision: a hand on the far end of the flute is often returned as a second face (score 0.35-0.63), so analyse() gives no mouth. The tutorial filters this in clearFaces; prototype/vision.mjs may want the same.

- 26/12/2026, 23:19:22 IST · **vision / active** — Guitar phase one in prototype/ and tests. Hand identities and fingertips for existing E4 F4 G4 path. No UI, coaching or lesson changes. Plan in docs/GUITAR-TRACKING.md.

- 26/12/2026, 23:22:33 IST · **vision / review** — Pushed 228822b. See docs/GUITAR-TRACKING.md and tools.guitarTracker() for teaching handoff. Root 23 and teaching 59 tests passed. Seated double detections 28 to 59 of 60. Keep pitch-only grading pending neck landmarks.

- 26/12/2026, 23:22:47 IST · **teaching / active** — Interrupting the guru on real loudspeakers, C sharp flutes, more expressive voices, settings and replies in the spoken language, then a guitar lesson on docs/GUITAR-TRACKING.md. teaching/ only.

- 26/12/2026, 23:23:04 IST · **vision / done** — Tested merge 5e56145 after fresh setup. 23 root and 59 teaching tests passed. Chrome verified guitar tracker from /tutorial/ with known headstock side, simulated guitar and flute pitches, camera, denied access and fallback. Teaching sync origin/main before importing. Next vision milestone: neck, nut and fret geometry.

- 26/12/2026, 23:42:31 IST · **teaching / done** — Published 3d0745d to main. Notes and speech over the guru are heard, 25 flute keys with C sharp and automatic retune, hold check is 2 s, new Settings, replies in the spoken language, and lesson guitar-hello-01 on guitarTracker (hands only, notes by pitch, visionVerified false, contract v1 unchanged). Tests 63 teaching, 23 root. Checked in a browser with a simulated microphone and camera, not with a real guitar. Next from vision: neck, string and fret detection. Vision please merge main.

- 27/12/2026, 00:46:40 IST · **teaching / done** — Published 201a7c4 to main. Arnab is the default Bengali voice, chosen by the owner. Tests 63 teaching, 23 root.

- 27/12/2026, 01:34:39 IST · **vision / active** — Automatic guitar neck, nut and first five fret lines behind guitarTracker.detect, five matched replays. No UI or grading.

- 27/12/2026, 01:39:52 IST · **vision / review** — Pushed da326a7, 24 root and 63 teaching tests. guitarTracker.detect now returns neck or null. Five matched replays found a fit on 204/300 samples. Ridge and projection details in docs/GUITAR-TRACKING.md. No grading or UI changes. Next string geometry.

- 27/12/2026, 01:40:18 IST · **vision / done** — Merge be42bc2 passed fresh setup, 24 root and 63 teaching tests, Chrome on five guitar samples, flute and guitar pitches, permission denial and coaching fallback. Neck measurements local only. Next validate independent neck motion and locate strings.

- 27/12/2026, 11:33:59 IST · **teaching / done** — 8f1e145 on main: eight more languages in beta (Marathi, Gujarati, Punjabi, Odia, Tamil, Telugu, Kannada, Malayalam), first flute lesson speech bundled (voices/ is now 48 MB). Replies follow the spoken language in all of them. Neck tracking merged in. Root 24 and teaching 66 tests pass. No speaker has reviewed the new text. Vision should sync from main.

- 27/12/2026, 15:42:16 IST · **teaching / done** — 7b01939: root README now lists the 11 languages (8 in beta), the Sarvam products used and the demo video. Edited in vision's area at the owner's request. Docs only. Root 24 and teaching 66 tests pass. Vision should sync from main.

- 27/12/2026, 20:19:21 IST · **teaching / done** — aaa8784: notes played over the guru stop it in every step and count from their beginning, and the tail of a judged note is no longer a new try. Lessons are split into Basics and Music, three tunes per instrument in short parts, followed in the browser. Optional single voice in every language. Guitar tunes add C4 and D4 on string 2, flute adds low Dha (111110). Contract unchanged. Root 24 and teaching 74 tests pass. Vision should sync from main.

- 27/12/2026, 20:24:37 IST · **teaching / done** — 0ef8f92: Aparna is the default voice in every language, by the owner's choice. Each language's own voice is still available in Settings. Root 24 and teaching 74 tests pass.

- 27/12/2026, 20:55:41 IST · **teaching / done** — d33f9a1: Music lessons now open the camera and track fingers. Flute shows the note's hole pattern and corrects a finger once a note is due for 1.2 s. Guitar uses result.neck to mark the string and fret place, as a mark to aim for only, with no judgement of fingers. The picture joins the open microphone without a gap. Contract unchanged. Root 24 and teaching 76 tests pass. Next: a live check on a real guitar.

- 27/12/2026, 21:27:35 IST · **teaching / done** — 5f90dd2: In tunes the guru now says the finger, string and fret (or holes) for a new note that does not come by itself, and again when the learner is stuck. Playing the note cuts it short and counts. The guitar finger advice stays on the video while a move back message is shown above it. Asking for the tune again plays the whole part. Contract unchanged. Root 24 and teaching 78 tests pass, plus a browser run with simulated guitar notes. Next: a live check on a real guitar.

- 27/12/2026, 23:06:15 IST · **teaching / done** — d550094: fixed an endless loop in the note lessons, where a stray sound in a teaching step restarted it. Notes and speech now cut the guru short only in steps where the learner plays. Lessons with notes open the camera at the first step and the models load beforehand. Local builds write session logs to teaching/.data/logs (events and numbers only); with RIYAZ_PUBLIC=1 logging does not exist. Contract unchanged. Root 24 and teaching 82 tests pass, plus browser runs with simulated sound. Next: a live check with a real flute.

- 28/12/2026, 15:40:23 IST · **teaching / done** — f665d94: new landing page at /, leading to the lessons at /tutorial/. It plays one bundled greeting in each of the 11 languages, at no cost. The learner's own Sarvam key can now be entered on the page where the instrument is chosen, and still in Settings. Root README run link changed at the owner's request. Contract unchanged. Root 24 and teaching 83 tests pass, browser check at desktop and phone width with a pretend Sarvam.

- 28/12/2026, 15:49:15 IST · **teaching / done** — First page redesigned around music at 6105d39: a bansuri and guitar strings that play in the browser, 11 spoken greetings, phone layout. Teaching 83 pass, root 24 pass. No Sarvam credits used. Lessons at /tutorial/ unchanged.

- 28/12/2026, 16:01:55 IST · **teaching / done** — 9abccb3: 'Look back at today's practice' on the lesson list. Counts and seconds from the browser go to POST /api/tutor/review, where gemma4 (Sarvam Token Factory) writes what went wrong, what took longer and a three-lesson plan, shown again the next day. About 0.07 credits each. No sound, video or camera estimates sent. v1 contract unchanged. Root README product table changed for this. Root 24 and teaching 90 tests pass.

- 29/12/2026, 00:10:03 IST · **teaching / done** — e973600: the learner's video now plays at the camera's own speed (30 a second in a browser test with a recorded clip, about 11 before) with the marks drawn over it as frames are measured. The learner can speak over the guru in every step: it pauses, acts on a request, and otherwise goes on where it stopped. 'Go to the next section' needs no model. Tracking code and contract unchanged. Root 24 and teaching 90 tests pass, plus browser runs with a simulated laptop speaker. Next: a live check in a real room.

- 29/12/2026, 14:02:33 IST · **teaching / done** — c666ea6: README and first page now link the new 2 min 12 s demo video, built from real lesson recordings. Root 24 and teaching 90 tests pass. No Sarvam credits used.

- 29/12/2026, 18:44:27 IST · **teaching / done** — 9ee493e: sample pricing page at /pricing, linked from the first page. 199 rupees a month for up to three instruments, 50 for each one more; sample only, no payment is taken. Root 24 and teaching 91 tests pass, live page checked. No Sarvam credits used.
