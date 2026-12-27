import { english, t, resumeOnSwitch } from "./language.js";
import { bindProgress } from "./progress.js";
import { selector } from "./selector.js";
import { explorer } from "./explorer.js";
import { story } from "./story.js";
import { leaks } from "./leaks.js";
import { study } from "./study.js";
import { memory } from "./memory.js";
let deck;
import { makePlan, configure, planLabel, shortcuts } from "./plan.js";
import { getProgress, saveProgress } from "./store.js";
let plan;
import { names as titles, tips } from "./ru.js";
import { Chessground } from "../vendor/chessground.min.js";
import { Chess } from "../vendor/chess.js";
import { loadCourse } from "./courses.js";
import { getCustomCourses } from "./store.js";
import { applyTheme } from "./theme.js";

const el = (id) => document.getElementById(id);
const names = { ...titles };
for (const item of getCustomCourses()) names[item.id] = item.title;
selector(
  el("course"),
  () => course.id,
  (id) => {
    el("course").value = id;
    open();
  },
);
const live = explorer(el("live-controls"), el("rates"));
document.addEventListener("click", (e) => {
  if (!e.target.closest("summary")) el("more").open = false;
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") el("more").open = false;
});
applyTheme({ pieces: "cburnett" });
document.documentElement.style.removeProperty("--light-sq");
document.documentElement.style.removeProperty("--dark-sq");
const game = new Chess();
const board = Chessground(el("board"), {
  animation: { duration: 140 },
  movable: { free: false, events: { after: answer } },
  premovable: { enabled: false },
});
let course,
  stats,
  index,
  moves,
  target,
  timer,
  key,
  mode = "learn",
  assisted;
const position = () => game.fen().split(" ").slice(0, 4).join(" ");
function save() {
  stats.index = index;
  deck.save();

  refreshReviews();
}
function refreshReviews() {
  el("progress").textContent =
    Object.values(stats.days).reduce((sum, n) => sum + n, 0) * 10 +
    " XP · серия " +
    deck.streak() +
    " дн.";
  const count = pending().length;
  document.querySelector("[data-mode=weak]").textContent = count
    ? t("Повторить · ", "Review · ") + count
    : "Всё повторено";
  const review = document.querySelector("[data-mode=weak]");
  review.disabled = !count && mode !== "weak";
  review.title = count
    ? "Ошибки и позиции на сегодня"
    : "На сегодня повторений нет";
  el("score").textContent = stats.total
    ? t("С первой попытки ", "First try ") + stats.correct + " / " + stats.total
    : "";
}
function message(title, detail = "") {
  el("title").textContent = title;
  el("detail").textContent = detail;
}
let viewing = null;
let resumeAfterHistory = null;
function schedule(action, delay) {
  resumeAfterHistory = action;
  timer = setTimeout(() => {
    resumeAfterHistory = null;
    timer = null;
    action();
  }, delay);
}
let preview = null;
function renderHistory() {
  const history = game.history();
  const current = viewing ?? history.length;
  el("back").disabled = current === 0;
  el("forward").disabled = current === history.length;
  const list = el("moves");
  list.replaceChildren();
  if (!history.length) list.textContent = "Начальная позиция";
  history.forEach((san, i) => {
    const button = document.createElement("button");
    button.textContent = (i % 2 ? "" : i / 2 + 1 + ". ") + san;
    button.setAttribute("aria-current", i + 1 === current);
    button.onclick = () => browse(i + 1);
    list.append(button);
  });
  const selected = list.children[current - 1];
  list.scrollLeft = selected ? selected.offsetLeft - list.clientWidth / 2 : 0;
}
function browse(n) {
  const history = game.history();
  if (n < 0 || n > history.length || n === (viewing ?? history.length)) return;
  if (n === history.length) {
    viewing = preview = null;
    el("return").hidden = true;
    el("live").hidden = false;
    if (resumeAfterHistory) {
      const action = resumeAfterHistory;
      resumeAfterHistory = null;
      timer = null;
      action();
      return;
    }
    draw(!timer && !el("advance").disabled && !el("hint").disabled);
    if (mode === "learn" && !timer && n < moves.length) hint();
    return;
  }
  if (timer) clearTimeout(timer);
  viewing = n;
  preview = new Chess();
  for (const san of history.slice(0, n)) preview.move(san);
  live.show(preview.fen(), preview.history({ verbose: true }).at(-1));
  const last = preview.history({ verbose: true }).at(-1);
  board.set({
    fen: preview.fen(),
    turnColor: preview.turn() === "w" ? "white" : "black",
    lastMove: last ? [last.from, last.to] : undefined,
    check: preview.inCheck(),
    movable: { color: undefined, dests: new Map() },
  });
  board.setAutoShapes([]);
  el("return").hidden = false;
  el("live").hidden = true;
  renderHistory();
}
el("return").onclick = () => browse(game.history().length);
el("back").onclick = () => browse((viewing ?? game.history().length) - 1);
el("forward").onclick = () => browse((viewing ?? game.history().length) + 1);
function draw(active) {
  viewing = preview = null;
  el("return").hidden = true;
  el("live").hidden = false;
  const dests = new Map();
  if (active)
    for (const move of game.moves({ verbose: true })) {
      if (!dests.has(move.from)) dests.set(move.from, []);
      dests.get(move.from).push(move.to);
    }
  const last = game.history({ verbose: true }).at(-1);
  board.set({
    fen: game.fen(),
    orientation: course.color,
    turnColor: game.turn() === "w" ? "white" : "black",
    lastMove: last ? [last.from, last.to] : undefined,
    check: game.inCheck(),
    movable: { color: active ? course.color : undefined, dests },
  });
  board.setAutoShapes([]);
  const ply = game.history().length;
  live.show(game.fen(), last);
  el("bar").style.width = (100 * ply) / moves.length + "%";
  renderHistory();
  el("hint").disabled = !active;
}
function hint() {
  board.setAutoShapes([{ orig: target.from, dest: target.to, brush: "green" }]);
}
function turn() {
  timer = null;
  const ply = game.history().length;
  if (ply === moves.length) {
    draw(false);
    el("turn").textContent = "Готово";
    const progress = getProgress(course.id);
    progress.discovered[index] ||= Date.now();
    progress.finishedAny = true;
    saveProgress(course.id, progress);
    message("Вариант пройден");
    el("advance").textContent = "Следующий вариант →";
    el("advance").onclick = next;
    el("advance").disabled = false;
    if (mode !== "learn") schedule(next, 600);
    return;
  }
  if (game.turn() !== course.color[0]) {
    game.move(moves[ply]);
    return turn();
  }
  target = game.moves({ verbose: true }).find((m) => m.san === moves[ply]);
  key = position() + " " + target.san;
  assisted = false;
  el("advance").disabled = false;
  el("advance").hidden = mode !== "learn";
  el("advance").textContent = t("Сделать ход ", "Play ") + target.san;
  el("advance").onclick = () => answer(target.from, target.to);
  el("hint").hidden = mode === "learn";
  draw(true);
  el("turn").textContent =
    course.color === "white" ? "Ход белых" : "Ход чёрных";
  if (mode === "learn") {
    const path = moves.slice(0, ply + 1).join(" ");
    message(
      t("Сыграйте ", "Play ") + target.san,
      (english ? course.notes[path] : tips[path]) || "",
    );
    hint();
  } else {
    el("turn").textContent = "";
    message(game.history().slice(-4).join(" "));
  }
}
function retry() {
  if (!assisted) deck.record(index, game.history().length, "again");
  assisted = true;
  save();
}
function answer(from, to) {
  if (from !== target.from || to !== target.to) {
    const alternative = game
      .moves({ verbose: true })
      .find((m) => m.from === from && m.to === to);
    if (alternative && deck.has(game, alternative.san)) {
      draw(true);
      if (mode === "learn") hint();
      return message(
        "Ход из другой ветки",
        "Найдите продолжение текущего варианта.",
      );
    }
    retry();
    draw(true);
    el("board").animate(
      [{ outline: "3px solid #ff826c" }, { outline: "3px solid transparent" }],
      500,
    );
    message("Попробуйте ещё раз", "В этом варианте предусмотрен другой ход.");
    if (mode === "learn") hint();
    return;
  }
  if (!assisted)
    deck.record(
      index,
      game.history().length,
      mode === "learn" ? "learn" : "good",
    );
  save();
  el("advance").disabled = true;
  game.move(target.san);
  draw(false);
  el("turn").textContent = "Верно";
  message(t("Сыграно ", "Played ") + target.san);
  schedule(mode === "weak" ? next : turn, 280);
}
function start(i, ply = 0) {
  clearTimeout(timer);
  resumeAfterHistory = null;
  timer = null;
  index = (i + course.lines.length) % course.lines.length;
  moves = course.lines[index].moves;
  el("line").textContent =
    (course.lines[index].trap
      ? t("Ловушка ", "Trap ")
      : t("Вариант ", "Line ")) +
    (index + 1) +
    (plan.count === course.lines.length ? " / " + plan.count : "");
  game.reset();
  for (const move of moves.slice(0, ply)) game.move(move);
  save();
  turn();
}
function pending() {
  return deck.pending(plan.ids);
}
function step(delta) {
  start(plan.ids[(plan.ids.indexOf(index) + delta + plan.count) % plan.count]);
}
function next() {
  if (mode === "weak") {
    resumeAfterHistory = null;
    const entries = pending();
    const error =
      entries[
        (entries.findIndex(([id]) => id === key) + 1) % entries.length
      ]?.[1];
    if (error) return start(error.index, error.ply);
    clearTimeout(timer);
    timer = null;
    el("advance").hidden = false;
    el("advance").disabled = false;
    el("advance").textContent = "Играть по памяти →";
    el("advance").onclick = () => setMode("loop");
    el("hint").hidden = true;
    draw(false);
    el("turn").textContent = "Повторение";
    return message("Повторение завершено");
  }
  step(1);
}
function setMode(value) {
  const resume =
    mode !== "weak" &&
    value !== "weak" &&
    moves === course.lines[index].moves &&
    !timer &&
    game.history().length < moves.length;
  mode = value;
  el("prev").parentElement.hidden = mode === "weak";
  el("restart").hidden = mode === "weak";
  for (const button of document.querySelectorAll("[data-mode]")) {
    const active = button.dataset.mode === mode;
    button.classList.toggle("active", active);
    button.setAttribute("aria-pressed", active);
  }
  if (mode === "weak") {
    key = null;
    next();
  } else if (resume) {
    const wasAssisted = assisted;
    turn();
    assisted = wasAssisted;
  } else start(index);
}
function renderLines() {
  const query = el("search").value.trim().toLowerCase();
  const grid = el("grid");
  grid.replaceChildren();
  el("preview").textContent = "";
  plan.ids.forEach((i) => {
    const line = course.lines[i];
    const sequence = line.moves.join(" ");
    if (
      query &&
      !(/^\d+$/.test(query)
        ? String(i + 1).startsWith(query)
        : sequence.toLowerCase().includes(query))
    )
      return;
    const button = document.createElement("button");
    button.textContent = i + 1;
    if (plan.popular) button.title = (plan.scores[i][0] || 0) + " партий";
    button.classList.toggle("active", i === index);
    button.onmouseenter = button.onfocus = () =>
      (el("preview").textContent = sequence);
    button.onclick = () => {
      el("picker").close();
      start(i);
    };
    grid.append(button);
  });
  if (!grid.children.length) grid.textContent = "Нет совпадений";
}
async function open() {
  const id = el("course").value;
  const loaded = await loadCourse(id);
  if (id !== el("course").value) return;
  course = loaded;
  el("course").querySelector("span").textContent = english
    ? loaded.title
    : names[id];
  story(course);

  history.replaceState(null, "", "?course=" + encodeURIComponent(id));
  localStorage.setItem("tempo:last", id);
  deck = memory(course);
  live.setCourse(deck);
  stats = deck.stats;
  el("full").href = "train.html?course=" + encodeURIComponent(id);
  plan = makePlan(course, getProgress(id), true);
  bindProgress(deck, plan, (i, ply) => { setMode("weak"); start(i, ply); });
  el("plan").textContent = planLabel(plan);
  index = plan.ids.includes(stats.index) ? stats.index : plan.ids[0];
  setMode("learn");
}
el("course").value =
  new URLSearchParams(location.search).get("course") ||
  localStorage.getItem("tempo:last") ||
  "italian";
if (!Object.hasOwn(names, el("course").value)) el("course").value = "italian";
const reviewRequested =
  new URLSearchParams(location.search).get("mode") === "review";
await open();
const resume = resumeOnSwitch(() => ({
  course: course.id,
  index,
  mode,
  ply: game.history().length,
  assisted,
}));
if (
  resume?.course === course.id &&
  plan.ids.includes(resume.index) &&
  resume.ply < course.lines[resume.index].moves.length
) {
  setMode(resume.mode);
  start(resume.index, resume.ply);
  assisted = resume.assisted;
} else if (reviewRequested) setMode("weak");
window.addEventListener("focus", refreshReviews);
setInterval(refreshReviews, 60000);

el("hint").onclick = () => {
  retry();
  hint();
  message(t("Сыграйте ", "Play ") + target.san);
};
el("next").onclick = next;
el("prev").onclick = () => step(-1);
el("restart").onclick = () => start(index);

el("line").onclick = () => {
  el("search").value = "";
  renderLines();
  el("picker").showModal();
  el("grid").querySelector(".active")?.scrollIntoView({ block: "center" });
  el("search").focus();
};
el("close").onclick = () => el("picker").close();
el("search").oninput = renderLines;
for (const button of document.querySelectorAll("[data-mode]"))
  button.onclick = () => {
    if (mode !== button.dataset.mode) setMode(button.dataset.mode);
  };

el("plan").onclick = () =>
  configure(course, plan, (limit, popular) => {
    const progress = getProgress(course.id);
    Object.assign(progress, {
      limit,
      popular,
      depthChosen: true,
      drillRound: null,
    });
    saveProgress(course.id, progress);
    plan = makePlan(course, progress, true);
    bindProgress(deck, plan, (i, ply) => { setMode("weak"); start(i, ply); });
    el("plan").textContent = planLabel(plan);
    index = plan.ids[0];
    moves = null;
    setMode("learn");
  });
shortcuts({
  KeyF: [
    "Частоты Lichess",
    () => document.querySelector("#live-controls .live-toggle").click(),
  ],
  ArrowLeft: ["Предыдущий ход", () => el("back").click()],
  ArrowRight: ["Следующий ход", () => el("forward").click()],
  ArrowUp: [
    "Предыдущий вариант",
    () => {
      if (mode !== "weak") step(-1);
    },
  ],
  ArrowDown: ["Следующий вариант или позиция", next],
  KeyH: [
    "Показать ход",
    () => {
      if (viewing === null && !el("hint").hidden) el("hint").click();
    },
  ],
  KeyL: [
    "Выбор варианта",
    () => {
      if (mode !== "weak") el("line").click();
    },
  ],
  KeyP: ["План тренировки", () => el("plan").click()],
  KeyR: [
    "Заново",
    () => {
      if (mode !== "weak") start(index);
    },
  ],
  KeyM: [
    "Со стрелками / по памяти",
    () => setMode(mode === "learn" ? "loop" : "learn"),
  ],
  Space: [
    "Показать или сделать ход",
    () => {
      if (viewing !== null || timer) return;
      if (!el("hint").hidden && !assisted) el("hint").click();
      else if (!el("hint").disabled) answer(target.from, target.to);
    },
  ],
});

el("study").onclick = () => study((preview || game).fen(), course.color);

el("games").onclick = (e) => {
  e.preventDefault();
  leaks(course, deck, (path) => {
    setMode("loop");
    start(path.index, path.ply);
  });
};
