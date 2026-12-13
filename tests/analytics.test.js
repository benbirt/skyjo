import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import { gameStarted, gameWon, PRODUCTION_HOST } from "../site/js/analytics_events.js";
import * as G from "../site/js/game.js";

// analytics.js comes from benbirt/flip7-scorecard, so it is only in the built site.
const { mayCount: mayCountAt } = await import("../public/js/analytics.js");
const mayCount = (env) => mayCountAt(env, PRODUCTION_HOST);

const visitor = {
  hostname: PRODUCTION_HOST,
  webdriver: false,
  doNotTrack: null,
  globalPrivacyControl: undefined,
};

test("only an ordinary visit to the deployed site is counted", () => {
  assert.equal(mayCount(visitor), true);
  assert.equal(mayCount({ ...visitor, doNotTrack: "0" }), true);
  assert.equal(mayCount({ ...visitor, globalPrivacyControl: false }), true);
  for (const change of [
    { hostname: "localhost" },
    { hostname: "127.0.0.1" },
    { hostname: "benbirt.github.io" },
    { hostname: `evil.${PRODUCTION_HOST}` },
    { webdriver: true },
    { doNotTrack: "1" },
    { globalPrivacyControl: true },
  ]) {
    assert.equal(mayCount({ ...visitor, ...change }), false, JSON.stringify(change));
  }
});

test("events describe the game's shape, without names or scores", () => {
  let game = G.newGame(["Ana Secret", "Bo Secret", "Cy Secret"], { target: 150 });
  assert.deepEqual(gameStarted(game, { rematch: false }), {
    name: "game_started",
    players: 3,
    target: 150,
    rematch: false,
  });
  assert.equal(gameStarted(G.rematch(game), { rematch: true }).rematch, true);

  const [a, b, c] = game.players;
  game = G.addRound(game, { scores: { [a.id]: 77, [b.id]: -3, [c.id]: 9 }, closer: b.id });
  game = G.addRound(game, { scores: { [a.id]: 88, [b.id]: 12, [c.id]: 0 }, closer: c.id });
  const won = gameWon(game, "random");
  assert.deepEqual(won, { name: "game_won", players: 3, rounds: 2, winners: 2, celebration: "random" });
  assert.doesNotMatch(JSON.stringify([gameStarted(game, { rematch: false }), won]), /Secret|77|88|165/);
});

test("the built site serves PostHog apart from its own code", () => {
  const site = new URL("../public/", import.meta.url);
  const own = readFileSync(new URL("js/analytics.js", site), "utf8");
  assert.match(own, /import\("\.\/posthog\.js"\)/);
  const sdk = readFileSync(new URL("js/posthog.js", site), "utf8");
  // Self-contained: no static imports.
  assert.doesNotMatch(sdk, /\bimport\s*(\{[^}]*\}|\*\s*as\s+\w+|\w+)?\s*(from)?\s*["']/);
  assert.match(readFileSync(new URL("posthog-LICENSE.txt", site), "utf8"), /PostHog/);
});
