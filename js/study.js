import {showPage} from './tool-page.js';
import {t} from './language.js';
import {bindTablebase} from './tablebase.js';
import { Chess } from "../vendor/chess.js";
import { Chessground } from "../vendor/chessground.min.js";
import { botMove } from "./bot.js";

import { explorer } from "./explorer.js";
export function study(fen, color, container, onExit) {
  const game = new Chess(fen);
  const dialog = document.createElement("dialog");
  dialog.className = "plan-dialog study";
  dialog.innerHTML = `<div class="presets"><button id="undo">↶ Назад</button><button id="exit">К уроку ×</button></div>
    <div id="sandbox"></div>
    <p id="status"></p><button hidden id="syzygy"></button> <output id="outcome"></output>
    <div class="presets"><button id="engine">Доиграть со Stockfish</button><select aria-label="Уровень"><option value="1">Легко</option><option value="3" selected>Средне</option><option value="5">Сложно</option></select></div>
    <div class="live-controls"></div><div class="frequencies" hidden></div>`;
  if(container){
    container.append(dialog);
    dialog.querySelector('#undo').textContent=t('↶ Назад','↶ Undo');
    dialog.querySelector('#exit').textContent=t('Закрыть ×','Close ×');
    dialog.querySelector('select').ariaLabel=t('Уровень','Level');
    const levels=[t('Легко','Easy'),t('Средне','Medium'),t('Сложно','Hard')];
    dialog.querySelectorAll('option').forEach((option,i)=>option.textContent=levels[i]);
    dialog.show();
  }else{
    document.body.append(dialog);
    showPage(dialog,'study');
  }
  const find = (selector) => dialog.querySelector(selector);
  const tablebase=bindTablebase(find("#syzygy"),find("#outcome"));
  const live = explorer(find(".live-controls"), find(".frequencies"));
  let engine = false;
  let busy = false;
  const board = Chessground(find("#sandbox"), {
    orientation: color,
    movable: {
      free: false,
      events: {
        after: (from, to) => {
          game.move({ from, to, promotion: "q" });
          update();
        },
      },
    },
    premovable: { enabled: false },
  });
  function update() {
    const side = game.turn() === "w" ? "white" : "black";
    const done = game.isGameOver();
    const thinking = engine && side !== color && !done;
    const dests = new Map();
    if (!thinking && !done)
      for (const move of game.moves({ verbose: true })) {
        if (!dests.has(move.from)) dests.set(move.from, []);
        dests.get(move.from).push(move.to);
      }
    const last = game.history({ verbose: true }).at(-1);
    board.set({
      fen: game.fen(),
      turnColor: side,
      check: game.inCheck(),
      lastMove: last ? [last.from, last.to] : undefined,
      movable: { color: side, dests },
    });
    find("#status").textContent = done
      ? game.isCheckmate()
        ? t('Мат','Checkmate')
        : t('Ничья','Draw')
      : thinking
        ? t('Stockfish думает…','Stockfish is thinking…')
        : (last ? last.san + " · " : "") +
          (side === "white" ? t('Ход белых','White to move') : t('Ход чёрных','Black to move'));
    tablebase(done ? null : game.fen());
    live.show(game.fen(), last);
    find("#undo").disabled = thinking || !last;
    find("#engine").disabled = thinking || done;
    find("#engine").textContent = engine
      ? t('Свободный разбор','Free analysis')
      : t('Доиграть со Stockfish','Play against Stockfish');
    if (thinking) reply();
  }
  async function reply() {
    if (busy) return;
    busy = true;
    try {
      const move = await Promise.race([
        botMove(game.fen(), +find("select").value),
        new Promise((_, reject) => setTimeout(reject, 10000)),
      ]);
      if (!dialog.open) return;
      game.move(move.san);
      update();
    } catch {
      engine = false;
      update();
      find("#status").textContent =
        t('Движок недоступен. Можно двигать обе стороны.','Engine unavailable. You can move both sides.');
    } finally {
      busy = false;
    }
  }
  find("#undo").onclick = () => {
    game.undo();
    if (engine && game.turn() !== color[0] && !game.undo()) engine = false;
    update();
  };
  find("#engine").onclick = () => {
    engine = !engine;
    update();
  };
  find("#exit").onclick = () => dialog.close();
  dialog.onclose = () => {
    tablebase(null);
    live.destroy();
    board.destroy();
    const attached=dialog.isConnected;
    dialog.remove();
    if(attached)onExit?.();
  };
  update();
}
