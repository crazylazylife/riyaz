# Riyaz · Learn a New Skill

Browser prototype for seated bansuri practice. It uses local MediaPipe models for hands and face, two-band tracking for flute movement and independent single-tone pitch detection. Hole estimates are experimental. Guitar lessons and Sarvam coaching are being developed separately.

[Shared progress](PROGRESS.md) · [Agent ownership](AGENTS.md) · [Integration API](contracts/README.md) · [Teaching handoff](teaching/README.md) · [Scope](docs/SCOPE.md) · [Tests](docs/FIELD-TEST.md) · [Hackathon](docs/HACKATHON.md) · [Update drafts](updates/README.md)

## Run locally

Use Node 20+, npm, Python 3, curl and shasum on macOS or Linux. The first command downloads pinned MediaPipe assets from Google and verifies model hashes. Serve only the prototype directory.

```sh
sh setup.sh
npm test
npm start
```

Open [localhost:8765](http://127.0.0.1:8765/) in a desktop browser. No API key is required. Stop the server with Ctrl+C.

1. Select camera and mic, local video or still frames. Face the camera with both hands and flute in frame. Use two distinct bands either side of the six holes. Removable contrasting tape can help. Keep the lips visible.
2. Freeze a playing pose, mark the centres of the two bands starting nearest the mouth, then the six finger holes in the same order. Lift fingers briefly for calibration. For a video press play to resume.
3. Watch gold markers and hand lines. Reset if the overlay drifts or the view changes. Question marks mean insufficient evidence. A covered hole may still leak. Turning the tube away from the camera hides open holes.
4. For pitch play a known Sa, confirm using a tuner and choose Set from tone. 261.63 Hz is only a default. Mic-only mode works without vision. Stop releases devices.

Media remains in this tab. The lab emits local measurement events. It does not send footage to a cloud model. Automated tests cover controlled geometry, failure cases and coach fixtures. Real-world accuracy is still being assessed.
