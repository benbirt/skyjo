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
- Shows every player as a hot-air balloon. Points are weight: a balloon starts
  at the top, sinks as its player's total grows and lands when the total reaches
  the target; the highest balloon is in the lead. Below the balloons is a list
  with each player's place, total and last round's score, marking who starts the
  next round; the player who ended the last round starts the next. Every round
  is recorded in a table, and any round can be changed or deleted.
- Celebrates the winner with a balloon lift-off, shooting stars, the northern
  lights, a sunrise or a surprise, chosen in Settings, with optional sound.
- Follows the device's light or dark mode: a daytime sky or a night sky.
- Keeps the game in the browser's local storage, so a reload loses nothing.
  The game never leaves the browser. For what the deployed site counts, see
  [Usage analytics](#usage-analytics).

This is an unofficial scorecard. Skyjo is a game by Magilano.

## Development

The site is plain HTML, CSS and JavaScript modules, with no bundler or compile
step. The browser loads the modules in `site/js` as they are; the only build
step copies `posthog-js` into the site (`//:posthog`). Bazel runs the tests
under Node and assembles the site.

```sh
bazel test //...              # the tests in tests/ and //tools:bazelrc_test
bazel run //:serve            # the site at http://localhost:8080/
bazel build //:public         # the site as deployed, in bazel-bin/public
bazel run //tools:format      # format every file (benbirt/bazel-style)
bazel run //tools:lint        # lint the Starlark
```

The rules live in `site/js/game.js`, apart from the page so that they can be
tested on their own. `site/js/analytics_events.js` is split out the same way
for what analytics counts and when, checked by `//:analytics_test` alongside
`js/posthog.js` in `//:public`. `site/js/app.js` is the page,
`site/js/celebrate.js` the celebrations, `site/js/balloon.js` the balloon
drawing, `site/js/sound.js` the sound effects (made with the Web Audio API)
and `site/js/analytics.js` the PostHog client.

## Usage analytics

The deployed site (`skyjo.benbirt.io`) counts visits with PostHog on its EU
cloud (`eu.i.posthog.com`), in cookieless mode. The SDK stores nothing in the
browser: no cookies, local storage or session storage. (The scorecard keeps
the game in local storage under `skyjo/v1`; that is unrelated and
never sent.) PostHog's servers count daily visitors from a hash of IP address
and user agent with a salt discarded each day. Unique visitors are therefore
per day only, and person profiles are off.

All automatic collection in the SDK is off: autocapture, page leave, heatmaps,
session recording, surveys, feature flags, exceptions and web vitals. The SDK
loads no scripts from PostHog's servers
(`disable_external_dependency_loading`).

The only events sent are `$pageview` (from `site/js/analytics.js`) and the two
built in `site/js/analytics_events.js`:

- `$pageview`: once the page has loaded.
- `game_started`: when a game begins from the setup form or with Rematch.
  Properties: `players` (count), `target` and `rematch` (boolean).
- `game_won`: when saving or deleting a round turns an unfinished game into a
  won one. Properties: `players`, `rounds`, `winners` (how many share the win) and
  `celebration` (the Settings choice, which may be `random`). Changing rounds so that a won game
  becomes unfinished and is won again counts again.

Player names and scores are never sent. PostHog's SDK adds the page's address
and standard browser details (browser, OS, screen size, language, time zone
and referrer).

A visit is counted only when the hostname is `skyjo.benbirt.io`, the browser
is not automated (`navigator.webdriver`), Do Not Track is not `"1"` and Global
Privacy Control is not on (`mayCount` in `site/js/analytics_events.js`).
Otherwise nothing is sent and `js/posthog.js` is never fetched, so
`bazel run //:serve`, tests and forks are not counted. Events triggered before
`js/posthog.js` has loaded are queued. If `js/posthog.js` cannot load (an ad
blocker, say), nothing is counted.

Events go to a PostHog project shared with `benbirt.io`, `eavesbard.com`,
`flip7.benbirt.io` and `tlog.benbirt.io`, told apart by host. The project token in
`site/js/analytics.js` is public and can only send events.

`posthog-js` is an npm dependency in `package.json` and `pnpm-lock.yaml`,
fetched by Bazel through `aspect_rules_js`. Install scripts are disabled in
`pnpm-workspace.yaml`. `//:posthog` in `BUILD.bazel` copies the package's
`dist/module.no-external.js` (about 470 kB; the one file in the package that
needs no others) to `js/posthog.js`, and its licence to `posthog-LICENSE.txt`.

## Deployment and updates

- `.github/workflows/ci.yml` calls benbirt/github-infra's `bazel-ci` action
  on pull requests and pushes to `main` to run tests, formatting and lint
  checks, and deploys `main` to GitHub Pages.
- [benbirt/github-infra](https://github.com/benbirt/github-infra) runs
  `scheduled-bazel-updates.yml` daily to open pull requests for Bazel, Bazel
  module and Node updates and turn on auto-merge; its
  `dependabot-auto-merge.yml` runs hourly to turn on auto-merge for the
  weekly `posthog-js` and GitHub Actions pull requests from
  `.github/dependabot.yml`. Both workflows use benbirt/github-infra's
  `AUTOMATION_TOKEN`, so this repository needs no `AUTOMATION_TOKEN` secret;
  pull requests merge once CI passes. To change the `posthog-js` version by
  hand, use the `pnpm` command in `MODULE.bazel`.
- The `skyjo.benbirt.io` DNS record is in
  [benbirt/benbirt.io](https://github.com/benbirt/benbirt.io)'s `infra/`.
