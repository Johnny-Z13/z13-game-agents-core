# Z13 Game Agents

[MIT licence](LICENSE) · [Credits](CREDITS.md) · [Contributing](CONTRIBUTING.md)

**Run repeatable playtests on your own machine.** Change how quickly a scripted player responds, see where it starts missing, and inspect the frames and inputs behind each result.

I built this at Z13 Labs while testing my own game prototypes. In one puzzle, moving the final tap by a single simulation tick flipped the outcome even though the player followed the same recipe. That gave me a very specific moment to watch in the next human playtest.

This work builds on ideas shared by **Kevin Zhang, Max Bittker** and the [Game Autoresearch Bench](https://gameautoresearch.github.io/) contributors and their [Game Autoresearch skill](https://github.com/gameautoresearch/gameautoresearch.github.io/tree/708509eb569a1c1f7dcbf2461801e8eee1fde1f1/.agents/skills/game-autoresearch). Their work helped me think about how to define a repeatable task and check what an agent actually did. I’m sharing my implementation so other developers can try it, adapt the approach and share what they find.

The public kit includes a reaction game, a configurable browser player, three testing modes and local reports. The players follow explicit rules. You need no model account, training run or GPU. Project-specific integrations and unreleased games stay separate. Use trusted offline games and keep this folder outside your game.

**Your playtest data stays on your machine.** Back up the `Z13-Game-Agents` folder in your home directory separately from this repository. The runner has no reporting service, analytics or automatic uploads. There is no need to send us your data.

## First five minutes

1. Install [Node.js](https://nodejs.org/en/download) version 22 or newer with npm. Reopen your terminal after installing. Check with `node --version` and `npm --version`.
2. Clone the repository or choose **Code → Download ZIP** on GitHub and extract it. Open a terminal in the folder containing `package.json`. On macOS you can type `cd `, drag the folder into Terminal and press Return.
3. Run each line below. The first two download the locked dependencies and the matching browser. Nothing needs installing inside your game.

```sh
npm ci
npm run setup
npm run doctor
npm test
npm run demo
npm run reports
```

Open `~/Z13-Game-Agents/runs/index.html` for a searchable local list. On Windows, start in `%USERPROFILE%\Z13-Game-Agents`. The doctor and reports commands print the exact paths. Rerun `npm run reports` after new tests to refresh it.

If you use Codex, open this checkout as your project. The [project skill](.agents/skills/z13-game-agents/SKILL.md) includes a reusable playtest workflow. Try asking “Use $z13-game-agents to find the timing boundary in the included drill and show me the evidence.” The command line works independently of any assistant.

## What a run looks like

The practice game asks the player to click a yellow circle before it disappears. Each cell below is one attempt. A response exactly at the deadline misses.

| Time available | 150 ms delay | 300 ms delay | 450 ms delay | 600 ms delay |
|---|---|---|---|---|
| 600 ms | Hit | Hit | Hit | Miss |
| 400 ms | Hit | Hit | Miss | Miss |
| 250 ms | Hit | Miss | Miss | Miss |
| 150 ms | Miss | Miss | Miss | Miss |

Each mode should produce **6 hits in 16 attempts**. That checks the measurement against a known rule. To learn what real players find difficult, take the same question into a human playtest.

| Mode | How the player acts | How it gets a result |
|---|---|---|
| Engine | Calls the game's rules directly | Reads the simulated outcome. Fast for controlled comparisons. |
| Screen | Locates the circle in a screenshot and sends a mouse click | Reads the resulting colour from another screenshot. |
| Hybrid | Uses the same visual decision and click | Cross-checks the visible result against the game's existing end record. |

Try `npm run demo -- --mode screen --delays 100,200,350`. Each cell uses a separate controlled clock. Screen and hybrid save example frames. To include real capture and dispatch time, run `npm run screen`, then `npm run screen -- --hybrid`. Each plays one live 1.5-second round. A busy computer can miss. The kit sends input inside its own Chromium page.

## Find a timing boundary

Try the kind of experiment that got me interested in this. Hold the task constant and change the response delay by one millisecond.

```sh
npm run demo -- --mode hybrid --delays 249,250,251
```

Look at the 250 ms row. The first attempt should hit and the next two should miss. In the run folder, compare the saved cue and result frames with the game’s end record in `report.json`. This example has a deliberately exact deadline. In your own game, repeat around the suspected boundary and check what someone playing through the controls actually sees.

## Try your own game

Start with one question, such as whether a 300 ms response still catches a particular cue. Pick a self-contained static web export that starts the test scene on load. Choose a conspicuous cue and two distinct end indicators. Copy [the example profile](demo/profile.json) into your private games folder as `my-test.json` and edit that copy.

- Set `game` to a short lowercase name, `entry` to the HTML path inside the export, and optionally `revision` to a build identifier. Choose the viewport in CSS pixels.
- Give each marker an RGB hex colour and a minimum matching pixel count. Optional `tolerance` allows 0–64 units per colour channel. Optional `region` is [left, top, width, height] measured from the top left. Use it to exclude decorations. If several objects match, their combined centre may be empty.
- Choose `click` to click the original centre after `delayMs`, or one key such as `Space`, `Enter`, `ArrowLeft` or `a`. The player waits `cooldownMs` after dispatch before responding again. A persistent cue can trigger repeatedly. A moving target can leave the sampled position.
- Set `seconds` to a 1–120 second observation limit. Success and failure colours must be mutually exclusive. A timeout means neither outcome was recognised in time. Check the saved first, cue and last frames before treating this as a gameplay problem.
- For hybrid only, set `telemetryId` to the ID of an existing element whose final text is small JSON. An optional `outcome` value of `hit` or `miss` is compared with the screen. Read disagreements before pooling results. If your game exposes no such record, use screen mode.

```sh
npm run screen -- --game "/path/to/static-export" --profile "/path/to/my-test.json"
npm run screen -- --game "/path/to/static-export" --profile "/path/to/my-test.json" --hybrid
```

For a working keyboard example, copy the supplied profile, set `action` to `Space`, and use `--game demo --profile "/path/to/my-test.json"`. Repeat across delays, record the build and count timeouts separately. For human comparisons, use willing testers, keep first attempts separate and match the level, device and controls.

The browser reads assets from the selected directory. It blocks external asset requests, WebSockets and service workers, and starts with fresh browser storage. Use a dedicated export containing only game files. Games requiring a backend, multiple simultaneous actions, a native desktop window or a gamepad need another adapter. There is no universal game discovery or automatic understanding of objectives.

For an engine adapter, follow [the drill runner](src/drill.js) and [rules](demo/rules.js). Import a pure step or scoring function from a trusted isolated copy. Define what the player may observe, its available actions, reset, clock, cutoff and independent scoring. Pass the game directory in `protect` to [recordRun](src/runs.js). Keep all output under its supplied run folder. Never patch a game to run a test.

## Keep a personal setup

Run `npm run doctor` once. In your home directory, create `Z13-Game-Agents/games/my-game.json` with the two paths below. Point the first at a trusted static export and the second at your private copy of the marker profile. Relative paths resolve beside this JSON file. On Windows use forward slashes or escaped backslashes in JSON.

```json
{
  "game": "/path/to/static-export",
  "profile": "my-test.json"
}
```

Now use `npm run screen -- --preset my-game`. Add `--hybrid` only if your game already supplies end telemetry. Each person can use different profiles with an identical clone.

## Where results go

The default location is **`~/Z13-Game-Agents/`**, outside the Git checkout. The tilde means your home directory. Windows users can paste `%USERPROFILE%\Z13-Game-Agents` into Explorer.

| Inside this folder | What to keep |
|---|---|
| `games/` | Your presets and any marker profiles you store here |
| `runs/` | Reports, per-attempt measurements and sampled frames |
| `runs/index.html` | Searchable local index rebuilt by `npm run reports` |

Back up the whole folder privately. Keep any game exports or profiles referenced elsewhere in your own backup too. To restore, copy the folder to the new computer, adjust paths in your presets and run `npm run reports`. Cloning, pulling or replacing the code does not restore or erase your results.

For a different location set **`Z13_DATA_DIR`** to an absolute directory outside both the checkout and your games before running commands. Use the same value for every command. For example, in a macOS or Linux terminal run `export Z13_DATA_DIR="$HOME/Playtests"`. In PowerShell run `$env:Z13_DATA_DIR = "$HOME/Playtests"`. This chooses a location without moving existing files. Choose separate folders for separate clients or projects. Treat synced folders and backups according to your own privacy requirements.

Upgrading from the original starter kit? With no tests running, copy the old checkout’s `runs/` contents into the new `runs/` directory, keeping existing folders intact. Move any personal profiles to `games/`, refresh the index and verify your backup before retiring the old checkout.

The runner writes locally. Installing dependencies and Chromium contacts their download services. Live browser play uses a fresh context and local static assets. Only test trusted games. Other tools you choose, such as cloud backups, AI assistants or GitHub issues, have their own data handling. Never commit or attach real playtest material here. Use synthetic examples for discussions.

### Reading reports

Each attempt has its own folder under `runs/`. Use `npm run reports` to find it. Markdown is for reading. JSON uses `z13-playtest/2` with game, mode, settings, start time, runner and Node versions and status. A complete run adds finish time, source, metrics, limitations and evidence filenames. A measured miss or timeout can be a complete run. A failed run records an error. A lingering running status can indicate interruption. Invalid setup can fail before a run starts.

Keep reports private until reviewed. Screenshots, file paths, profile settings and end telemetry can identify projects or players. Nothing is automatically published.

## If something goes wrong

- Missing package.json usually means the terminal is one directory too high. Run `npm ci` again after moving into the extracted folder.
- If Chromium is missing, rerun `npm run setup` under the same account. On managed machines ask IT about browser dependencies. For engine-only testing, use `npm run demo -- --mode engine` after `npm ci`.
- If the screen is blank, check the entry path, local assets and whether the game needs a server. If the player never reacts, compare the saved frame with the colour, region and minimum pixel count.
- For a new release extract into a fresh folder. Keep previous reports separately. Review the profile and rerun the drill before comparing builds.

## Share what you find

I’d love examples of a timing issue you caught, a cue the player misread or a game that needs different controls. Open a GitHub issue with your operating system, Node version, the command you ran, and what you expected and observed. Please use a small example you have permission to share. Leave private game assets, raw recordings and player data out.

For code changes, include a focused test and update this README when behaviour changes. Run `npm test` and `npm run demo` before sending a pull request. Mention any platforms or modes you couldn’t check. The initial release was exercised on macOS.

## Acknowledgements

Thanks to the [Game Autoresearch Bench contributors](https://github.com/gameautoresearch/gameautoresearch.github.io) for sharing their research workflow. Z13 Game Agents is an independent implementation. The public kit includes its own scripted players and reporting code. It does not bundle the upstream training harness or benchmark games. Browser control uses [Playwright](https://github.com/microsoft/playwright) and screenshot reading uses [pngjs](https://github.com/pngjs/pngjs).

The public Z13 code is released under MIT. You can use, modify and redistribute it, including commercially. Keep the copyright and permission notice with copies or substantial portions. See the [full credits and dependency notices](CREDITS.md) for provenance and the separate upstream MIT notice.

Johnny Venables · Z13 Labs
