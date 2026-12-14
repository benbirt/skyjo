// Insights for PostHog's "Skyjo Scorecard usage" dashboard. The query
// builders come from benbirt/posthog and are typed against Event, so a chart
// can only use an event and property listed there. //posthog:insights writes
// INSIGHTS as insights.json for dashboard.tf. //posthog:insights.check runs
// each query through PostHog's query API, because tofu plan does not check
// queries.

import { dashboard, type Insight } from "@benbirt/posthog-dashboard";

/** Written by hand to match benbirt/flip7-scorecard's analytics.js and site/js/analytics_events.js; keep in sync. */
type Event =
  | { name: "$pageview" }
  | { name: "game_started"; players: number; target: number; rematch: boolean }
  | { name: "game_won"; players: number; rounds: number; winners: number; celebration: string };

// Filters every query to $host = skyjo.benbirt.io; the project is shared with other sites.
const { trend, funnel } = dashboard<Event>("skyjo.benbirt.io");

/** The dashboard, row by row. The keys name the resources in OpenTofu, so renaming one replaces its insight. */
export const INSIGHTS: Record<string, Insight> = {
  visitors: {
    name: "Visitors per day",
    description:
      "Unique visitors each day. Cookieless, so visitors can't be told apart across days: don't add days up.",
    tile: { x: 0, y: 0, w: 6, h: 5 },
    query: trend("$pageview", { math: "dau", interval: "day" }),
  },
  referrers: {
    name: "Page views, by referrer",
    description: "Page views in the last 90 days, by the site that linked here ($direct: none).",
    tile: { x: 6, y: 0, w: 6, h: 5 },
    query: trend("$pageview", { math: "total", interval: "day", breakdown: "$referring_domain", asBars: true }),
  },
  games: {
    name: "Games started and won",
    description: "Games started, rematches included, and games played to a winner, each week.",
    tile: { x: 0, y: 5, w: 6, h: 5 },
    query: trend(["game_started", "game_won"], { math: "total", interval: "week" }),
  },
  funnel: {
    name: "From visit to a finished game",
    description: "Visitors who started a game, and went on to finish one, within a day.",
    tile: { x: 6, y: 5, w: 6, h: 5 },
    query: funnel([
      ["$pageview", "Visited"],
      ["game_started", "Started a game"],
      ["game_won", "Finished a game"],
    ]),
  },
  players: {
    name: "Games, by number of players",
    description: "Games started in the last 90 days, by how many players.",
    tile: { x: 0, y: 10, w: 4, h: 5 },
    query: trend("game_started", { math: "total", interval: "day", breakdown: "players", asBars: true }),
  },
  rematches: {
    name: "Games, by rematch",
    description: "Games started in the last 90 days, from Rematch (true) or from the setup form (false).",
    tile: { x: 4, y: 10, w: 4, h: 5 },
    query: trend("game_started", { math: "total", interval: "day", breakdown: "rematch", asBars: true }),
  },
  targets: {
    name: "Games, by target",
    description: "Games started in the last 90 days, by the total that ends the game.",
    tile: { x: 8, y: 10, w: 4, h: 5 },
    query: trend("game_started", { math: "total", interval: "day", breakdown: "target", asBars: true }),
  },
  rounds: {
    name: "Rounds per game",
    description: "Average number of rounds in a game played to a winner, each week.",
    tile: { x: 0, y: 15, w: 6, h: 5 },
    query: trend("game_won", { math: "avg", of: "rounds", interval: "week" }),
  },
  celebrations: {
    name: "Wins, by celebration",
    description: "Games won in the last 90 days, by the celebration chosen in Settings (random: Surprise me).",
    tile: { x: 6, y: 15, w: 6, h: 5 },
    query: trend("game_won", { math: "total", interval: "day", breakdown: "celebration", asBars: true }),
  },
};
