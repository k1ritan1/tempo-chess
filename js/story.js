import {showPage} from './tool-page.js';
import { english, t } from "./language.js";
import { Chess } from "../vendor/chess.js";
import { Chessground } from "../vendor/chessground.min.js";

// Setup, question, correct plan, distractor, move, explanation.
const stories = {
  ponziani: ['e4 e5 Nf3 Nc6',t('Какая пешка поддержит d4?','Which pawn can support d4?'),'c3','g3','c3',t('Пешка с c3 сможет взять на d4.','The pawn on c3 can recapture on d4.'),'c3d4'],
  scotch: ['e4 e5 Nf3 Nc6',t('Как сразу вскрыть центр?','How can you open the centre now?'),'d4','d3','d4',t('После exd4 конь f3 вернёт пешку.','After exd4 the knight on f3 can recapture.'),'f3d4'],
  london: ['d4 d5',t('Как вывести слона до e3?','How can you develop the bishop before e3?'),'Bf4','e3','Bf4',t('Слон уже за пешечной цепью и контролирует e5.','The bishop is outside the pawn chain and controls e5.'),'f4e5'],
  'queens-gambit': ['d4 d5',t('Как атаковать пешку d5?','How do you attack the d5 pawn?'),'c4','c3','c4',t('Если чёрные берут, белые смогут занять центр.','If Black captures, White can occupy the centre.'),'c4d5'],
  'french-black': ['e4 e6 d4 d5 e5',t('Как подорвать цепь белых?','How do you undermine the white chain?'),'c5','a6','c5',t('Удар по d4 ослабляет поддержку e5.','Attacking d4 undermines support for e5.'),'c5d4'],
  italian: [
    "e4 e5 Nf3 Nc6",
    "Куда развить белопольного слона для атаки на f7?",
    "На c4",
    "На e2",
    "Bc4",
    "С c4 слон смотрит прямо на f7. Сейчас эту пешку защищает лишь король.",
    "c4f7",
  ],
  "caro-kann": [
    "e4 c6 d4",
    "Зачем чёрные сыграли c6?",
    "Поддержать удар d5",
    "Подготовить f5",
    "d5",
    "Пешка c6 поддерживает d5, а слону c8 по-прежнему открыт выход.",
    "c6d5",
  ],
  alapin: [
    "e4 c5",
    "Как подготовить d4 с возможностью взять на d4 пешкой?",
    "Сыграть c3",
    "Сыграть h3",
    "c3",
    "После размена на d4 белые смогут сохранить две пешки в центре.",
    "c3d4",
  ],
  scandinavian: [
    "e4 d5 exd5 Qxd5",
    "Как развить фигуру с нападением на ферзя?",
    "Конь на c3",
    "Конь на f3",
    "Nc3",
    "Ферзю придётся потратить время на отступление.",
    "c3d5",
  ],
  french: [
    "e4 e6 d4 d5",
    "Как защитить e4 и развить коня с b1?",
    "Конь на c3",
    "Конь на a3",
    "Nc3",
    "Конь поддерживает e4 и усиливает давление на d5.",
    "c3e4",
  ],
  okelly: [
    "e4 c5 Nf3",
    "Как взять под контроль b5 ходом крайней пешки?",
    "Сыграть a6",
    "Сыграть a5",
    "a6",
    "Ход a6 ограничивает выход белых фигур на b5 и готовит продвижение b5.",
    "a6b5",
  ],
  kan: [
    "e4 c5 Nf3 e6 d4 cxd4 Nxd4",
    "Какой ход отличает вариант Кана и контролирует b5?",
    "Сыграть a6",
    "Сыграть d6",
    "a6",
    "Чёрные сохраняют выбор полей для коня b8 и готовят игру на ферзевом фланге.",
    "a6b5",
  ],
  "caro-counter": [
    "e4 c6 d4 d5",
    "Как захватить пространство и отнять f6 у коня?",
    "Продвинуть e5",
    "Разменять на d5",
    "e5",
    "Пешка e5 ограничивает коня g8. Следите за подрывом c5.",
    "e5f6",
  ],
  "open-sicilian": [
    "e4 c5 Nf3 d6",
    "Как вскрыть центр и перейти в открытую сицилианскую?",
    "Сыграть d4",
    "Сыграть d3",
    "d4",
    "После размена на d4 белые развивают инициативу, забирая пешку конём.",
    "f3d4",
  ],
};
const translations = {
  italian: [
    "Where can the light-squared bishop attack f7?",
    "c4",
    "e2",
    "From c4 the bishop targets f7, defended only by the king.",
  ],
  "caro-kann": [
    "Why did Black play c6?",
    "Support d5",
    "Prepare f5",
    "The c6 pawn supports d5 and leaves the c8 bishop free.",
  ],
  alapin: [
    "How can White prepare a pawn recapture on d4?",
    "Play c3",
    "Play h3",
    "After the exchange White can keep two pawns in the centre.",
  ],
  scandinavian: [
    "How can White develop with tempo against the queen?",
    "Knight to c3",
    "Knight to f3",
    "The queen must spend another move retreating.",
  ],
  french: [
    "How can the b1 knight defend e4?",
    "Knight to c3",
    "Knight to a3",
    "The knight protects e4 and attacks d5.",
  ],
  okelly: [
    "Which rook pawn move controls b5?",
    "Play a6",
    "Play a5",
    "Black controls b5 and prepares a queenside expansion.",
  ],
  kan: [
    "Which move defines the Kan and controls b5?",
    "Play a6",
    "Play d6",
    "Black keeps the b8 knight flexible and prepares queenside play.",
  ],
  "caro-counter": [
    "How can White gain space and deny the knight f6?",
    "Advance to e5",
    "Exchange on d5",
    "The pawn restricts the knight. Watch for the c5 break.",
  ],
  "open-sicilian": [
    "How can White open the centre?",
    "Play d4",
    "Play d3",
    "After the exchange White recaptures with the knight and develops actively.",
  ],
};
if (english)
  for (const [id, [question, yes, no, note]] of Object.entries(translations)) {
    const line = stories[id];
    line.splice(1, 3, question, yes, no);
    line[5] = note;
  }
export function story(course) {
  const button = document.querySelector("#story");
  button.hidden = !stories[course.id];
  button.onclick = (event) => {
    event.preventDefault();
    const [setup, question, yes, no, san, explanation, arrow] =
      stories[course.id];
    const dialog = document.createElement("dialog");
    dialog.className = "plan-dialog study";
    dialog.innerHTML =
      '<div class="presets"><h2>План игры</h2><button>Закрыть</button></div><div id="sandbox"></div><p></p><div class="presets answers"></div>';
    document.body.append(dialog);
    showPage(dialog,'story');
    const game = new Chess();
    const board = Chessground(dialog.querySelector("#sandbox"), {
      orientation: course.color,
      viewOnly: true,
    });
    const text = dialog.querySelector("p");
    const actions = dialog.querySelector(".answers");
    const add = (title, click) => {
      const b = document.createElement("button");
      b.textContent = title;
      b.onclick = click;
      actions.append(b);
    };
    function play(move) {
      const m = game.move(move);
      board.set({ fen: game.fen(), lastMove: [m.from, m.to] });
      text.textContent = game.history().join(" ");
    }
    function quiz() {
      actions.replaceChildren();
      text.textContent = question;
      for (const option of Math.random() < 0.5 ? [yes, no] : [no, yes]) {
        add(option, (e) => {
          if (option === no) {
            e.currentTarget.disabled = true;
            text.textContent =
              t("Попробуйте другой план. ", "Try another plan. ") + question;
            return;
          }
          play(san);
          board.setAutoShapes([
            { orig: arrow.slice(0, 2), dest: arrow.slice(2), brush: "green" },
          ]);
          text.textContent = explanation;
          actions.replaceChildren();
          add("К тренировке", () => dialog.close());
        });
      }
    }
    const moves = setup.split(" ");
    const step = () => {
      play(moves.shift());
      if (!moves.length) quiz();
    };
    add("Следующий ход →", step);
    add("К вопросу", () => {
      while (moves.length) step();
    });
    step();
    dialog.querySelector("button").onclick = () => dialog.close();
    dialog.onclose = () => {
      board.destroy();
      dialog.remove();
    };
  };
}
