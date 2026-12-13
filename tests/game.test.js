import assert from "node:assert/strict";
import { test } from "node:test";

import * as G from "../site/js/game.js";

// Plays rounds given as [closer's seat, ...each player's score].
function play(game, ...rounds) {
  for (const [closer, ...scores] of rounds) {
    const round = { scores: {}, closer: game.players[closer].id };
    game.players.forEach((p, i) => {
      round.scores[p.id] = scores[i];
    });
    game = G.addRound(game, round);
  }
  return game;
}

const byName = (game, values) => Object.fromEntries(game.players.map((p) => [p.name, values[p.id]]));

test("a game needs two named players and a positive target", () => {
  assert.throws(() => G.newGame(["Ana", " "]), /two players/);
  assert.throws(() => G.newGame(["Ana", "Bo"], { target: 0 }), /positive/);
  const game = G.newGame([" Ana ", "", "Bo"]);
  assert.deepEqual(
    game.players.map((p) => p.name),
    ["Ana", "Bo"],
  );
  assert.equal(game.target, 100);
  assert.notEqual(game.players[0].id, game.players[1].id);
});

test("totals add up every round, negative scores included", () => {
  const game = play(G.newGame(["Ana", "Bo"]), [0, 10, 25], [1, 30, -4]);
  assert.deepEqual(byName(game, G.totals(game)), { Ana: 40, Bo: 21 });
});

test("ending the round with the lowest score costs nothing extra", () => {
  const game = play(G.newGame(["Ana", "Bo", "Cy"]), [0, 5, 6, 20]);
  assert.equal(G.doubled(game, game.rounds[0]), false);
  assert.deepEqual(byName(game, G.totals(game)), { Ana: 5, Bo: 6, Cy: 20 });
});

test("ending the round without the lowest score doubles it", () => {
  const game = play(G.newGame(["Ana", "Bo", "Cy"]), [0, 12, 6, 20]);
  assert.equal(G.doubled(game, game.rounds[0]), true);
  assert.deepEqual(byName(game, G.totals(game)), { Ana: 24, Bo: 6, Cy: 20 });
});

test("a tie for the lowest score doubles it too", () => {
  const game = play(G.newGame(["Ana", "Bo"]), [1, 7, 7]);
  assert.deepEqual(byName(game, G.totals(game)), { Ana: 7, Bo: 14 });
});

test("zero and negative scores are never doubled", () => {
  const game = play(G.newGame(["Ana", "Bo"]), [0, 0, -3], [0, -2, -5]);
  assert.equal(G.doubled(game, game.rounds[0]), false);
  assert.equal(G.doubled(game, game.rounds[1]), false);
  assert.deepEqual(byName(game, G.totals(game)), { Ana: -2, Bo: -8 });
});

test("nobody wins below the target", () => {
  const game = play(G.newGame(["Ana", "Bo"]), [1, 99, 50]);
  assert.equal(G.outcome(game).state, "playing");
  assert.equal(G.outcome(G.newGame(["Ana", "Bo"])).state, "playing");
});

test("the lowest total wins once anyone reaches the target", () => {
  const game = play(G.newGame(["Ana", "Bo", "Cy"]), [1, 60, 20, 30], [2, 45, 25, 10]);
  const out = G.outcome(game);
  assert.equal(out.state, "won");
  assert.deepEqual(
    out.winners.map((p) => p.name),
    ["Cy"],
  );
  assert.equal(out.total, 40);
});

test("the doubling can end the game", () => {
  const game = play(G.newGame(["Ana", "Bo"]), [0, 50, 10]);
  assert.equal(G.outcome(game).winners[0].name, "Bo");
});

test("players tied for the lowest total share the win", () => {
  const game = play(G.newGame(["Ana", "Bo", "Cy"]), [0, 10, 100, 20], [1, 20, 5, 10]);
  const out = G.outcome(game);
  assert.deepEqual(
    out.winners.map((p) => p.name),
    ["Ana", "Cy"],
  );
  assert.equal(out.total, 30);
});

test("ranks put the lowest total first and share places on ties", () => {
  const game = play(G.newGame(["Ana", "Bo", "Cy", "Di"]), [3, 10, 30, 30, 5]);
  assert.deepEqual(
    game.players.map((p) => G.ranks(game)[p.id]),
    [2, 3, 3, 1],
  );
});

test("whoever ended the last round starts the next", () => {
  let game = G.newGame(["Ana", "Bo", "Cy"]);
  assert.equal(G.starter(game), null);
  game = play(game, [2, 1, 2, 0]);
  assert.equal(G.starter(game).name, "Cy");
  game = play(game, [0, 1, 2, 3]);
  assert.equal(G.starter(game).name, "Ana");
});

test("makeRound needs every score and who ended the round", () => {
  const game = G.newGame(["Ana", "Bo"]);
  const [a, b] = game.players;
  assert.deepEqual(G.makeRound(game, { [a.id]: "-5", [b.id]: "12" }, b.id), {
    scores: { [a.id]: -5, [b.id]: 12 },
    closer: b.id,
  });
  assert.ok(Object.is(G.makeRound(game, { [a.id]: "-0", [b.id]: "0" }, a.id).scores[a.id], 0));
  assert.throws(
    () => G.makeRound(game, { [a.id]: "3", [b.id]: "-" }, a.id),
    (e) => e.player === b && /Bo's score/.test(e.message),
  );
  assert.throws(
    () => G.makeRound(game, { [a.id]: "3", [b.id]: "4" }, null),
    (e) => e.player === undefined && /ended the round/.test(e.message),
  );
});

test("keypad", () => {
  const k = G.keypad;
  assert.equal(k("", "4"), "4");
  assert.equal(k("4", "2"), "42");
  assert.equal(k("0", "7"), "7");
  assert.equal(k("123", "4"), "123");
  assert.equal(k("42", "back"), "4");
  assert.equal(k("42", "clear"), "");
  assert.equal(k("42", "neg"), "-42");
  assert.equal(k("-42", "neg"), "42");
  assert.equal(k("", "neg"), "-");
  assert.equal(k("-", "5"), "-5");
  assert.equal(k("-0", "5"), "-5");
  assert.equal(k("-123", "4"), "-123");
  assert.equal(k("1", "x"), "1");
});

test("rounds can be changed and removed", () => {
  let game = play(G.newGame(["Ana", "Bo"]), [0, 10, 20], [0, 30, 40]);
  const [a, b] = game.players;
  game = G.replaceRound(game, 0, { scores: { [a.id]: 1, [b.id]: 2 }, closer: b.id });
  assert.deepEqual(byName(game, G.totals(game)), { Ana: 31, Bo: 44 });
  game = G.removeRound(game, 1);
  assert.deepEqual(byName(game, G.totals(game)), { Ana: 1, Bo: 4 });
});

test("rematch keeps players and the target but not rounds", () => {
  const game = play(G.newGame(["Ana", "Bo"], { target: 150 }), [0, 200, 0]);
  const next = G.rematch(game);
  assert.deepEqual(
    next.players.map((p) => p.name),
    ["Ana", "Bo"],
  );
  assert.equal(next.target, 150);
  assert.equal(next.rounds.length, 0);
});

test("renaming ignores blank names", () => {
  const game = G.newGame(["Ana", "Bo"]);
  const id = game.players[0].id;
  assert.equal(G.renamePlayer(game, id, "  ").players[0].name, "Ana");
  assert.equal(G.renamePlayer(game, id, " Anna ").players[0].name, "Anna");
});

test("listNames", () => {
  const names = (...n) => G.listNames(n.map((name) => ({ name })));
  assert.equal(names("Ana"), "Ana");
  assert.equal(names("Ana", "Bo"), "Ana and Bo");
  assert.equal(names("Ana", "Bo", "Cy"), "Ana, Bo and Cy");
});

test("pickCelebration resolves 'random' to a real celebration", () => {
  assert.equal(G.pickCelebration("fireworks"), "fireworks");
  const ids = new Set();
  for (const r of [0, 0.3, 0.6, 0.99]) ids.add(G.pickCelebration("random", () => r));
  assert.ok(!ids.has("random"));
  assert.equal(ids.size, 4);
});

test("validGame rejects damaged saved state", () => {
  const game = play(G.newGame(["Ana", "Bo"]), [0, 3, 4]);
  const [a, b] = game.players;
  assert.deepEqual(G.validGame(JSON.parse(JSON.stringify(game))), game);
  assert.equal(G.validGame(null), null);
  assert.equal(G.validGame({ ...game, players: [a] }), null);
  assert.equal(G.validGame({ ...game, target: "100" }), null);
  assert.equal(G.validGame({ ...game, rounds: [{ [a.id]: 3, [b.id]: 4 }] }), null);
  assert.equal(G.validGame({ ...game, rounds: [{ scores: { [a.id]: "3", [b.id]: 4 }, closer: a.id }] }), null);
  assert.equal(G.validGame({ ...game, rounds: [{ scores: { [a.id]: 3, [b.id]: 4 }, closer: "x" }] }), null);
});
