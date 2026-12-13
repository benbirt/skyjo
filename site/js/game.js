// Game rules and state, with no DOM, so that tests/ can check them on their
// own.

export const DEFAULT_TARGET = 100;
export const MAX_DIGITS = 3;

export const CELEBRATIONS = [
  { id: "liftoff", label: "Lift-off", emoji: "🎈" },
  { id: "stars", label: "Shooting stars", emoji: "🌠" },
  { id: "aurora", label: "Northern lights", emoji: "🌌" },
  { id: "sunrise", label: "Sunrise", emoji: "🌅" },
  { id: "random", label: "Surprise me", emoji: "🎲" },
];

let nextId = 0;
function newId() {
  nextId += 1;
  return `p${Date.now().toString(36)}${nextId}`;
}

// names: player names in seating order.
export function newGame(names, { target = DEFAULT_TARGET } = {}) {
  const players = names
    .map((n) => n.trim())
    .filter((n) => n !== "")
    .map((name) => ({ id: newId(), name }));
  if (players.length < 2) throw new Error("A game needs at least two players.");
  if (!Number.isInteger(target) || target <= 0) throw new Error("The target must be a positive whole number.");
  return { players, rounds: [], target, startedAt: Date.now() };
}

// A new game with the same players, target and seating order.
export function rematch(game) {
  return newGame(
    game.players.map((p) => p.name),
    { target: game.target },
  );
}

// A round is { scores, closer }: the sum of each player's cards by player id,
// and the id of the player who ended the round by turning over their last
// card.

// Whether the closer's score counts double: it does unless it is lower than
// everyone else's. Only a positive score is doubled.
export function doubled(game, round) {
  const own = round.scores[round.closer];
  if (own === undefined || own <= 0) return false;
  return game.players.some((p) => p.id !== round.closer && (round.scores[p.id] ?? 0) <= own);
}

// What each player adds to their total for a round.
export function counted(game, round) {
  const c = {};
  for (const p of game.players) c[p.id] = round.scores[p.id] ?? 0;
  if (doubled(game, round)) c[round.closer] *= 2;
  return c;
}

export function totals(game) {
  const t = {};
  for (const p of game.players) t[p.id] = 0;
  for (const round of game.rounds) {
    const c = counted(game, round);
    for (const p of game.players) t[p.id] += c[p.id];
  }
  return t;
}

// The game ends after the round in which anyone reaches the target. The
// lowest total wins, and players tied for it share the win.
export function outcome(game) {
  const t = totals(game);
  const all = game.players.map((p) => t[p.id]);
  if (game.rounds.length === 0 || Math.max(...all) < game.target) return { state: "playing" };
  const best = Math.min(...all);
  return { state: "won", winners: game.players.filter((p) => t[p.id] === best), total: best };
}

// Standard competition ranking ("1, 2, 2, 4"), by total, lowest first.
export function ranks(game) {
  const t = totals(game);
  const r = {};
  for (const p of game.players) {
    r[p.id] = 1 + game.players.filter((q) => t[q.id] < t[p.id]).length;
  }
  return r;
}

// The player who ended the last round starts the next one. Nobody is known
// to start the first: that depends on the cards turned over.
export function starter(game) {
  const last = game.rounds.at(-1);
  return game.players.find((p) => p.id === last?.closer) ?? null;
}

// The text for one score after a keypad key: "0"–"9", "back", "neg" or
// "clear".
export function keypad(text, key) {
  const negative = text.startsWith("-");
  const digits = negative ? text.slice(1) : text;
  if (key === "clear") return "";
  if (key === "back") return text.slice(0, -1);
  if (key === "neg") return negative ? digits : `-${digits}`;
  if (!/^[0-9]$/.test(key)) return text;
  if (digits === "0") return (negative ? "-" : "") + key;
  if (digits.length >= MAX_DIGITS) return text;
  return text + key;
}

// Whether a score's text is a whole number yet, rather than "" or "-".
export function entered(text) {
  return /^-?[0-9]+$/.test(text ?? "");
}

// A round from the texts typed for each player (by player id) and the id of
// the player who ended it. Throws an Error with a `player` to say whose score
// is missing, or without one if nobody is marked as having ended the round.
export function makeRound(game, texts, closer) {
  const scores = {};
  for (const p of game.players) {
    if (!entered(texts[p.id])) throw Object.assign(new Error(`Enter ${p.name}'s score.`), { player: p });
    // "-0" would otherwise become a negative zero.
    scores[p.id] = Number.parseInt(texts[p.id], 10) || 0;
  }
  if (!game.players.some((p) => p.id === closer)) throw new Error("Mark who ended the round.");
  return { scores, closer };
}

export function addRound(game, round) {
  return { ...game, rounds: [...game.rounds, round] };
}

export function replaceRound(game, index, round) {
  const rounds = game.rounds.slice();
  rounds[index] = round;
  return { ...game, rounds };
}

export function removeRound(game, index) {
  return { ...game, rounds: game.rounds.filter((_, i) => i !== index) };
}

export function renamePlayer(game, id, name) {
  const trimmed = name.trim();
  if (trimmed === "") return game;
  return {
    ...game,
    players: game.players.map((p) => (p.id === id ? { ...p, name: trimmed } : p)),
  };
}

// "Ana", "Ana and Bo", "Ana, Bo and Cy".
export function listNames(players) {
  const names = players.map((p) => p.name);
  if (names.length <= 1) return names.join("");
  return `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
}

export function pickCelebration(choice, random = Math.random) {
  if (choice !== "random") return choice;
  const real = CELEBRATIONS.filter((c) => c.id !== "random");
  return real[Math.floor(random() * real.length)].id;
}

// Checks state read back from storage; returns null if it is not a game.
export function validGame(g) {
  if (!g || typeof g !== "object") return null;
  if (!Array.isArray(g.players) || g.players.length < 2) return null;
  if (!g.players.every((p) => p && typeof p.id === "string" && typeof p.name === "string")) return null;
  if (!Array.isArray(g.rounds)) return null;
  for (const r of g.rounds) {
    if (!r || typeof r !== "object" || !r.scores || typeof r.scores !== "object") return null;
    if (!g.players.every((p) => Number.isInteger(r.scores[p.id]))) return null;
    if (!g.players.some((p) => p.id === r.closer)) return null;
  }
  if (!Number.isInteger(g.target) || g.target <= 0) return null;
  return g;
}
