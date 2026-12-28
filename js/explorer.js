import {showPage} from './tool-page.js';
import { lang, t } from "./language.js";
// The token never enters the training store, Supabase or SQLite.
const secretKey = "lichess-explorer-token";
let token =
  sessionStorage.getItem(secretKey) || localStorage.getItem(secretKey) || "";
let rating = localStorage.getItem("explorer-rating") || "1600";
let enabled = localStorage.getItem("explorer-enabled") === "yes";
const cache = new Map();
const panels = new Set();
let courseKeys=[];
function showCourseMoves(fen,results){
  const prefix=fen.split(' ').slice(0,4).join(' ')+' ';
  const counts=new Map();
  for(const line of courseKeys){
    for(const key of line){
      if(!key.startsWith(prefix))continue;
      const move=key.slice(prefix.length);
      counts.set(move,(counts.get(move)||0)+1);
    }
  }
  const total=[...counts.values()].reduce((a,b)=>a+b,0);
  const label=document.createElement('span');
  label.textContent=total?t('В курсе','In course')+' · '+total:t('В курсе нет продолжений','No course moves');
  results.append(label);
  for(const [san,count] of [...counts].sort((a,b)=>b[1]-a[1])){
    const item=document.createElement('span');
    const rate=document.createElement('b');
    rate.textContent=Math.round(100*count/total)+'%';
    item.append(san+' ',rate);
    results.append(item);
  }
}
// Keep each SAN and percentage together. The remaining moves expand in place.
function groupMoves(results){
  if(results.id!=='rates')return;
  const count=matchMedia('(max-width: 480px)').matches?2:3;
  const extra=[...results.children].slice(count+1);
  if(!extra.length)return;
  const button=document.createElement('button');
  button.type='button';
  button.className='more-rates';
  // Space should activate this control without playing the lesson move.
  button.onkeydown=e=>{if(e.code==='Space')e.stopPropagation()};
  function expand(open){
    for(const move of extra)move.hidden=!open;
    button.setAttribute('aria-expanded',String(open));
    button.textContent=open?t('Свернуть','Less'):'+'+extra.length;
    button.setAttribute('aria-label',open?t('Свернуть частоты','Collapse frequencies'):t('Ещё ходов: ','More moves: ')+extra.length);
  }
  button.onclick=()=>expand(button.getAttribute('aria-expanded')!=='true');
  results.append(button);
  expand(false);
}
let running = false,
  nextAllowed = 0,
  timeout;

function refresh() {
  clearTimeout(timeout);
  for (const panel of panels) panel.paint();
  if (token && enabled && !running) timeout = setTimeout(requestLatest, 170);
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
  if (!token || !enabled || !panel || running) return;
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
  showPage(dialog,'explorer');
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
  toggle.onclick = () => setEnabled(!enabled);
  config.onclick = settings;
  const panel = {
    root,
    toggle,
    fen: "",

    paint() {
      toggle.setAttribute("aria-pressed", enabled);
      toggle.textContent = t("Частоты","Frequencies");
      toggle.title = enabled
        ? "Выключить частоты Lichess (F)"
        : "Включить частоты Lichess (F)";
      config.textContent = token?rating+" ▾":t("Курс","Course")+" ▾";
      if(!token)toggle.title=t("Доля ходов в вариантах курса (F)","Move distribution in this course (F)");
      config.title=t('Настроить Lichess Explorer','Configure Lichess Explorer');
      results.hidden = !enabled;
      results.replaceChildren();
      if (!enabled) return showBadge(board);
      if(!token){
        showBadge(board);
        showCourseMoves(this.fen,results);
        return groupMoves(results);
      }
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
      groupMoves(results);
    },
  };
  panels.add(panel);
  panel.paint();
  return {
    setCourse(deck) {
      courseKeys=deck.keys;
      refresh();
    },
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
