export const english = localStorage.getItem("tempo-language") === "en";
export const lang = english ? "en" : "ru";
export const t = (ru, en) => (english ? en : ru);
document.documentElement.lang = lang;

const pairs = `Графит|Graphite
Начать →|Start →
Циклы «Дятел»|Woodpecker cycles
Загрузка урока…|Loading lesson…
Загрузка курсов…|Loading courses…
Сначала изучите вариант|Learn a line first
Поиск дебютов|Search openings...
Выбор линии|Select Line
Помощь|Help
Вибрация включена|Haptics on
Вибрация отключена|Haptics off
Стандартная|Default
Зелёная|Green
Синяя|Blue
Тёмно-синяя|Dark Blue
Мелкий|Small
Крупный|Large
Обычный|Normal
Показать только новые ходы и ошибки.|Explains a move the first time and after a mistake. Moves you know, it just asks.
Пояснение к каждому ходу.|Explains every move, every time — great for a first pass through a course.
Играть без стрелок.|No arrows.
Показывать стрелку вместе с пояснением.|Shows the move as an arrow whenever the coach explains it.
В уроке всегда виден следующий ход.|Always shows the move to play while learning.
Оценка Stockfish после каждого хода.|Shows who's better after each move. Stockfish runs right in your browser.
Лёгкая вибрация при ходе, ошибке и завершении варианта.|A light buzz for moves, mistakes and finished lines. No sounds, ever.
Можно сделать ход заранее. Неверный предход считается ошибкой.|Queue your next move while the opponent is moving. A wrong premove counts as a mistake.
После завершения варианта.|Plays when you finish a line.
Сбросить прогресс курса|Reset course progress
Отметить курс изученным|✓ Mark course as learned
Время занятий|Your study time
Занятия|Study time
Учитывается только активное время. После пяти минут без действий таймер остановится.|Counts only while this site is open, visible and in use. It pauses when you switch away or after 5 idle minutes.
Сегодня|Today
За неделю|This week
За месяц|This month
Идёт отсчёт|Tracking
Пауза|Paused
Бесплатные курсы с пояснениями и тренировкой по памяти.|Free courses with a coach note on every move. Learn, practice, drill and play — no account needed.
Тренажёр тактики|Tactics trainer
Изучайте тактические мотивы и закрепляйте их в смешанных упражнениях.|Learn patterns, then mixed spaced practice, Woodpecker cycles and pattern spotting.
Играйте с движком без доски. Голосовые команды на английском.|Play bots from beginner to full strength by voice — no board, just your memory.
Начать →|Train →
Играть →|Play →
Примеры разборов|Sample lessons
Партии из исходного курса|From example rapid games
Продолжить|Continue
Первый вариант|Try the first line
БЕЛЫЕ|WHITE
ЧЁРНЫЕ|BLACK
Курс|Masters course
Ваш курс|Your course
Название курса|Course name (e.g. My London System)
Играю белыми|I play White
Играю чёрными|I play Black
Для импорта вставьте PGN ниже.|No imported courses yet — paste some PGN below.
Ход из другой ветки|Another line
Найдите продолжение текущего варианта.|Find the continuation for this line.
Играть по памяти →|Play from memory →
Со стрелками / по памяти|Guided / from memory
Предыдущий вариант|Previous line
Следующий вариант или позиция|Next line or position
Проверяем партии…|Checking games…
Нет подходящих партий.|No matching games.
Выберите файл или укажите имя игрока.|Choose a file or enter a username.
Загрузка не удалась. Проверьте имя или выберите файл PGN.|Could not load games. Check the username or choose a PGN file.
Chess.com · последний месяц|Chess.com · latest month
После входа курсы и прогресс этого браузера будут синхронизироваться с вашим аккаунтом.|Sign in to sync this browser’s courses and progress with your account.
Подтвердите email по ссылке из письма и войдите здесь.|Confirm your email, then sign in here.
Подключение…|Connecting…
Проверить токен|Check token
Ошибка сети · повтор через 15 с|Network error · retrying in 15s
Пауза Lichess · повтор автоматически|Lichess rate limit · retrying automatically
Токен Lichess|Lichess token
Рейтинг и токен Lichess|Lichess rating and token
Ничего не найдено|No results
Темп|Tempo
Библиотека|Library
План игры|Game plan
Тактика|Tactics
Вслепую|Blindfold
Курсы|All courses
Войти|Sign in
Сохранено|Saved
Повторить|Retry
Обновление…|Syncing…
Тренировка|Training
Закрыть|Close
Быстрая тренировка|Quick training
Мои партии|My games
Мой прогресс|My progress
Горячие клавиши|Keyboard shortcuts
Клавиши|Keys
Импорт PGN|Import PGN
Со стрелками|Guided
Новые варианты с пояснениями|New lines with notes
По памяти|Practice
Повторить изученное|Review learned lines
Закрепить|Drill
До двух безошибочных попыток|Two clean runs
На время|Sprint
3 минуты|3 minutes
Задачи|Puzzles
Найти ход|Find the move
Экзамен|Exam
Без подсказок|No hints
изучено|learned
ещё 1|1 more
рейтинг|rating
рекорд|best
закреплено|mastered
Объём курса|Course depth
Разбор|Analysis
Ещё|More
Частоты|Frequency
Режим|Mode
Подсказка|Hint
Дебюты|Openings
Найти дебют|Search openings
Все|All
За белых|As White
За чёрных|As Black
Белые|White
Чёрные|Black
Выбор дебюта|Choose opening
Выбор варианта|Choose line
Показать ходы|Show moves
Номер или ходы|Number or moves
Нет совпадений|No matches
План тренировки|Training plan
Сколько вариантов|Lines
Количество вариантов|Line count
Порядок|Order
По курсу|Course order
По популярности|Most played
Отмена|Cancel
Применить|Apply
Просмотр|Replay
Начальная позиция|Starting position
Ход соперника|Opponent’s move
Вариант пройден|Line complete
Вариант добавлен в очередь повторения.|Added to your review queue.
Повторение завершено.|Review complete.
Следующий вариант →|Next line →
Сыграть по памяти|Play from memory
↺ Заново|↺ Restart
↺ Ещё раз|↺ Again
Заново|Restart
Сыграйте вариант по памяти. Если ошибётесь, он вернётся раньше.|Play from memory. Missed lines return sooner.
Можно повторить изученное по памяти или изменить план.|Review learned lines or change your plan.
Расширить курс|Expand course
Все варианты изучены.|All lines learned.
Готовы?|Ready?
Начать экзамен|Start exam
Начать · 3:00|Start · 3:00
Следующая задача →|Next puzzle →
Предыдущий ход|Previous move
Следующий ход|Next move
Показать или сделать ход|Show or play the move
Частоты Lichess|Lichess frequencies
Выбрать режим|Select mode
Закрыть список|Close list
Показать ход|Show move
Показать или сделать ход|Show or play move
Рейтинг|Rating
Включить|Enable
Удалить токен|Remove token
Запомнить токен на этом устройстве|Remember token on this device
Частота ходов в блице, рапиде и классике|Move frequency in blitz, rapid and classical
Вставьте токен Lichess|Paste Lichess token
Заменить токен|Replace token
Загрузка…|Loading…
Нет партий|No games
Проверить токен|Check token
К уроку ×|Back to lesson ×
↶ Назад|↶ Undo
Доиграть со Stockfish|Play Stockfish
Свободный разбор|Free analysis
Уровень|Level
Легко|Easy
Средне|Medium
Сложно|Hard
Stockfish думает…|Stockfish is thinking…
Мат|Checkmate
Ничья|Draw
Ход белых|White to move
Ход чёрных|Black to move
Следующий ход →|Next move →
К вопросу|Skip to question
К тренировке|Back to training
Найти отклонения|Find deviations
Имя игрока|Username
Файл PGN|PGN file
Прогресс в облаке|Cloud progress
Создать аккаунт|Create account
Пароль|Password
Синхронизация|Cloud sync
Синхронизировать|Sync now
Выйти|Sign out
Полный курс|Full course
Всё повторено|Up to date
Повторение|Review
Повторение завершено|Review complete
К текущему ходу →|Return to current move →
Верно|Correct
Готово|Done
Попробуйте ещё раз|Try again
В этом варианте предусмотрен другой ход.|Find the move for this line.
Настройки|Settings
Тренер|Coach
Все курсы|Every course
Пояснения|Coach notes
Каждый ход|Every move
По запросу|On tap
Авто|Auto
Стрелки|Arrows
Выкл.|Off
С пояснением|With notes
Всегда|Always
Оценка позиции|Evaluation bar
Оформление|Looks
Доска|Board
Фигуры|Pieces
Размер текста|Coach text size
Этот курс|This course
Пропускать общее начало|Skip the shared start
Управление|Feel
Вибрация|Haptics
Предходы|Premoves
Конфетти|Confetti
Позиция|Position
Поделиться позицией|Share this position
Повторить с начала|↺ Start over
Добавить курс|Import a course
Вставить PGN|Paste PGN
Создать курс|Create course
Мои курсы|Your courses
В этом браузере|Saved in this browser
Шахматные дебюты|Chess openings,
ход за ходом|learned move by move
Мастерские курсы|Masters
Репертуары|Full repertoires
Начать игру|Start game
Игра вслепую|Blindfold chess
Случайно|Random
Смешанная тренировка|Daily mixed training
Тактические мотивы|Learn the patterns`;
const labels = new Map(
  pairs.split("\n").map((line) => {
    const [ru, en] = line.split("|");
    return english ? [ru, en] : [en, ru];
  }),
);
function translate(value) {
  const key = value.trim();
  const text = labels.get(key);
  return text ? value.replace(key, text) : value;
}
function localize(node) {
  if (node.nodeType === 3) {
    const result = translate(node.data);
    if (result !== node.data) node.data = result;
    return;
  }
  if (
    node.nodeType !== 1 ||
    node.matches("script,style,svg,.cg-wrap,textarea,[translate=no]")
  )
    return;
  for (const attr of ["placeholder", "aria-label", "title"]) {
    const value = node.getAttribute(attr);
    if (value && translate(value) !== value)
      node.setAttribute(attr, translate(value));
  }
  for (const child of node.childNodes) localize(child);
}
// OpenReps builds its menus and dialogs from HTML fragments.
localize(document.body);
new MutationObserver((records) => {
  for (const record of records) {
    if (record.type === "characterData") localize(record.target);
    else for (const node of record.addedNodes) localize(node);
  }
}).observe(document.body, {
  subtree: true,
  childList: true,
  characterData: true,
});
const toggle = document.createElement("button");
toggle.className = "language";
toggle.textContent = t("EN", "RU");
toggle.title = t("Switch to English", "Переключить на русский");
export function resumeOnSwitch(snapshot) {
  const key = "language-position:" + location.pathname;
  const saved = JSON.parse(sessionStorage.getItem(key) || "null");
  sessionStorage.removeItem(key);
  toggle.addEventListener(
    "click",
    () => {
      const value = snapshot();
      if (value) sessionStorage.setItem(key, JSON.stringify(value));
    },
    { capture: true },
  );
  return saved;
}
toggle.onclick = () => {
  localStorage.setItem("tempo-language", t("en", "ru"));
  location.reload();
};
(
  document.querySelector(".plan-tools") || document.querySelector("header")
)?.append(toggle);
