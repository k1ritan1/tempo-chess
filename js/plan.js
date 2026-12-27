import { t, lang } from "./language.js";
import { frequency, games } from "./frequency.js";

export function makePlan(course, progress, quick = false) {
  const all = course.lines.map((_, i) => i);
  const scores = course.lines.map(({ moves }) => {
    const counts = [];
    for (let n = 8; n <= Math.min(24, moves.length); n++) {
      counts.push(
        frequency[moves.slice(0, n).join(" ").replace(/[+#]/g, "")] || 0,
      );
    }
    return counts;
  });
  const available = scores.some((row) => row[0]);
  const popular = available && !!progress.popular;
  const count = Math.min(
    all.length,
    progress.limit ||
      (quick ? all.length : course.tiers[progress.depth]?.count || all.length),
  );
  const ranked = all.slice().sort((a, b) => {
    for (let i = 0; i < 17; i++) {
      const diff = (scores[b][i] || 0) - (scores[a][i] || 0);
      if (diff) return diff;
    }
    return a - b;
  });
  const order = popular
    ? ranked
    : progress.limit
      ? course.order.slice(0, count).sort((a, b) => a - b)
      : quick
        ? all
        : course.order;
  return {
    ids: order.slice(0, count),
    count,
    popular,
    available,
    scores,
    ranked,
  };
}

export function planLabel(plan) {
  return (
    (plan.popular ? t("Топ", "Top") : t("Вариантов", "Lines")) +
    " · " +
    plan.count
  );
}

export function configure(course, plan, apply, first = false) {
  const dialog = document.createElement("dialog");
  dialog.className = "plan-dialog plan-editor";
  const total = course.lines.length;
  dialog.innerHTML = `<form>
    <h2>План тренировки</h2>
    <label>Сколько вариантов <input type="number" required min="1" max="${total}" value="${plan.count}"> ${t("из", "of")} ${total}</label>
    <input aria-label="Количество вариантов" type="range" min="1" max="${total}" value="${plan.count}">
    <div class="presets"></div>
    <label>Порядок <select><option>По курсу</option><option ${plan.available ? "" : "disabled"}>По популярности</option></select></label>
    <p></p><div class="rankings"></div>
    <div class="presets"><button type="button" id="cancel-plan">Отмена</button><button id="depth-go">Применить</button></div>
  </form>`;
  document.body.append(dialog);
  const form = dialog.querySelector("form");
  const [number, slider] = form.querySelectorAll("input");
  const sort = form.querySelector("select");
  sort.selectedIndex = Number(plan.popular);
  const presets = form.querySelector(".presets");
  for (const n of new Set(
    [5, 10, 20, ...course.tiers.map((t) => t.count), total]
      .filter((n) => n <= total)
      .sort((a, b) => a - b),
  )) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = n === total ? "Все" : n;
    button.onclick = () => {
      number.value = slider.value = n;
      render();
    };
    presets.append(button);
  }
  const list = form.querySelector(".rankings");
  function render() {
    list.replaceChildren();
    form.querySelector("p").textContent = sort.selectedIndex
      ? t(
          "Считаем партии с теми же первыми четырьмя ходами белых и чёрных. При равенстве сравниваем продолжения.",
          "Games with the same first four moves by each side. Ties are broken by the following moves.",
        ) +
        " TWIC 1600–1609 · " +
        games.toLocaleString(lang) +
        t(" партий", " games")
      : plan.available
        ? ""
        : t("Нет статистики для этого курса.", "No data for this course.");
    if (!sort.selectedIndex) return;
    const max = plan.scores[plan.ranked[0]][0];
    for (const [rank, id] of plan.ranked.slice(0, +slider.value).entries()) {
      const row = document.createElement("details");
      const summary = document.createElement("summary");
      const counts = plan.scores[id];
      const count = counts[0] || 0;
      const title = document.createElement("span");
      title.textContent = rank + 1 + t(". Вариант №", ". Line #") + (id + 1);
      const score = document.createElement("b");
      score.textContent = count
        ? count.toLocaleString(lang) +
          " · " +
          ((100 * count) / games).toLocaleString(lang, {
            maximumFractionDigits: 3,
          }) +
          "%"
        : t("Нет совпадений", "No matches");
      summary.style.setProperty("--share", (100 * count) / max + "%");
      summary.append(title, score);
      title.textContent += "  ▾";
      const path = document.createElement("p");
      path.textContent = course.lines[id].moves
        .slice(0, 8)
        .map((m, i) => (i % 2 ? m : i / 2 + 1 + ". " + m))
        .join(" ");
      row.append(summary, path);
      if (rank > 0) {
        const previous = plan.scores[plan.ranked[rank - 1]];
        let diff = 0;
        while (diff < 17 && (counts[diff] || 0) === (previous[diff] || 0))
          diff++;
        const why = document.createElement("p");
        const previousId = plan.ranked[rank - 1];
        const moveAt = (i) =>
          Math.floor((7 + diff) / 2) +
          1 +
          (diff % 2 ? "." : "...") +
          (course.lines[i].moves[7 + diff] || "—");
        why.textContent =
          diff === 17
            ? t(
                "Частоты совпали. Порядок по номеру варианта.",
                "Tied counts. Ordered by line number.",
              )
            : t("Сравнение · ", "Comparison · ") +
              moveAt(id) +
              " (" +
              (counts[diff] || 0) +
              ") " +
              t("против", "vs") +
              " " +
              moveAt(previousId) +
              " (" +
              (previous[diff] || 0) +
              ") " +
              t("у №", "in #") +
              (previousId + 1) +
              ".";
        row.append(why);
      }
      const route = document.createElement("p");
      const firstZero = counts.findIndex((n) => !n);
      route.textContent = course.lines[id].moves
        .slice(8, firstZero < 0 ? 24 : 8 + firstZero)
        .map((move, i) => move + " (" + (counts[i + 1] || 0) + ")")
        .join("  ");
      if (route.textContent) {
        route.textContent =
          t("Партий после хода · ", "Games after each move · ") +
          route.textContent;
        row.append(route);
      }
      list.append(row);
    }
  }
  slider.oninput = () => {
    number.value = slider.value;
    render();
  };
  number.oninput = () => {
    slider.value = number.value;
    render();
  };
  sort.onchange = render;
  render();
  dialog.querySelector("#cancel-plan").hidden = first;
  dialog.querySelector("#cancel-plan").onclick = () => dialog.close();
  dialog.oncancel = (e) => {
    if (first) e.preventDefault();
  };
  dialog.onclose = () => dialog.remove();
  form.onsubmit = (e) => {
    e.preventDefault();
    dialog.close();
    apply(Number(number.value), !!sort.selectedIndex);
  };
  dialog.showModal();
}

export function shortcuts(actions) {
  const help = document.createElement("dialog");
  help.className = "plan-dialog";
  help.innerHTML = "<h2>Горячие клавиши</h2>";
  for (const [key, [label]] of Object.entries(actions)) {
    const row = document.createElement("label");
    row.textContent = label;
    const keycap = document.createElement("kbd");
    keycap.textContent = key
      .replace("Key", "")
      .replace("ArrowUp", "↑")
      .replace("ArrowDown", "↓")
      .replace("ArrowLeft", "←")
      .replace("ArrowRight", "→")
      .replace("Space", "Пробел");
    row.append(keycap);
    help.append(row);
  }
  const close = document.createElement("button");
  close.textContent = "Закрыть · Esc";
  close.onclick = () => help.close();
  help.append(close);
  document.body.append(help);
  document.querySelector("#keys").onclick = () => help.showModal();
  document.addEventListener("keydown", (e) => {
    if (
      e.ctrlKey ||
      e.metaKey ||
      e.altKey ||
      e.repeat ||
      document.querySelector("dialog[open],#modal-root > *") ||
      e.target.closest("input,textarea,select,[contenteditable]")
    )
      return;
    if (e.code !== "Escape" && document.querySelector("#popover-root > *"))
      return;
    const action = actions[e.code];
    if (!action) return;
    e.preventDefault();
    action[1]();
  });
}
