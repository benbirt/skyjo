# Skyjo Scorecard

A scorecard for the card game Skyjo, made for phones: <https://skyjo.benbirt.io>

- Enter each round's scores on a big keypad; scores may be negative. Every
  score must be entered, and the player who ended the round by turning over
  their last card first must be marked, before the round can be saved.
- Doubles the score of the player who ended the round unless it is lower than
  every other player's that round; a tie doubles it, and only positive scores
  are doubled. The doubling is shown before the round is saved and in the round
  history.
- Plays until someone reaches 100 by default, or any target chosen at setup.
  The game ends after the round in which someone reaches it; the lowest total
  wins, and players tied for the lowest total share the win.
- Shows each player's place, total and last round's score, who starts the next
  round, and every round; any round can be changed or deleted. The player who
  ended the last round starts the next.
- Celebrates the winner with champagne, fireworks, confetti, a trophy or a
  surprise, chosen in Settings, with optional sound.
- Keeps the game in the browser's local storage, so a reload loses nothing.
  There is no server and no tracking.

This is an unofficial scorecard. Skyjo is a game by Magilano.

## Development

The site is plain HTML, CSS and JavaScript modules, with no build step and no
dependencies. Bazel tests the game rules under Node and assembles the site.

```sh
bazel test //...              # the tests in tests/ and //tools:bazelrc_test
bazel run //:serve            # the site at http://localhost:8080/
bazel build //:public         # the site as deployed, in bazel-bin/public
bazel run //tools:format      # format every file (benbirt/bazel-style)
bazel run //tools:lint        # lint the Starlark
```

The rules live in `site/js/game.js`, apart from the page so that they can be
tested on their own. `site/js/app.js` is the page, `site/js/celebrate.js`
the celebrations and `site/js/sound.js` the sound effects, made with the Web
Audio API.

## Deployment and updates

- `.github/workflows/ci.yml` calls benbirt/github-infra's `bazel-ci` action
  on pull requests and pushes to `main` to run tests, formatting and lint
  checks, and deploys `main` to GitHub Pages.
- [benbirt/github-infra](https://github.com/benbirt/github-infra) runs
  `scheduled-bazel-updates.yml` daily to open pull requests for Bazel, Bazel
  module and Node updates and turn on auto-merge; its
  `dependabot-auto-merge.yml` runs hourly to turn on auto-merge for the
  weekly GitHub Actions pull requests from `.github/dependabot.yml`. Both
  workflows use benbirt/github-infra's `AUTOMATION_TOKEN`, so this repository
  needs no `AUTOMATION_TOKEN` secret; pull requests merge once CI passes.
- The `skyjo.benbirt.io` DNS record is in
  [benbirt/benbirt.io](https://github.com/benbirt/benbirt.io)'s `infra/`.
