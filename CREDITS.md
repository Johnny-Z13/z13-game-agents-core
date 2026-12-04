# Credits and provenance

Johnny Venables built Z13 Game Agents at Z13 Labs to investigate timing and difficulty in game prototypes. The Z13 implementation in this distribution is available under the [MIT licence](LICENSE).

## Where the idea came from

Thank you to **[Kevin Zhang](https://x.com/kzdagoof)** and **[Max Bittker](https://x.com/maxbittker)**, the authors of [Game Autoresearch Bench](https://gameautoresearch.github.io/), and to the contributors to [their repository](https://github.com/gameautoresearch/gameautoresearch.github.io).

Their research explores how agents can train game-playing policies under a compute budget. The [Game Autoresearch skill at the revision I studied](https://github.com/gameautoresearch/gameautoresearch.github.io/tree/708509eb569a1c1f7dcbf2461801e8eee1fde1f1/.agents/skills/game-autoresearch) and its notes on adapters and visual verification informed how I set up experiments, separated player decisions from scoring and checked results through controls.

I wrote this smaller local toolkit for repeatable scripted playtests. It includes a reaction drill, pixel matching, browser input, end-result checks, local reporting and a project skill. It contains none of the upstream games, training harness or models. This is an independent project. No affiliation or endorsement is implied.

The [original MIT notice](UPSTREAM-LICENSE.txt) is reproduced verbatim and belongs to the Game Autoresearch Bench contributors. Please keep that acknowledgement and the applicable copyright notices when sharing this work.

## Tools that make the tests possible

| Project | Contribution and credit | Licence |
|---|---|---|
| [Node.js](https://github.com/nodejs/node) | Runtime and test runner, Node.js contributors | [Node licence and bundled notices](https://github.com/nodejs/node/blob/main/LICENSE) |
| [Playwright and Playwright Core](https://github.com/microsoft/playwright) | Browser control, input and clock, Microsoft and contributors. Their notice also credits the [Puppeteer](https://github.com/puppeteer/puppeteer) project. | [Apache 2.0](https://github.com/microsoft/playwright/blob/main/LICENSE) and [NOTICE](https://github.com/microsoft/playwright/blob/main/NOTICE) |
| [Chromium](https://www.chromium.org/) | Browser used by the visual tests, the Chromium authors | [Chromium licence](https://chromium.googlesource.com/chromium/src/+/main/LICENSE) and included third-party notices |
| [pngjs](https://github.com/pngjs/pngjs) | Screenshot decoding, Luke Page and original contributors, derived from work by Kuba Niegowski | [MIT](https://github.com/pngjs/pngjs/blob/main/LICENSE) |
| [fsevents](https://github.com/fsevents/fsevents) | Optional macOS dependency, Philipp Dunkel, Ben Noordhuis, Elan Shankar and Paul Miller | [MIT](https://github.com/fsevents/fsevents/blob/master/LICENSE) |

Dependencies and the browser install separately and retain their own terms. See the lockfile for exact package versions and the installed packages for their full licence and third-party notices. The Z13 licence grants no rights over games, assets or player data you supply.
