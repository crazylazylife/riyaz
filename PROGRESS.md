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
