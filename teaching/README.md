# Start here | Tutorial and Sarvam owner

Work on codex/teaching inside teaching/ only. Read [ownership rules](../AGENTS.md) and [v1 contract](../contracts/README.md). Run `node tools/progress.mjs` from the repo root for the live board, then claim your work.

1. Serve POST /api/v1/coach on localhost port 8787. Validate v1 examples, start with mock cues. Document the server command and test both fixtures. Own dependencies under teaching/.
2. Add a server-only Sarvam adapter for one short grounded cue. Ignore uncertain finger patterns, reject actions outside allowedActions, handle silence, and provide deterministic fallback. Add Bulbul speech with optional same-origin playback. No API keys in frontend code, commits or logs.
3. Provide lessons for calibrated Sa, Re and Ga, then high E guitar exercises. Start with English and one verified Indian language. Keep the course content separate from playback and grading.
4. Publish test commands and a redacted .env.example. Update the live board with port, endpoint, fixture results, commit and open dependencies. Leave app routing, camera, microphone, grading, root dependencies and contract changes to integration.
