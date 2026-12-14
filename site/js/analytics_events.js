// Where usage analytics counts and what it sends, with no DOM or PostHog, so
// that tests/ can check it under Node.

import { outcome } from "./game.js";

// The only address visits are counted at.
export const PRODUCTION_HOST = "skyjo.benbirt.io";

// Events sent besides "$pageview". Keep player names and scores out of them.

export function gameStarted(game, { rematch }) {
  return {
    name: "game_started",
    players: game.players.length,
    target: game.target,
    rematch,
  };
}

// game is a won game. celebration is the Settings choice, including "random".
export function gameWon(game, celebration) {
  return {
    name: "game_won",
    players: game.players.length,
    rounds: game.rounds.length,
    winners: outcome(game).winners.length,
    celebration,
  };
}
