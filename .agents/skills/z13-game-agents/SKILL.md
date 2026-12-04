---
name: z13-game-agents
description: Run repeatable local game playtests with Z13 Game Agents. Use for timing boundaries, visual cue checks, comparing scripted response delays, and reading playtest reports.
---

# Z13 Game Agents

Work from the runner checkout containing package.json and src/drill.js. Read its README and any project instructions there. If the skill was installed separately, locate the caller's checkout or ask where it lives. Keep the runner and data outside the game. Never edit, patch, install into or tune a game for a test.

1. Define one question, an observable outcome, a bounded attempt count and the game revision. Use trusted offline exports. Run `npm run doctor` to locate the installation's private data. See the README for first setup.
2. For a known baseline run `npm run demo`. Each mode should produce 6 hits in 16 attempts. For a boundary check run `npm run demo -- --mode hybrid --delays 249,250,251`. The 250 ms window should give hit, miss, miss.
3. For a configured static game use `npm run screen -- --preset NAME`. Only use `--hybrid` when an existing end record is available. Keep telemetry out of action selection. Inspect sampled frames and repeat a surprising result before drawing conclusions. A timeout can indicate a bad marker. Custom engine integrations need their own controls, clock and scoring.
4. Run `npm run reports`. Return the local report location, build, timing assumptions, counts including misses and timeouts, evidence of disagreement and a concrete human check. Separate prescribed delay, observed behaviour and inference. Never present a scripted result as a human success rate.

Keep profiles, reports, logs, screenshots, game builds and participant details local. Never attach them to an issue or send them elsewhere automatically. No training, scheduling, publication or deployment is part of a playtest.
