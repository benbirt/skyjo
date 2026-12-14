// The page: setup, the scoreboard, round entry and settings. State is kept in
// localStorage so that a reload or a locked phone loses nothing.

import { countVisits } from "./analytics.js";
import { gameStarted, gameWon, PRODUCTION_HOST } from "./analytics_events.js";
import { balloonColour, balloonSvg } from "./balloon.js";
import * as G from "./game.js";
import { celebrate } from "./celebrate.js";
import * as sound from "./sound.js";

// Counts this visit; countEvent counts what happens in it.
const countEvent = countVisits(PRODUCTION_HOST);

const STORE = "skyjo/v1";
const $ = (id) => document.getElementById(id);

const state = {
  game: null,
  lastNames: ["", ""],
  lastTarget: G.DEFAULT_TARGET,
  celebration: "liftoff",
  sound: true,
};

function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORE) ?? "null");
    if (!saved) return;
    state.game = G.validGame(saved.game);
    if (Array.isArray(saved.lastNames) && saved.lastNames.every((n) => typeof n === "string")) {
      state.lastNames = saved.lastNames.length >= 2 ? saved.lastNames : [...saved.lastNames, "", ""].slice(0, 2);
    }
    if (Number.isInteger(saved.lastTarget) && saved.lastTarget > 0) state.lastTarget = saved.lastTarget;
    if (G.CELEBRATIONS.some((c) => c.id === saved.celebration)) state.celebration = saved.celebration;
    if (typeof saved.sound === "boolean") state.sound = saved.sound;
  } catch {
    // Unreadable state: start afresh.
  }
}

function save() {
  try {
    localStorage.setItem(STORE, JSON.stringify(state));
  } catch {
    // Private browsing or a full quota: carry on without saving.
  }
}

let toastTimer = 0;
function toast(text) {
  const t = $("toast");
  t.textContent = text;
  t.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove("show"), 3200);
}

function el(tag, props = {}, ...children) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === "class") e.className = v;
    else if (k === "dataset") Object.assign(e.dataset, v);
    else if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
    else if (v !== undefined && v !== null && v !== false) e.setAttribute(k, v === true ? "" : v);
  }
  for (const c of children.flat()) {
    if (c !== null && c !== undefined && c !== false) e.append(c);
  }
  return e;
}

const signed = (n) => (n > 0 ? `+${n}` : String(n));

// ---- Setup ----

const defaultName = (i) => `Player ${i + 1}`;

function renderSetup() {
  const list = $("player-inputs");
  // With more than two players, ✕ removes the row. A game needs two, so with
  // only two it clears the name instead, and does nothing while it is empty.
  const removes = state.lastNames.length > 2;
  list.replaceChildren(
    ...state.lastNames.map((name, i) => {
      const button = el(
        "button",
        {
          type: "button",
          class: "icon-btn",
          "aria-label": removes ? `Remove player ${i + 1}` : `Clear player ${i + 1}`,
          disabled: !removes && name === "",
          onclick: () => {
            if (removes) state.lastNames.splice(i, 1);
            else state.lastNames[i] = "";
            save();
            renderSetup();
            if (!removes) list.querySelectorAll("input")[i].focus();
          },
        },
        "✕",
      );
      return el(
        "li",
        {},
        el("span", { class: "seat", style: `--c:${balloonColour(i)}` }, String(i + 1)),
        el("input", {
          type: "text",
          value: name,
          placeholder: defaultName(i),
          "aria-label": `Player ${i + 1}`,
          autocomplete: "off",
          autocapitalize: "words",
          enterkeyhint: "next",
          maxlength: "24",
          oninput: (e) => {
            state.lastNames[i] = e.target.value;
            save();
            if (!removes) button.disabled = e.target.value === "";
          },
        }),
        button,
      );
    }),
  );
  $("target").value = state.lastTarget;
  $("add-player").hidden = state.lastNames.length >= 18;
}

function startGame(e) {
  e.preventDefault();
  sound.unlock();
  const names = state.lastNames.map((n, i) => n.trim() || defaultName(i));
  const lower = names.map((n) => n.toLowerCase());
  if (new Set(lower).size !== lower.length) {
    $("setup-error").textContent = "Each player needs a different name.";
    return;
  }
  const target = Number.parseInt($("target").value, 10);
  try {
    state.game = G.newGame(names, { target });
  } catch (err) {
    $("setup-error").textContent = err.message;
    return;
  }
  $("setup-error").textContent = "";
  state.lastTarget = target;
  save();
  countEvent(gameStarted(state.game, { rematch: false }));
  render();
  window.scrollTo(0, 0);
}

// ---- The flight ----

// Every player is a hot-air balloon and points are weight: a balloon sinks
// from the "0" line to the ground, which it reaches at the target. The
// balloons are kept between renders so that they glide to their new heights.
let flightKey = "";

function renderFlight(game, totals, out) {
  const flight = $("flight");
  const key = game.players.map((p) => p.id).join(",");
  if (key !== flightKey) {
    flightKey = key;
    flight.replaceChildren(
      el("div", { class: "ground" }),
      el("div", { class: "mark zero" }, el("span", {}, "0")),
      el("div", { class: "mark landing" }, el("span", {})),
      ...game.players.map((p, i) => {
        const float = el("div", { class: "float" });
        const balloon = el(
          "div",
          { class: "balloon", style: `--i:${i};--n:${game.players.length};--c:${balloonColour(i)}` },
          float,
          el("span", { class: "tag" }),
        );
        balloon.dataset.id = p.id;
        return balloon;
      }),
    );
  }
  flight.querySelector(".landing span").textContent = String(game.target);

  // Heights are measured to the bottom of the basket. Negative totals stretch
  // the scale upwards so that the best balloon is never off the top.
  const lowest = Math.min(0, ...game.players.map((p) => totals[p.id]));
  const fraction = (total) => Math.max(0, Math.min(1, (total - lowest) / (game.target - lowest)));
  const height = flight.clientHeight;
  let basket = 0;
  let top = 0;
  for (const balloon of flight.querySelectorAll(".balloon")) {
    const p = game.players.find((q) => q.id === balloon.dataset.id);
    const total = totals[p.id];
    const float = balloon.querySelector(".float");
    if (float.dataset.total !== String(total)) {
      float.dataset.total = String(total);
      float.innerHTML = balloonSvg(String(total));
    }
    const won = out.state === "won" && out.winners.includes(p);
    if (won !== Boolean(balloon.querySelector(".crown"))) {
      if (won) balloon.prepend(el("span", { class: "crown" }, "👑"));
      else balloon.querySelector(".crown").remove();
    }
    balloon.querySelector(".tag").textContent = p.name;
    balloon.classList.toggle("landed", total >= game.target);
    basket = float.offsetHeight;
    top = 22;
    const landed = height - 12 - balloon.offsetHeight;
    balloon.style.top = `${top + fraction(total) * (landed - top)}px`;
  }
  const landedBasket = height - 12 - (flight.querySelector(".balloon")?.offsetHeight ?? 0) + basket;
  flight.querySelector(".zero").style.top = `${top + basket + fraction(0) * (landedBasket - top - basket)}px`;
  flight.querySelector(".landing").style.top = `${height}px`;
}

// ---- Scoreboard ----

let previousTotals = {};

function renderGame() {
  const game = state.game;
  const totals = G.totals(game);
  const ranks = G.ranks(game);
  const out = G.outcome(game);
  const starter = G.starter(game);
  const finished = out.state === "won";
  const won = (p) => finished && out.winners.includes(p);
  const lastRound = game.rounds.at(-1);
  const lastCounted = lastRound ? G.counted(game, lastRound) : null;

  $("status").replaceChildren(
    el("span", {}, finished ? `Finished after ${game.rounds.length} rounds` : `Round ${game.rounds.length + 1}`),
    el("span", {}, `Ends at ${game.target}`),
    el("span", {}, "Lowest total wins"),
  );

  renderFlight(game, totals, out);

  const best = Math.min(...game.players.map((p) => totals[p.id]));
  $("scores").replaceChildren(
    ...game.players.map((p, i) => {
      const total = totals[p.id];
      const delta = lastCounted ? lastCounted[p.id] : null;
      const wasDoubled = lastRound?.closer === p.id && G.doubled(game, lastRound);
      const leader = game.rounds.length > 0 && total === best;
      const changed = previousTotals[p.id] !== undefined && previousTotals[p.id] !== total;
      return el(
        "li",
        { class: `score${leader ? " leader" : ""}${won(p) ? " winner" : ""}` },
        el("span", { class: "seat", style: `--c:${balloonColour(i)}`, title: "Place" }, String(ranks[p.id])),
        el(
          "div",
          { class: "who" },
          el(
            "div",
            { class: "name" },
            won(p) ? "👑 " : "",
            p.name,
            !finished && starter === p
              ? el("span", { class: "starter-chip", title: "Ended the last round, so starts this one" }, "STARTS")
              : null,
          ),
          el(
            "div",
            { class: "meta" },
            delta === null
              ? "No rounds yet"
              : el("span", { class: `delta ${delta < 0 ? "down" : ""}` }, `${signed(delta)} last round`),
            wasDoubled ? el("span", { class: "delta doubled" }, " · doubled") : null,
          ),
        ),
        el("div", { class: `total${total < 0 ? " negative" : ""}${changed ? " bump" : ""}` }, String(total)),
      );
    }),
  );
  previousTotals = totals;

  // Round history.
  const table = $("history-table");
  if (game.rounds.length === 0) {
    $("history").hidden = true;
  } else {
    $("history").hidden = false;
    let running = Object.fromEntries(game.players.map((p) => [p.id, 0]));
    table.replaceChildren(
      el(
        "thead",
        {},
        el(
          "tr",
          {},
          el("th", {}, "#"),
          ...game.players.map((p, i) => el("th", { scope: "col", style: `--c:${balloonColour(i)}` }, p.name)),
        ),
      ),
      el(
        "tbody",
        {},
        ...game.rounds.map((r, i) => {
          const c = G.counted(game, r);
          const double = G.doubled(game, r);
          running = Object.fromEntries(game.players.map((p) => [p.id, running[p.id] + c[p.id]]));
          return el(
            "tr",
            {
              tabindex: "0",
              "aria-label": `Change round ${i + 1}`,
              onclick: () => openRound(i),
              onkeydown: (e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  openRound(i);
                }
              },
            },
            el("td", {}, String(i + 1)),
            ...game.players.map((p) => {
              const closer = r.closer === p.id;
              const v = r.scores[p.id];
              return el(
                "td",
                {
                  class: closer && double ? "doubled" : v < 0 ? "neg" : "",
                  title: `${closer ? (double ? `Ended the round: doubled to ${c[p.id]}. ` : "Ended the round. ") : ""}Total ${running[p.id]}`,
                },
                closer ? "🏁 " : "",
                String(v),
                closer && double ? "×2" : "",
              );
            }),
          );
        }),
      ),
      el("tfoot", {}, el("tr", {}, el("td", {}, "Σ"), ...game.players.map((p) => el("td", {}, String(totals[p.id]))))),
    );
  }

  $("winner-bar").hidden = !finished;
  if (finished) {
    $("winner-text").textContent =
      `🏆 ${G.listNames(out.winners)} ${out.winners.length > 1 ? "share the win" : "wins"} with ${out.total}!`;
  }
  $("score-round").hidden = finished;
  $("score-round").textContent = `Score round ${game.rounds.length + 1}`;
  $("undo").disabled = game.rounds.length === 0;
}

function render() {
  const playing = state.game !== null;
  $("setup").hidden = playing;
  $("game").hidden = !playing;
  if (playing) renderGame();
  else renderSetup();
}

// ---- Round entry ----

const entry = { index: null, texts: {}, closer: null, selected: 0, error: "" };

function openRound(index = null) {
  sound.unlock();
  const game = state.game;
  entry.index = index;
  entry.selected = 0;
  entry.texts = {};
  entry.closer = null;
  entry.error = "";
  if (index !== null) {
    const round = game.rounds[index];
    for (const p of game.players) entry.texts[p.id] = String(round.scores[p.id]);
    entry.closer = round.closer;
  }
  $("round-title").textContent = index === null ? `Round ${game.rounds.length + 1}` : `Change round ${index + 1}`;
  $("delete-round").hidden = index === null;
  renderEntries();
  $("round-dialog").showModal();
}

// The round as typed so far, or null while it is incomplete.
function draftRound() {
  try {
    return G.makeRound(state.game, entry.texts, entry.closer);
  } catch {
    return null;
  }
}

function renderEntries() {
  const game = state.game;
  const draft = draftRound();
  const double = draft !== null && G.doubled(game, draft);
  $("entry-list").replaceChildren(
    ...game.players.map((p, i) => {
      const text = entry.texts[p.id] ?? "";
      const shown = text === "" ? "–" : text;
      const closer = entry.closer === p.id;
      return el(
        "li",
        {},
        el(
          "button",
          {
            type: "button",
            class: "entry",
            role: "option",
            "aria-selected": String(i === entry.selected),
            onclick: () => {
              entry.selected = i;
              renderEntries();
            },
          },
          el("span", { class: "seat", style: `--c:${balloonColour(i)}` }),
          el(
            "span",
            { class: "name" },
            p.name,
            closer ? el("span", { class: "flag", title: "Ended the round" }, " 🏁") : null,
          ),
          closer && double ? el("span", { class: "doubling" }, `doubled: ${draft.scores[p.id] * 2}`) : null,
          el("span", { class: `value${text === "" ? " empty" : ""}${text.startsWith("-") ? " neg" : ""}` }, shown),
        ),
      );
    }),
  );
  const selected = game.players[entry.selected];
  const ended = $("ended");
  ended.textContent = `🏁 ${selected.name} ended the round`;
  ended.setAttribute("aria-pressed", String(entry.closer === selected.id));
  $("round-error").textContent = entry.error;
  const isLast = entry.selected === game.players.length - 1;
  $("next-entry").textContent =
    isLast || entry.index !== null ? "Save round" : `Next: ${game.players[entry.selected + 1].name} ›`;
  $("entry-list").children[entry.selected]?.scrollIntoView({ block: "nearest" });
}

function selectedId() {
  return state.game.players[entry.selected].id;
}

function press(key) {
  const id = selectedId();
  entry.texts[id] = G.keypad(entry.texts[id] ?? "", key);
  entry.error = "";
  if (state.sound) sound.tick();
  renderEntries();
}

function toggleEnded() {
  const id = selectedId();
  entry.closer = entry.closer === id ? null : id;
  entry.error = "";
  renderEntries();
}

function advance() {
  const game = state.game;
  if (entry.index === null && entry.selected < game.players.length - 1) {
    entry.selected += 1;
    entry.error = "";
    renderEntries();
    return;
  }
  saveRound();
}

function saveRound() {
  const game = state.game;
  let round;
  try {
    round = G.makeRound(game, entry.texts, entry.closer);
  } catch (err) {
    // Go to the player whose score is missing.
    if (err.player) entry.selected = game.players.indexOf(err.player);
    entry.error = err.message;
    renderEntries();
    return;
  }
  const before = G.outcome(game).state;
  state.game = entry.index === null ? G.addRound(game, round) : G.replaceRound(game, entry.index, round);
  save();
  $("round-dialog").close();
  render();
  afterChange(before);
}

function afterChange(before) {
  if (G.outcome(state.game).state === "won" && before !== "won") {
    countEvent(gameWon(state.game, state.celebration));
    party();
  }
}

function party() {
  const out = G.outcome(state.game);
  if (out.state !== "won") return;
  const kind = G.pickCelebration(state.celebration);
  $("banner-title").textContent = out.winners.length > 1 ? "Winners!" : "Winner!";
  celebrate(kind, {
    name: G.listNames(out.winners),
    detail: `${out.total} points in ${state.game.rounds.length} rounds`,
    withSound: state.sound,
  });
}

// ---- Settings ----

function renderSettings() {
  $("celebration-choices").replaceChildren(
    ...G.CELEBRATIONS.map((c) =>
      el(
        "label",
        { class: "choice" },
        el("input", {
          type: "radio",
          name: "celebration",
          value: c.id,
          checked: state.celebration === c.id,
          onchange: () => {
            state.celebration = c.id;
            save();
          },
        }),
        el("span", {}, el("b", { "aria-hidden": "true" }, c.emoji), c.label),
      ),
    ),
  );
  $("sound").checked = state.sound;
  const game = state.game;
  $("rename-section").hidden = !game;
  if (game) {
    $("rename-list").replaceChildren(
      ...game.players.map((p, i) =>
        el(
          "li",
          {},
          el("span", { class: "seat", style: `--c:${balloonColour(i)}` }, String(i + 1)),
          el("input", {
            type: "text",
            value: p.name,
            maxlength: "24",
            "aria-label": `Name of player ${i + 1}`,
            onchange: (e) => {
              state.game = G.renamePlayer(state.game, p.id, e.target.value);
              save();
              render();
            },
          }),
        ),
      ),
    );
  }
}

// ---- Wiring ----

function wire() {
  $("setup-form").addEventListener("submit", startGame);
  $("add-player").addEventListener("click", () => {
    state.lastNames.push("");
    save();
    renderSetup();
    const inputs = $("player-inputs").querySelectorAll("input");
    inputs[inputs.length - 1].focus();
  });
  $("player-inputs").addEventListener("keydown", (e) => {
    if (e.key !== "Enter" || e.target.tagName !== "INPUT") return;
    const inputs = [...$("player-inputs").querySelectorAll("input")];
    const i = inputs.indexOf(e.target);
    if (i < inputs.length - 1) {
      e.preventDefault();
      inputs[i + 1].focus();
    }
  });
  $("target").addEventListener("change", (e) => {
    const v = Number.parseInt(e.target.value, 10);
    if (v > 0) {
      state.lastTarget = v;
      save();
    }
  });

  $("score-round").addEventListener("click", () => openRound());
  $("undo").addEventListener("click", () => {
    const game = state.game;
    if (game.rounds.length === 0) return;
    const last = game.rounds.length - 1;
    state.game = G.removeRound(game, last);
    save();
    render();
    toast(`Round ${last + 1} removed`);
  });
  $("new-game").addEventListener("click", () => {
    const game = state.game;
    if (game.rounds.length > 0 && G.outcome(game).state !== "won" && !confirm("End this game and start a new one?"))
      return;
    // Leave unnamed seats empty so that they show the placeholder again.
    state.lastNames = game.players.map((p, i) => (p.name === defaultName(i) ? "" : p.name));
    state.game = null;
    save();
    render();
  });
  $("rematch").addEventListener("click", () => {
    state.game = G.rematch(state.game);
    previousTotals = {};
    save();
    countEvent(gameStarted(state.game, { rematch: true }));
    render();
    toast("New game, same players. Good luck!");
  });
  $("celebrate-again").addEventListener("click", () => {
    sound.unlock();
    party();
  });

  // Round dialog.
  $("keypad").addEventListener("click", (e) => {
    const key = e.target.closest("button")?.dataset.key;
    if (key) press(key);
  });
  $("ended").addEventListener("click", toggleEnded);
  $("next-entry").addEventListener("click", advance);
  $("close-round").addEventListener("click", () => $("round-dialog").close());
  $("delete-round").addEventListener("click", () => {
    if (!confirm(`Delete round ${entry.index + 1}?`)) return;
    const before = G.outcome(state.game).state;
    state.game = G.removeRound(state.game, entry.index);
    save();
    $("round-dialog").close();
    render();
    afterChange(before);
  });
  $("round-dialog").addEventListener("keydown", (e) => {
    if (e.target.tagName === "INPUT") return;
    if (/^[0-9]$/.test(e.key)) press(e.key);
    else if (e.key === "Backspace") press("back");
    else if (e.key === "-") press("neg");
    else if (e.key === "Enter") {
      e.preventDefault();
      advance();
    } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const n = state.game.players.length;
      entry.selected = (entry.selected + (e.key === "ArrowDown" ? 1 : n - 1)) % n;
      renderEntries();
    } else return;
  });
  // A tap on the backdrop closes the sheet.
  for (const d of document.querySelectorAll("dialog")) {
    d.addEventListener("click", (e) => {
      if (e.target === d) d.close();
    });
  }

  // The balloons' heights are in pixels of the flight's height.
  window.addEventListener("resize", () => {
    if (state.game) renderGame();
  });

  // Settings.
  $("open-settings").addEventListener("click", () => {
    renderSettings();
    $("settings-dialog").showModal();
  });
  $("sound").addEventListener("change", (e) => {
    state.sound = e.target.checked;
    save();
  });
  $("preview").addEventListener("click", () => {
    sound.unlock();
    $("settings-dialog").close();
    const out = state.game && G.outcome(state.game);
    $("banner-title").textContent = "Winner!";
    celebrate(G.pickCelebration(state.celebration), {
      name: out?.state === "won" ? G.listNames(out.winners) : "You!",
      detail: "This is how the winner will be celebrated",
      withSound: state.sound,
    });
  });
}

load();
wire();
render();
