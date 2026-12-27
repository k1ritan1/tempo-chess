import { lang, t } from "./language.js";
// The token never enters the training store, Supabase or SQLite.
const secretKey = "lichess-explorer-token";
let token =
  sessionStorage.getItem(secretKey) || localStorage.getItem(secretKey) || "";
let rating = localStorage.getItem("explorer-rating") || "1600";
let enabled = !!token && localStorage.getItem("explorer-enabled") === "yes";
const cache = new Map();
const panels = new Set();
let running = false,
  nextAllowed = 0,
  timeout;

function refresh() {
  clearTimeout(timeout);
  for (const panel of panels) panel.paint();
  if (enabled && !running) timeout = setTimeout(requestLatest, 170);
}
function current() {
  return [...panels]
    .reverse()
    .find((panel) => panel.root.isConnected && panel.fen);
}
function cacheKey(fen) {
  return rating + " " + fen.split(" ").slice(0, 4).join(" ");
}
function percent(move, total) {
  const value = (100 * (move.white + move.black + move.draws)) / total;
  return (
    (value < 0.1
      ? "<0,1"
      : value.toLocaleString(lang, { maximumFractionDigits: 1 })) + "%"
  );
}
async function requestLatest() {
  const panel = current();
  if (!enabled || !panel || running) return;
  const fen = [panel.last?.before, panel.fen].find(
    (f) => f && !cache.has(cacheKey(f)),
  );
  if (!fen) return;
  const wait = nextAllowed - Date.now();
  if (wait > 0) {
    timeout = setTimeout(requestLatest, wait);
    return;
  }
  running = true;
  const key = cacheKey(fen);
  const auth = token;
  const params = new URLSearchParams({
    fen,
    ratings: rating,
    speeds: "blitz,rapid,classical",
    moves: 50,
    topGames: 0,
    recentGames: 0,
  });
  try {
    const res = await fetch("https://explorer.lichess.ovh/lichess?" + params, {
      headers: { Authorization: "Bearer " + auth },
      signal: AbortSignal.timeout(8500),
    });
    if (auth !== token || !enabled) return;
    if (res.status === 429) {
      nextAllowed =
        Date.now() +
        Math.max(60, Number(res.headers.get("retry-after")) || 0) * 1000;
      return;
    }
    if (res.status === 401 || res.status === 403) {
      token = "";
      localStorage.removeItem(secretKey);
      sessionStorage.removeItem(secretKey);
      enabled = false;
      for (const item of panels) item.toggle.textContent = "Проверить токен";
      return;
    }
    if (!res.ok) throw Error();
    const data = await res.json();
    const total = data.white + data.black + data.draws;
    if (!Array.isArray(data.moves) || !Number.isFinite(total)) throw Error();
    if (cache.size >= 300) cache.delete(cache.keys().next().value);
    cache.set(key, { total, moves: data.moves });
  } catch {
    cache.set(key, { error: true });
    setTimeout(() => {
      if (cache.get(key)?.error) {
        cache.delete(key);
        refresh();
      }
    }, 15000);
  } finally {
    running = false;
    refresh();
  }
}

function settings() {
  const dialog = document.createElement("dialog");
  dialog.className = "plan-dialog explorer-settings";
  dialog.innerHTML = `<form>
    <h2>Lichess Explorer</h2>
    <p>Частота ходов в блице, рапиде и классике</p>
    <label>Рейтинг <select>${[400, 1000, 1200, 1400, 1600, 1800, 2000, 2200, 2500].map((n) => "<option>" + n + "</option>").join("")}</select></label>
    <input type="password" autocomplete="off" aria-label="Токен Lichess" placeholder="${token ? "Заменить токен" : "Вставьте токен Lichess"}">
    <label><input type="checkbox"> Запомнить токен на этом устройстве</label>
    <div class="presets"><button type="button" id="forget">${token ? "Удалить токен" : "Отмена"}</button><button id="depth-go">Включить</button></div>
  </form>`;
  document.body.append(dialog);
  const form = dialog.querySelector("form");
  const [secret, remember] = form.querySelectorAll("input");
  secret.required = !token;
  remember.checked = !!localStorage.getItem(secretKey);
  form.querySelector("select").value = rating;
  dialog.onclose = () => dialog.remove();
  function save(value) {
    token = value;
    localStorage.removeItem(secretKey);
    sessionStorage.removeItem(secretKey);
    if (token)
      (remember.checked ? localStorage : sessionStorage).setItem(
        secretKey,
        token,
      );
    rating = form.querySelector("select").value;
    localStorage.setItem("explorer-rating", rating);
    cache.clear();
    dialog.close();
    setEnabled(!!token);
  }
  form.onsubmit = (e) => {
    e.preventDefault();
    save(secret.value.trim() || token);
  };
  form.querySelector("#forget").onclick = () =>
    token ? save("") : dialog.close();
  dialog.showModal();
}
function setEnabled(value) {
  enabled = value;
  localStorage.setItem("explorer-enabled", enabled ? "yes" : "no");
  refresh();
}
function showBadge(board, move, value) {
  if (!move || !value) {
    board.removeAttribute("data-frequency");
    return;
  }
  const black = board.classList.contains("orientation-black");
  const file = move.to.charCodeAt(0) - 97;
  const rank = Number(move.to[1]) - 1;
  const x = black ? 7 - file : file;
  const y = black ? rank : 7 - rank;
  board.style.setProperty("--rate-x", (x === 7 ? x : x + 1) * 12.5 + "%");
  board.style.setProperty("--rate-y", (y === 0 ? y + 1 : y) * 12.5 + "%");
  board.dataset.frequency = value;
}

export function explorer(root, results) {
  const board =
    root.closest("dialog")?.querySelector("#sandbox") ||
    document.querySelector("#board");
  root.innerHTML =
    '<button type="button" class="live-toggle">Частоты</button><button type="button" class="live-settings" title="Рейтинг и токен Lichess"></button>';
  const [toggle, config] = root.children;
  toggle.onclick = () => (token ? setEnabled(!enabled) : settings());
  config.onclick = settings;
  const panel = {
    root,
    toggle,
    fen: "",

    paint() {
      toggle.setAttribute("aria-pressed", enabled);
      if (token) toggle.textContent = "Частоты";
      toggle.title = enabled
        ? "Выключить частоты Lichess (F)"
        : "Включить частоты Lichess (F)";
      config.textContent = rating + " ▾";
      results.hidden = !enabled;
      results.replaceChildren();
      if (!enabled) return showBadge(board);
      let value;
      const data = cache.get(cacheKey(this.fen));
      if (this.last) {
        const prior = cache.get(cacheKey(this.last.before));
        const played = prior?.moves?.find((m) => m.san === this.last.san);
        if (played && prior.total) {
          value = percent(played, prior.total);
        }
      }
      showBadge(board, this.last, value);
      if (!data || data.error || !data.total || !data.moves.length) {
        results.append(
          data?.error
            ? "Ошибка сети · повтор через 15 с"
            : data
              ? "Нет партий"
              : nextAllowed > Date.now()
                ? "Пауза Lichess · повтор автоматически"
                : "Загрузка…",
        );
        return;
      }
      const side = document.createElement("span");
      side.textContent = this.fen.split(" ")[1] === "w" ? "Белые" : "Чёрные";
      results.append(side);
      for (const move of data.moves) {
        const count = move.white + move.draws + move.black;

        const item = document.createElement("span");
        item.textContent = move.san + " ";
        const value = document.createElement("b");
        value.textContent = percent(move, data.total);
        item.title =
          count.toLocaleString(lang) +
          " из " +
          data.total.toLocaleString(lang) +
          " партий";
        item.append(value);
        results.append(item);
      }
    },
  };
  panels.add(panel);
  panel.paint();
  return {
    show(fen, last) {
      if (panel.fen !== fen || panel.last?.before !== last?.before) {
        panel.fen = fen;
        panel.last = last;
        results.scrollLeft = 0;
        refresh();
      }
    },
    destroy() {
      panels.delete(panel);
      refresh();
    },
  };
}
