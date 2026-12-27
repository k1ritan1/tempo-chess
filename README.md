# Темп

Тренажёр дебютов на базе OpenReps. Основная страница открывает последний курс. В библиотеке доступны 14 дебютных курсов и 619 вариантов. На исходном компьютере доступны ещё две личные подборки.

## Запуск

В корне проекта выполните в отдельных терминалах

```sh
python3 -m http.server 8770 --bind 127.0.0.1
python3 backup.py
```

Откройте [тренировку](http://127.0.0.1:8770/) или [библиотеку](http://127.0.0.1:8770/library.html). Статические страницы работают без сборки. Второй процесс включает локальную копию в SQLite в `~/Library/Application Support/TempoChess/progress.sqlite`. Копирование включено только для указанного адреса с портом 8770. При смене адреса у браузера будет другое хранилище.

В [публичной версии](https://k1ritan1.github.io/tempo-chess/) гость тренируется локально. Для переноса прогресса откройте «Войти» в плане, верхней панели или меню «Ещё». На обоих устройствах используйте один email. Доступны пароль и письмо со ссылкой. Доставка зависит от настроек почтового сервиса Supabase. При первом входе можно скопировать гостевые курсы и прогресс. Выход возвращает гостевой профиль, локальный кеш пользователя остаётся на устройстве.

Приложение синхронизирует дебюты, собственные курсы, настройки, тактику и время занятий аккаунта. При конфликте нажмите «Выбрать версию → Синхронизировать». Выбор заменяет одну из двух версий записи. Перед сменой устройства дождитесь статуса «Сохранено». Для ручной синхронизации откройте меню аккаунта.

 «Ещё → Поделиться сайтом» отправляет чистую ссылку без личного курса. Для локальной синхронизации нужен собственный supabase.local.json с полями url и publishable и настроенными правами доступа к tempo_progress. Кнопка «Частоты» без ключа показывает распределение продолжений по всем вхождениям позиции в курсе, включая варианты вне плана. Это учебная выборка. Для статистики реальных партий по рейтингу нужен личный токен в настройках Lichess Explorer. Рейтинг вариантов в плане использует отдельную локальную выборку партий. Частота конкретного хода в позиции и рейтинг целого варианта могут отличаться.

## Тренировка

«Моя статистика» объединяет точность, время, повторения и изученные варианты всех курсов. «Мой прогресс» открывает отчёт и очередь по текущему плану. В дереве доступны ходы, граф, доли и сворачиваемый список. Доли отражают состав ветки курса. В плане статистика TWIC разделена на полные совпадения и совпадения только части линии. Для длинных вариантов данные ограничены 24 полуходами. Отсутствие строки в выборке не означает нулевую популярность.

Старые ссылки quick.html открывают train.html с теми же параметрами.


- Кнопка плана задаёт количество и порядок вариантов. Пробел показывает или выполняет ход. Стрелки влево и вправо перемещаются по сыгранным ходам. F переключает частоты.
- В «Ещё → Мой прогресс» выберите позицию для повторения. Расписание FSRS общее для одинаковых позиций с одним и тем же ответом внутри курса. Точность и серия относятся ко всему курсу.
- В «Ещё → Дерево дебюта» выберите продолжение или сыграйте новый ход. Числа возле ходов показывают количество вариантов курса. При первом сохранении встроенного дебюта создаётся личная копия ходов без статистики и комментариев. Последующие ветки добавляются в конец личного курса.
- В дереве «Только мой план» ограничивает продолжения и тренировку выбранными вариантами. Переключение сохраняет позицию. Кнопка PGN всегда экспортирует весь сохранённый курс. Импорт в библиотеке рассчитан на стандартную начальную позицию. Сначала исправьте ошибки нотации. Дерево недоступно для двух подборок с произвольной начальной позицией.

В «Разборе» для позиций до семи фигур без прав на рокировку доступна кнопка Syzygy. По нажатию приложение отправляет FEN в Lichess и показывает исход для стороны на ходу и первый ход из ответа. Токен не нужен.

Понциани, шотландская партия, лондонская система, ферзевый гамбит и французская защита за чёрных — курсы по 30 вариантов с продолжениями Stockfish 17.1 lite на глубине 13. При выборе использован [рейтинг RamaChess](https://ramachess.com/articles/chess-opening-tier-list/).

## Проверка

Понадобятся Python 3 и Node.js с npm. Выполните из корня проекта

```sh
npm ci
npx playwright install chromium
npm test
```

Тест запускает временный HTTP-сервер на свободном локальном порту и отдельный профиль Chromium. Он проверяет курсы, FSRS, план, перенаправление старых ссылок, перенос между тестовыми браузерами с имитацией сервера, редактор, PGN, интерфейс на двух языках и Stockfish. Проверки внешних аккаунтов в набор не входят.

Подробности в [целях](GOALS.md), [плане](PLANS.md) и [журнале](PROGRESS.md).

## OpenReps reference

## Courses ("Masters")

| Course | Side | Lines | Training depths |
| --- | --- | --- | --- |
| The Italian Game | White | 122 | Essentials 30 · Advanced 60 · Full Mastery 122 |
| The Caro-Kann | Black | 30 | Essentials 19 · Full Mastery 30 |
| Alapin Sicilian | White | 57 | Essentials 20 · Full Mastery 57 |
| Counter the Scandinavian | White | 38 | Essentials 12 · Full Mastery 38 |
| Counter the French | White | 30 | Essentials 12 · Full Mastery 30 |
| O'Kelly Sicilian | Black | 30 | Essentials 16 · Full Mastery 30 |
| Sicilian Kan | Black | 52 | Essentials 25 · Full Mastery 52 |
| Counter the Caro-Kann (generated) | White | 27 + 8 traps | Essentials 12 · Full Mastery 27 |
| Counter the Sicilian: Open (generated) | White | 28 + 10 traps | Essentials 12 · Full Mastery 28 |
| Ponziani | White | 30 | 3 · 15 · 30 |
| Scotch | White | 30 | 3 · 15 · 30 |
| London | White | 30 | 3 · 15 · 30 |
| Queen’s Gambit | White | 30 | 3 · 15 · 30 |
| French Defence | Black | 30 | 3 · 15 · 30 |

The Italian (9), Alapin (10), Scandinavian (8) and French (10) courses also have **trap lines**: a natural opponent mistake and the winning punishment, each checked with Stockfish. Traps are part of every training depth.

## Training modes

- **Learn**: the coach explains each move, an arrow shows it, and you play it on the board. Finishing a line "discovers" it.
- **Practice**: spaced repetition. FSRS calculates the next review for each position and move. A mistake brings it back after two other lines, and keeps doing so until you play it clean. With nothing due, Practice reviews your weakest lines without repeating recent ones.
- **Drill**: Quizlet-Learn-style rounds of 8 lines dealt from a shuffled cycle (every learned line once before any repeats). A miss sends the line back two lines later within the round, and it must then be played clean twice. Rounds are saved.
- **Time**: a 3-minute sprint. Each correct move scores a point, and each wrong move costs 5 seconds.
- **Puzzles**: you start in the middle of a line and find the repertoire move. You get an Elo-style rating.
- **Arena**: you play any line in your depth with no help. A perfect opening wins rating.

The settings match the original layout: coach notes (Auto / Every move / On tap), arrows (Off / With notes / Always), a Stockfish evaluation bar that runs locally, 5 board colours, 2 piece sets, coach text size, training depth, "skip the shared start", confetti and haptics (vibration on Android, the system haptic tick on iOS 18+). The app makes no sounds. They also include share position, start over and reset course progress. The **Select Line** dialog lists every line with its name, its status and the full PGN, and it can copy all lines as PGN.

## Сборка меню

Исходник находится в tools/navigation.js. После изменения иконок Lucide или компонентов Web Awesome выполните `npm run build:nav`. Сайт использует локальную сборку vendor/navigation.js.

## Credits and licences

- Board: [chessground](https://github.com/lichess-org/chessground) (GPL-3.0)
- Move rules: [chess.js](https://github.com/jhlywa/chess.js) (BSD-2)
- Engine: [Stockfish 17.1 lite via stockfish.js](https://github.com/nmrugg/stockfish.js) (GPL-3.0)
- Pieces: cburnett (GPL-2+) and Staunty by sadsnake1 (CC BY-NC-SA 4.0), both taken from Lichess.

The coach notes were written for this project.

Because it bundles GPL components, this project is distributed under the GPL-3.0.

## Blindfold chess (voice)

`blindfold.html` lets you play bots by voice with the board hidden. There are 8 levels, from Beginner (~600) to full-strength Stockfish 17.1. The bot says its moves aloud with the browser's text-to-speech. You answer by push-to-talk: hold the mic button (or the space bar), or tap to start and stop. Chrome, Edge and Safari have built-in speech recognition. You can also type. Ask "where are my pieces", "what's on e4", "where can my knight go", "who is winning", "repeat", "take back" or "peek" at any time. All of that runs in the browser; the spoken-move parser is `js/speech-parse.js`.

## Tactics trainer

`tactics.html` holds 9,053 puzzles from the Lichess puzzle database, which is public domain. The puzzles cover 33 patterns, about 280 each. They were picked for reliability (≥800 plays, popularity ≥85%, low rating deviation) and spread over ratings from 600 to 2500. Rebuild the set with `zstd -dc lichess_db_puzzle.csv.zst | python3 -I tools/select-puzzles.py > tactics/puzzles.json`.

The design follows the learning research:

- **Learn a pattern** uses blocked practice for new skills. Each lesson gives the idea and a "what to look for" checklist, then 10 themed puzzles that ramp up to your rating. Score 6/10 and the pattern joins mixed training.
- **Daily mixed training** uses interleaving with spaced retrieval. Due reviews and new puzzles come from every pattern, with the theme hidden and weak patterns weighted higher. A missed puzzle comes back 3 puzzles later, then after 1, 3, 7, 16, 35… days. An adaptive Elo keeps the puzzles near your level.
- **Woodpecker cycles** are one fixed set of 120 puzzles, solved repeatedly with each cycle's time and accuracy tracked.
- **Spot the pattern** gives you 8 seconds to name the motif, to train recognition speed.

