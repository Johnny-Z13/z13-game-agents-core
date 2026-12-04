# Contributing

Small fixes, clearer examples and reports of confusing behaviour are welcome. For a new adapter, open an issue describing the game interface, what the player can see, how it acts and how an independent observer checks the outcome.

## Keep real games and players private

Use the included drill or a minimal example you are allowed to publish. Describe the expected result, observed result, operating system, Node version and command with personal paths removed. Leave actual game test data, local settings, recordings, screenshots, logs, builds and credentials off GitHub. Issues and pull requests are public. Maintainers do not need your data folder.

## Before opening a pull request

1. Keep the change focused. Document any new assumptions, inputs or limits in the README.
2. Add a test for the behaviour. Run `npm test`, `npm run demo` and any affected live mode. Say what you verified and what remains untested.
3. Check the staged files and diff. Keep generated output out. Credit borrowed ideas and include applicable notices for any code you have permission to contribute.
4. Explain the problem, what changed and how to reproduce it with synthetic data.

By submitting code you agree to make that contribution available under the project's MIT licence. Be kind, give credit and welcome people trying their first contribution.
