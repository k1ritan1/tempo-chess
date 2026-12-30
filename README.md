# Темп

Тренажёр дебютов на базе OpenReps. Основная страница открывает последний курс. В библиотеке доступны 14 дебютных курсов и 647 вариантов. На исходном компьютере доступны ещё две личные подборки.

## Запуск

В корне проекта выполните в отдельных терминалах

```sh
npm start
python3 backup.py
```

Откройте [тренировку](http://127.0.0.1:8770/) или [библиотеку](http://127.0.0.1:8770/library.html). Для запуска нужен Node.js 20 или новее. npm start обслуживает страницы без сборки и /api/public-games для Lichess и Chess.com. На GitHub Pages запросы обслуживает функция Supabase public-games. На других статических хостингах прямой запрос браузера может быть отклонён площадкой. Второй процесс включает локальную копию в SQLite в `~/Library/Application Support/TempoChess/progress.sqlite`. Копирование включено только для указанного адреса с портом 8770. При смене адреса у браузера будет другое хранилище.

В [публичной версии](https://k1ritan1.github.io/tempo-chess/) гость тренируется локально. Для переноса прогресса откройте «Войти» в плане, верхней панели или меню «Ещё». На обоих устройствах используйте один email. Для регистрации задайте пароль из 8 или более символов. Подтверждение адреса отключено, поэтому адрес не удостоверяет личность. Письма без своего SMTP доступны только команде Supabase. При первом входе можно скопировать гостевые курсы и прогресс. Выход возвращает гостевой профиль, локальный кеш пользователя остаётся на устройстве.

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

## Теория и личные партии

В списке вариантов отметьте «Все ловушки». Фильтр показывает весь набор независимо от ручного ограничения. Уровни включают ловушки и вложены друг в друга. В конце занятия раскройте «Последний ход и план». Для сравнения рейтингов в плане выберите Lichess (первые 300 000 завершённых стандартных рейтинговых партий ноября 2026 года) или TWIC (81 318 партий). Частичное совпадение подписано последним подтверждённым ходом.

В «Ещё → Мои партии» загрузите PGN или укажите имя на Lichess или Chess.com. Выберите партию для локальной проверки ходов Stockfish 17.1 lite на глубине от 8 до 20 (по умолчанию 10). Фильтр использует цвет текущего курса. Отчёт об отклонениях и результаты доступны для выборки до 50 партий.

[Отчёт по 14 курсам](COURSES.md) содержит длины, ответы и число проверок. Исторические линии остаются в js/courses. В js/theory лежат дополнения по тому же индексу. При загрузке сверяется весь старый префикс. Карточки FSRS сохраняют ключ из позиции и хода. Полный старый план раскрывается до нового размера. Сохранённые отметки изучения относятся к пройденной части и не доказывают знания нового окончания.

### Обновление курсов

Для проверки готовых файлов достаточно `node tools/validate.mjs` и `npm test`. Для офлайн-пересборки нужны Python 3.11 с chess==1.11.2, Stockfish 19 в ENGINE и отдельная папка с распакованными 1600.pgn … 1609.pgn из [TWIC](https://theweekinchess.com/twic). Запускайте `python3 tools/rebuild.py ПАПКА` в рабочей копии. Файлы PGN и кеши остаются вне сайта. Для изменённых исходников и параметров используйте новую папку. Генерация затратна, работает с одним потоком на процесс. Версия движка и архитектура влияют на выбор равных ходов.

Параметры в tools/theory.json отделяют целевую длину в ходах от глубины поиска и порогов частоты. Поддерживаются оба цвета. Для новой позиции задайте начальные ходы в массиве lines и сторону color. Для одиночной FEN функция extend принимает fen, без книги стандартной позиции. Для нового встроенного дебюта добавьте запись в реестр, исходный модуль, правило принадлежности в validate.mjs и двуязычный план в theory.js. Новые линии добавляются в конец. Для обновления выборки Lichess передайте распакованный [архив](https://database.lichess.org/) за 2026-11 на стандартный ввод `python3 tools/count-prefixes.py 300000`. Сохраните вывод в js/lichess-frequency.js после успешного подсчёта.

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

- **Learn a pattern** uses blocked practice for new skills. Each lesson gives the idea and a "what to look for" checklist, then a round of 10, 20, 30, 50 or 100 puzzles, capped by the available pool. Score 6/10 and the pattern joins mixed training.
- **Daily mixed training** uses interleaving with spaced retrieval. Due reviews and new puzzles come from every pattern, with the theme hidden and weak patterns weighted higher. A missed puzzle comes back 3 puzzles later, then after 1, 3, 7, 16, 35… days. An adaptive Elo keeps the puzzles near your level.
- **Woodpecker cycles** are one fixed set of 120 puzzles, solved repeatedly with each cycle's time and accuracy tracked.
- **Spot the pattern** gives you 8 seconds to name the motif, to train recognition speed.



## Мои партии на главной

В «Профили и обновление» введите ник для нужной площадки. Нажмите «Обновить» или загрузите PGN для этого игрока. Обрабатывается до 50 партий на цвет, у Chess.com используется последний активный месяц. Сводка обновляется вручную. На устройстве сохраняются даты, ники, результаты и ходы, без комментариев PGN. Старые выборки содержат только начало партий до следующего обновления.

Откройте дебют, выберите цвет и партию. Процент побед равен числу побед, делённому на число завершённых партий за выбранный цвет, включая ничьи. Прочерк означает отсутствие выборки. Дебют определяется по порядку ходов. Для неизвестных начал показаны первые ходы и код ECO при наличии.

«Проверить ходы» запускает Stockfish на устройстве. Движок проверяет ваши ходы до конца партии на выбранной глубине, начиная с самых частых позиций выбранной стадии. Неточности, ошибки и зевки начинаются с потери 5, 10 и 15 процентных пунктов вероятности победы соответственно. Нажмите «Тренировать ошибки» для серии или «Тренировать позицию» для одного примера. Тренировка проверяет ход, предложенный движком, и не меняет интервалы повторения основного курса.

Для проверки сводки выполните `node tests/game-report.cjs`. Сетевой тест публичных профилей запускается отдельно командой `TEMPO_REPORT=1 node tests/live-games.cjs`. Сайт публикуется из main. Если меняется код обработчика Supabase, функцию public-games нужно обновить отдельно. Она проверяет ключ приложения и Origin внутри обработчика и не обращается к базе данных.


## Разбор по стадиям и эндшпили

Откройте дебют, выберите партию и нажмите «Разобрать всю партию». Stockfish рассчитает ходы обеих сторон. Нажатие на график перемещает доску. Оценки показаны со стороны белых, высота столбцов сглажена для больших преимуществ. Остановленный расчёт можно продолжить с последней сохранённой группы из 15 полуходов. Для старых записей без полной нотации обновите профиль.

В «Ошибках по стадиям» выберите дебют, миттельшпиль или эндшпиль. Отображается доля ошибок среди проверенных ходов игрока. Фильтр применяется и к проверке, и к тренировке. Дебют заканчивается после десятого хода либо размена ферзей. Граница эндшпиля приблизительная, по сумме материала обеих сторон без пешек и королей — до 26 очков или до 32 без ферзей. Позиция относится к стадии до совершения хода.

«Эндшпили» на главной открывают тренажёр с 280 задачами Lichess по типам фигур, повторением ошибок и отдельной практикой на выигрыш или ничью в Syzygy. В подборке Syzygy 14 позиций и 14 зеркальных вариантов. Встроенные решения работают локально, доигрывание с Syzygy требует сети. Проверка полного сценария — `node tests/full-game.cjs`.


### Как читать точность

Выберите дебют, откройте партию и нажмите «Разобрать всю партию». В фильтре «Партия на доске» отображаются ваши ходы из этой партии. Можно выбрать стадию и категорию потерь, затем потренировать отобранные позиции. «Все партии в выборке» объединяет ходы нескольких партий.

В основе расчёта [модель Lichess](https://lichess.org/page/accuracy). Для каждого хода сравниваются оценки лучшего и сыгранного продолжений. Процент точности объединяет гармоническое среднее и среднее, взвешенное по изменчивости шансов. В расчёт входят только проверенные ходы выбранной глубины. При частичном анализе окно оценки сокращается. Версия движка, глубина, отдельный поиск для сыгранного хода и способ группировки могут дать отличия от Lichess. Старые записи без оценок требуют пересчёта.

В «Тактике» размер серии запоминается в профиле. Повтор пропущенной задачи внутри серии не меняет результат первой попытки. Полоска на карточке темы показывает долю позиций, решённых при последней попытке. Проверка навигации без ходов на доске — `node tests/tactics-navigation.cjs`.
