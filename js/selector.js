import {showPage} from './tool-page.js';
import {english} from './language.js';
import { MASTERS } from "./courses.js";
import { getCustomCourses } from "./store.js";
import { names as titles } from "./ru.js";
export function selector(button, current, choose) {
  const el = (id) => document.getElementById(id);
  const names = { ...titles };
  for (const item of getCustomCourses()) names[item.id] = item.title;
  const courses = [...MASTERS, ...getCustomCourses()].filter((c) =>
    Object.hasOwn(names, c.id),
  );
  let side = "";
  function showChoices() {
    const query = el("filter").value.toLowerCase().trim();
    const list = el("choices");
    list.replaceChildren();
    for (const option of courses) {
      if (side && side !== option.color) continue;
      const title = english?option.title:names[option.id];
      if (![title, option.title].join(" ").toLowerCase().includes(query))
        continue;
      const button = document.createElement("button");
      button.textContent = title;
      const color = document.createElement("small");
      color.textContent = option.color === "white" ? "Белые" : "Чёрные";
      button.append(color);
      button.setAttribute("aria-pressed", option.id === current());
      button.onclick = () => {
        el("openings").close();
        if (option.id !== current()) choose(option.id);
      };
      list.append(button);
    }
    if (!list.children.length) list.textContent = "Ничего не найдено";
    for (const button of el("side").children)
      button.setAttribute("aria-pressed", button.value === side);
  }
  button.onclick = () => {
    side = "";
    el("filter").value = "";
    showChoices();
    showPage(el('openings'),'course-title');
    el("filter").focus();
  };
  el("filter").oninput = showChoices;
  el("dismiss").onclick = () => el("openings").close();
  for (const button of el("side").children)
    button.onclick = () => {
      side = button.value;
      showChoices();
    };
}
