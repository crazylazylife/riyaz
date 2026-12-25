# Riyaz parallel work

Read [the live board](PROGRESS.md) and [integration contract](contracts/README.md) before editing. On the same machine, **the primary checkout's PROGRESS.md is authoritative**. Resolve it from either checkout with `git rev-parse --path-format=absolute --git-common-dir` and use its parent directory. Run `node tools/progress.mjs` to read it.

The primary folder is `sarvam-hackathon/`. Its local `riyaz-teaching/` directory is a linked Git checkout of the same repository. Run teaching commands from that checkout and edit its `teaching/` directory. Never stage the nested checkout in the parent. Merge the teaching branch into main so its changes land in the single tracked `teaching/` directory.

| Owner | Branch | Exclusive write area |
|---|---|---|
| Vision and integration | main initially, then codex/vision | prototype/, app/, tests/, setup.sh, root package files, docs/, updates/, tools/, contracts/ |
| Tutorial and Sarvam | codex/teaching | teaching/ including its own dependencies, tests, server, lessons and docs |

1. Before starting, check claims and append a claim using `node tools/progress.mjs teaching active "Working on …"`. Substitute vision for the other role. The tool appends to the primary board, shared immediately. Never edit the branch copy independently. Each branch commits its own code only. The integrator commits the shared board to main. Remote collaborators use PR comments until the integrator mirrors them.
2. Log each milestone, blocker, changed interface, test result and handoff. Include commit hash and next dependency. Use active, blocked, review or done. Keep public entries free of personal data. This board is public, keep credentials and private notes out.
3. Do not touch another owner's area. For shared contract changes log a proposal, wait for the other owner's acknowledgement and have integration update the schema, examples and tests together. Keep v1 compatible. Use a new version for breaking changes.
4. Work in separate worktrees. Do not switch the other agent's branch, reset, clean or force push. Merge main into the feature branch at agreed sync points. Run npm test and your module tests. Hand off via a draft PR or commit hash. The integrator merges after checking both instruments, unavailable inputs and fallback.
5. Keep API keys server-side. No recorded media, personal information or raw frames in Git or coaching payloads. No external posts, form submissions or messages without the user's authorization.
