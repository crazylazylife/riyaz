# Riyaz · Learn a New Skill

Riyaz teaches beginner bansuri and guitar through a single browser tutorial. It checks pitch locally, uses MediaPipe for bansuri posture and supports Sarvam coaching. Experimental hole estimates remain outside grading.

[Guitar tracking plan](docs/GUITAR-TRACKING.md) · [Shared progress](PROGRESS.md) · [Agent ownership](AGENTS.md) · [Integration API](contracts/README.md) · [Teaching handoff](teaching/README.md) · [Scope](docs/SCOPE.md) · [Tests](docs/FIELD-TEST.md) · [Hackathon](docs/HACKATHON.md) · [Update drafts](updates/README.md)

## Run locally

Use Node 20.12 or newer, npm, curl and shasum on macOS or Linux. Setup installs both dependency sets and verifies the pinned MediaPipe models.

```sh
sh setup.sh
npm run test:all
npm start
```

Open [the tutorial](http://127.0.0.1:8787/tutorial/). Choose bansuri or guitar. Without a key the tutorial uses text and prepared corrections. See [Sarvam setup](teaching/README.md) for optional voice and live coaching. Stop the server with Ctrl+C.

## Developer tracking lab

With Python 3 installed, run `npm run lab` and open [the tracking lab](http://127.0.0.1:8765/). This isolates camera and pitch measurements for debugging.

1. Select camera and mic, local video or still frames. Sit facing the laptop with both hands, face and far end visible. Hold the bansuri at your lips. Automatic tracking starts without clicks.
2. The gold line is the candidate shaft. Dashed rings are positions projected from a six-hole layout. Solid rings in auto mode are dark aperture candidates. Unknowns are expected when fingers or the tube hide the holes.
3. If the fit drifts, choose Manual fallback. Mark the centres of two contrasting bands bracketing the holes, starting nearest the mouth, then the six hole centres in the same order. Reset returns to auto mode.
4. When the lab asks for a better view, pause. Keep the flute near your lips and roll it so all six open holes face the camera. Wait for confirmation or choose Skip. The mapping stays in memory until reset or an input change.
5. Enter your known Sa in Hz and choose Sa, Re, Ga or Upper Sa. Leave it blank for measurement only. Use current as Sa copies the sound as your relative reference, so it cannot check whether that Sa is tuned. The lab compares directly to the chosen target using equal temperament, with a beginner tolerance of ±35 cents for one second. Mic-only mode also works. Stop releases devices.

Media remains in this tab. The lab emits local measurement events. It does not send footage to a cloud model. Automated tests cover controlled geometry, failure cases and coach fixtures. Real-world accuracy is still being assessed.
