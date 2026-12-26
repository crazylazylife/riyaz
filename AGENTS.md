# Riyaz parallel work

Read [the live board](PROGRESS.md) and [integration contract](contracts/README.md) before editing. On the same machine, **the primary checkout's PROGRESS.md is authoritative**. Resolve it from either checkout with `git rev-parse --path-format=absolute --git-common-dir` and use its parent directory. Run `node tools/progress.mjs` to read it.

The primary folder is `sarvam-hackathon/`. Its local `riyaz-teaching/` directory is a linked Git checkout of the same repository. Run teaching commands from that checkout and edit its `teaching/` directory. Never stage the nested checkout in the parent. Merge the teaching branch into main so its changes land in the single tracked `teaching/` directory.

| Owner | Branch | Exclusive write area |
|---|---|---|
| Vision and integration | codex/vision and main | prototype/, app/, tests/, setup.sh, root package files, docs/, updates/, tools/, contracts/, root documentation and integration |
| Tutorial and Sarvam | codex/teaching | teaching/ including its own dependencies, tests, server, lessons and docs |

1. Before starting, check claims and append a claim using `node tools/progress.mjs teaching active "Working on …"`. Substitute vision for the other role. The tool appends to the primary board, shared immediately. Never edit the branch copy independently. Each branch commits its own code only. The integrator commits the shared board to main. Remote collaborators use PR comments until the integrator mirrors them.
2. Log each milestone, blocker, changed interface, test result and handoff. Include commit hash and next dependency. Use active, blocked, review or done. Keep public entries free of personal data. This board is public, keep credentials and private notes out.
3. Do not touch another owner's area. For shared contract changes log a proposal, wait for the other owner's acknowledgement and have integration update the schema, examples and tests together. Keep v1 compatible. Use a new version for breaking changes.
4. Work in separate worktrees. Do not switch another agent's branch, reset, clean or force push. Keep the single learner interface at `/tutorial/`. The prototype is a developer test bench.
5. Keep API keys server-side. No recorded media, personal information or raw frames in Git or coaching payloads. No external posts, form submissions or messages without the user's authorization.

## Publish every milestone

The user authorizes both agents to push their own milestone commits and the integrator to publish tested merges to `main` throughout the hackathon. Do this after each milestone, including documentation and test milestones. Do not batch work until the end of the day.

1. Each owner fetches origin, merges any newer `origin/main` into their own branch, reviews the staged diff for ownership and public safety, runs `npm test` and applicable module tests, and commits just their changes. On a failed check, log the blocker and fix it before publishing the milestone.
2. Push immediately with `git push origin codex/vision` or `git push origin codex/teaching`. Check the remote tip with `git ls-remote origin refs/heads/<branch>`. Log the pushed hash, tests and next dependency as `review` on the shared board. If push fails, record `blocked` with the actual error and retry safely. A local commit is not a published milestone.
3. The integrator checks both branches for pending reviews at each handoff and before ending work. Fetch and merge each ready tip into an up-to-date local `main` immediately. In a separate main worktree, copy the authoritative primary board into the main commit without editing the copy. Run `sh setup.sh` on a fresh checkout or dependency change, then `npm run test:all`. Smoke-test the single tutorial with bansuri, guitar, missing device permissions and coaching fallback. Keep a failing merge off remote main, log the blocker and coordinate a fix with its owner.
4. Log the tested merge hash and results on the primary board, commit the board to main and run `git push origin main`. Fetch again and verify the milestone is an ancestor of `origin/main` using `git merge-base --is-ancestor <hash> origin/main`. If main advanced, merge and retest before retrying. Both owners sync their own branches from published main before the next milestone. Keep newer board entries intact during sync.
