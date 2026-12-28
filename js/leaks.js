import { t } from "./language.js";
import {parseGames,gameList} from './game-review.js';

async function fetchGames(site, user, color) {
  const name = encodeURIComponent(user);
  const get = async (url) => {
    const response = await fetch(url, { signal: AbortSignal.timeout(15000) });
    if (!response.ok) throw Error();
    return response;
  };
  if (site === "lichess") {
    const response = await get(
      "https://lichess.org/api/games/user/" +
        name +
        "?max=50&color=" +
        color +
        "&clocks=false&evals=false&opening=false",
    );
    return response.text();
  }
  const response = await get(
    "https://api.chess.com/pub/player/" + name + "/games/archives",
  );
  const url = (await response.json()).archives.at(-1);
  if (!url) return "";
  const archive = await (await get(url)).json();
  return archive.games
    .filter(
      (g) =>
        g.rules === "chess" &&
        g[color].username.toLowerCase() === user.toLowerCase(),
    )
    .slice(-50).reverse()
    .map((g) => g.pgn)
    .join("\n\n");
}

export function leaks(course, deck, practice) {
  const stop=new AbortController();
  const dialog = document.createElement("dialog");
  dialog.className = "plan-dialog leaks";
  dialog.innerHTML = `<div class="presets"><h2>Мои партии</h2><button id="exit">Закрыть</button></div>
  <p>${t("Первое отклонение от курса за " + (course.color === "white" ? "белых" : "чёрных") + ". До 50 партий.", "First deviation as " + course.color + ". Up to 50 games.")}</p>
  <select><option value="file">Файл PGN</option><option value="lichess">Lichess</option><option value="chess">Chess.com · последний месяц</option></select>
  <input type="file" accept=".pgn,.txt">
  <input type="text" aria-label="${t('Имя игрока','Player name')}">
  <button id="run">Найти отклонения</button><p id="report"></p><div id="results"></div>`;
  document.body.append(dialog);
  dialog.showModal();
  const find = (s) => dialog.querySelector(s);
  const site = find("select"),
    file = find("[type=file]"),
    name = find("[type=text]");
  find("#exit").onclick = () => dialog.close();
  dialog.onclose = () => {stop.abort();dialog.remove()};
  site.onchange = () => {
    file.hidden = site.value !== "file";
    name.placeholder=file.hidden?t('Имя игрока','Player name'):t('Ваш ник в PGN (необязательно)','Your PGN name (optional)');
  };
  site.onchange();
  find("#run").textContent=t('Анализировать партии','Analyze games');
  find("#run").onclick = async () => {
    const report = find("#report");
    const results = find("#results");
    results.replaceChildren();
    const user = name.value.trim();
    if (file.hidden ? !user : !file.files.length) {
      report.textContent = "Выберите файл или укажите имя игрока.";
      return;
    }
    find("#run").disabled = true;
    report.textContent = "Проверяем партии…";
    try {
      const text = file.hidden
        ? await fetchGames(site.value, user, course.color)
        : await file.files[0].text();
      const hits = new Map();
      const {games,skipped}=parseGames(text,course.color,user);
      const checked=games.length;
      for (const game of games) {
        for (const m of game.moves) {
          if(Number(m.before.split(' ')[5])<2)continue;
          const position = m.before.split(" ").slice(0, 4).join(" ");
          const choices = deck.alternatives.get(position);
          if (!choices || choices.has(m.san)) continue;
          const expected = [...choices][0];
          const key = position + " " + expected;
          const path = deck.paths.get(key)[0];
          const id = key + " " + m.san;
          const hit = hits.get(id) || {
            path,
            played: m.san,
            expected,
            count: 0, losses:0,
          };
          hit.count++;
          if(game.outcome==='loss')hit.losses++;
          hits.set(id, hit);
          break;
        }
      }
      const total=key=>games.filter(g=>g.outcome===key).length;
      report.textContent=checked?
        t('Партий','Games')+' · '+checked+' · '+t('Победы / ничьи / поражения','Wins / draws / losses')+' '+[total('win'),total('draw'),total('loss')].join(' / ')+
        (total('unknown')?' · '+t('Без результата','Unfinished')+' '+total('unknown'):'')+
        ' · '+t('Разных отклонений','Distinct deviations')+' '+hits.size:t('Нет подходящих партий.','No matching games.');
      if(skipped)report.textContent+=' · '+t('Пропущено','Skipped')+' '+skipped;
      if(hits.size){
        const note=document.createElement('p');
        note.textContent=t('Слева ваш ход, справа ход курса. Отклонение может быть хорошим ходом.','Your move is on the left, the course move on the right. A deviation can still be good.');
        results.append(note);
      }
      for (const hit of [...hits.values()].sort((a, b) => b.count - a.count)) {
        const button = document.createElement("button");
        button.textContent =
          "№" +
          (hit.path.index + 1) +
          " · " +
          hit.played +
          " → " +
          hit.expected +
          "  ×" +
          hit.count + t(" · поражений "," · losses ")+hit.losses +
          t(" · Повторить", " · Review");
        button.onclick = () => {
          dialog.close();
          practice(hit.path);
        };
        results.append(button);
      }
      if(checked)gameList(results,games,course.color,stop.signal);
    } catch {
      report.textContent =
        "Загрузка не удалась. Проверьте имя или выберите файл PGN.";
    } finally {
      find("#run").disabled = false;
    }
  };
}
