// js/advice/advice-data.js
import { getLang } from '../../i18n/i18n.js';

export const ADVICE_RU = [
  // ═══ Задания ═══
  { category: 'Задания', title: 'Создать новое задание', text: 'Откройте «📁 Задания» → «+» (или кнопка «+» рядом с полем «Задание» в блоке «Детали»). Новое задание создаётся пустым и сразу становится активным.' },
  { category: 'Задания', title: 'Переключение заданий', text: 'Активное задание выбирается в выпадающем списке «Задание» (блок «Детали») или вкладками вверху холста. У каждого задания свои детали, листы и параметры.' },
  { category: 'Задания', title: 'Переименовать задание', text: 'В «📁 Задания» или рядом с полем «Задание» нажмите «✏» — введите новое имя. Имя задания попадает в отчёты и на этикетки.' },
  { category: 'Задания', title: 'Удалить задание', text: 'В «📁 Задания» выберите задание и нажмите «🗑». Удаляется только выбранное задание со всеми его деталями и листами — остальные не затрагиваются.' },
  { category: 'Задания', title: 'Перенос деталей в другое задание', text: 'В «📁 Задания» можно перенести выбранные детали из текущего задания в другое. Удобно, когда нужно разделить большой заказ на несколько раскладок.' },
  { category: 'Задания', title: 'Перенести непоместившиеся', text: 'Кнопка «⤵ Перенести непоместившиеся в новое задание» в блоке «Детали» создаёт новое задание с деталями, которые не влезли в лимит листов.' },
  { category: 'Задания', title: 'Параметры задания', text: 'У каждого задания свои параметры заготовки (размер листа, толщина, зазор и т.д.) и свой набор листов. Переключение задания меняет и параметры.' },
  { category: 'Задания', title: 'Копирование деталей', text: 'В таблице деталей выделите строки и нажмите «Дублировать» — появятся копии с тем же количеством. Удобно для повторяющихся позиций.' },
  { category: 'Задания', title: 'Пакетное изменение количества', text: 'Выделите несколько строк в таблице деталей, введите число в поле «Кол-во выдел.» и нажмите «Применить». Кнопки «+1 / −1 / ×2 / ÷2» меняют количество выделенных.' },
  { category: 'Задания', title: 'Задания и проект', text: 'При сохранении проекта (.dxfnest.json) сохраняются все задания. При открытии проекта на другом компьютере задания восстановятся.' },

  // ═══ Остатки ═══
  { category: 'Остатки', title: 'QR-код остатка', text: 'Сохраните остаток с QR-кодом — отсканируйте его, и программа подставит размеры остатка в заготовку.' },
  { category: 'Остатки', title: 'Остатки в архиве', text: 'Использованные остатки можно вернуть из Архива. В «📥 Из папки» → вкладка «Архив» → «↩ Вернуть».' },
  { category: 'Остатки', title: 'Печать остатков', text: 'В «📄 Отчёты → 📦 Печать остатков» можно распечатать список активных остатков и архива.' },
  { category: 'Остатки', title: 'Остаток из папки', text: 'Кнопка «📥 Из папки» подтягивает сохранённые остатки. Не забудьте выбрать нужную толщину и материал — программа отфильтрует неподходящие.' },
  { category: 'Остатки', title: 'Ручной остаток', text: 'Нажмите «📦 Остаток» и кликните в свободную область листа — программа найдёт связную область и запомнит её как остаток.' },
  { category: 'Остатки', title: 'Остаток из DXF', text: 'Кнопка «📥 Остаток из DXF» загружает контур остатка из DXF-файла. Удобно, если остаток сложной формы уже нарисован.' },
  { category: 'Остатки', title: 'Очистить ручные остатки', text: 'Кнопка «🗑 Очистить остатки» удаляет все ручные остатки на листах. Сохранённые в папке остатки остаются.' },
  { category: 'Остатки', title: 'Сохранить остаток на диск', text: 'Кнопка «💾» рядом с «📦 Остаток» сохраняет последний несохранённый ручной остаток в DXF + JSON с QR-кодом.' },

  // ═══ Раскладка ═══
  { category: 'Раскладка', title: 'Подбор заготовки', text: 'Нажмите «🎯 Подбор заготовки» — программа сравнит варианты и покажет КПД. Можно выбрать «Только остатки».' },
  { category: 'Раскладка', title: 'Критерий подбора', text: 'В подборе заготовки можно выбрать критерий: минимум площади закупки, минимум листов или максимум КПД.' },
  { category: 'Раскладка', title: 'Фиксация деталей', text: 'Зафиксируйте деталь (📌) — программа не даст её сдвинуть. Удобно для «якорных» деталей.' },
  { category: 'Раскладка', title: 'Массив деталей', text: 'Кнопка «🔲 Массив» — быстро расставить сетку одинаковых деталей с заданным шагом.' },
  { category: 'Раскладка', title: 'Область выделения', text: 'Кнопка «📐 Область»: обведите детали — выделит их; обведите пустое место — запомнит как запретную зону для фиксации или остатка.' },
  { category: 'Раскладка', title: 'Дубликат детали', text: 'Выделите деталь и нажмите Ctrl+D (или «⧉ Дублировать») — копия появится рядом. Удобно для парных деталей.' },
  { category: 'Раскладка', title: 'Сетка по Alt', text: 'При перетаскивании с зажатым Alt деталь движется шагами по N мм (шаг сетки). Это помогает выровнять детали в ряд.' },
  { category: 'Раскладка', title: 'Поворот и зеркало', text: 'Выделите деталь и нажмите R (поворот на 90°) или Z (зеркало). Быстрее, чем тащить за угол.' },
  { category: 'Раскладка', title: 'Стратегия «Авто»', text: 'Стратегия «Авто — лучший результат» перебирает 3 варианта и выбирает лучший по КПД. Если нужно быстро — выберите «По площади».' },
  { category: 'Раскладка', title: 'На остатке', text: 'Кнопка «▶ На остатке» доразложит оставшиеся детали вокруг зафиксированных, не сдвигая их.' },
  { category: 'Раскладка', title: 'Лимит листов', text: 'В параметрах заготовки можно задать «Макс. листов» — раскладка остановится, когда лимит будет достигнут.' },
  { category: 'Раскладка', title: 'Деловой отход', text: 'Включите «Отрез делового отхода» — программа отрежет пустую часть листа прямыми резами и сохранит как остаток.' },

  // ═══ Слои и рез ═══
  { category: 'Слои и рез', title: 'Порядок реза', text: 'В «🎨 Слои» можно задать порядок реза деталей и слоёв — G-code будет генерироваться в нужной последовательности.' },
  { category: 'Слои и рез', title: 'Резать лист', text: 'Кнопка «✂ Резать лист»: клик → клик — прямая линия реза. Shift — орто (ровно горизонтально/вертикально), Ctrl — без привязки.' },
  { category: 'Слои и рез', title: 'Удалить рез', text: 'Кнопка «↶» удаляет последний рез, «🗑» — все резы листа. Перед новой раскладкой резы удаляются автоматически.' },
  { category: 'Слои и рез', title: 'Единый рез', text: 'В «📦 В цех» можно включить «Единый рез» — общие линии между деталями режутся один раз. Требует зазора 0 мм.' },

  // ═══ Измерения ═══
  { category: 'Измерения', title: 'Линейка', text: 'Кнопка «📏 Линейка» — измеряет расстояние между двумя точками на листе. Кнопка «🗑» очищает измерения.' },
  { category: 'Измерения', title: 'Привязка', text: 'Радиус привязки настраивается в параметрах (по умолчанию 10 мм). Shift — отключить привязку при перетаскивании.' },

  // ═══ Проект ═══
  { category: 'Проект', title: 'Импорт из списка', text: 'В «🛠 Инструменты → 📋 Импорт из списка» можно вставить номера деталей из мессенджера — программа сама найдёт их в папке.' },
  { category: 'Проект', title: 'Горячая клавиша F7', text: 'Нажмите F7 — раскладка запустится без мыши. Ctrl+S — сохранить проект.' },
  { category: 'Проект', title: 'Сохранение проекта', text: 'Кнопка «💾 Сохранить проект» пишет всё в один файл .dxfnest.json: детали, листы, параметры, остатки. Его можно открыть на другом компьютере.' },
  { category: 'Проект', title: 'Автосохранение', text: 'Проект сохраняется автоматически. Если браузер закрылся — при следующем запуске появится предложение восстановить последнюю раскладку.' },
  { category: 'Проект', title: '📲 Установить как приложение', text: 'Нажмите «📲 Установить» в шапке или значок установки в адресной строке Chrome — приложение появится на рабочем столе и будет открываться в отдельном окне, без адресной строки браузера.' },
  { category: 'Проект', title: 'Папки хранения', text: 'В «⚙ Настройки → Пути хранения» можно указать папки для деталей, листов, остатков, проектов и «В цех». Пути сохраняются между запусками.' },

  // ═══ Экспорт ═══
  { category: 'Экспорт', title: 'Комплект в цех', text: 'Кнопка «📦 В цех» собирает комплект: G-code, отчёты, плеер, этикетки — всё для отправки на производство.' },
  { category: 'Экспорт', title: 'Экспорт DXF по листам', text: 'Кнопка «Экспорт DXF (по листам)» сохраняет каждый лист отдельным DXF-файлом — удобно для передачи на другой станок.' },
  { category: 'Экспорт', title: 'Пакетное сохранение', text: 'В «📦 В цех» можно выбрать папку назначения (Chrome/Edge) — все файлы сохранятся туда без ручного выбора каждого.' },
  { category: 'Экспорт', title: 'Комплекты настроек', text: 'В «📦 В цех» можно сохранять наборы галочек как комплекты («На станок», «Полный пакет») и быстро переключаться между ними.' },

  // ═══ G-code ═══
  { category: 'G-code', title: 'Плеер симуляции', text: 'После раскладки нажмите «⚙ G-code» → «Сохранить HTML-плеер» — увидите анимацию резки со звуком.' },
  { category: 'G-code', title: 'Постпроцессор', text: 'В «⚙ G-code» можно выбрать постпроцессор под ваш станок. По умолчанию — AMN Tech THC.' },
  { category: 'G-code', title: 'Врезки и мостики', text: 'Параметры врезки и мостиков настраиваются в «⚙ G-code». Если детали мелкие — увеличьте радиус врезки или уменьшите скорость.' },

  // ═══ Печать ═══
  { category: 'Печать', title: 'PDF-карта раскроя', text: 'В «📦 В цех» отметьте «PDF Карта раскроя» — получите готовый PDF с QR-кодом и спецификацией. Удобно печатать в цехе.' },
  { category: 'Печать', title: 'Этикетки деталей', text: 'Кнопка «🏷 Этикетки» → «Этикетки деталей» — на листе A4 разместятся 4 карточки с QR-кодом, габаритами и названием.' },
  { category: 'Печать', title: 'Отчёт в JPG', text: 'В «📄 Отчёты → Отчёт JPG» можно сохранить отчёт картинкой — удобно отправить в мессенджер.' },
  { category: 'Печать', title: 'Спецификация CSV', text: 'В «📄 Отчёты → Экспорт в CSV» — таблица с координатами деталей для Excel. Разделитель уже настроен (sep=;).' },
  { category: 'Печать', title: 'Штамп ЕСКД', text: 'В настройках штампа (⚙ → Данные для штампа ЕСКД) можно указать разработчика, проверяющего, материал и организацию — они появятся на чертежах деталей.' },

  // ═══ Интерфейс ═══
  { category: 'Интерфейс', title: 'Свернуть заготовку', text: 'Нажмите «▾» в заголовке «Заготовка» — блок свернётся, и останется мини-информация о текущем листе. Удобно на маленьких экранах.' },
  { category: 'Интерфейс', title: 'Поиск по деталям', text: 'В таблице деталей есть строка поиска: можно искать по имени, размеру (например, 100x50), количеству или длине реза.' },
  { category: 'Интерфейс', title: 'Профили заготовок', text: 'В блоке «Заготовка» можно сохранять профили (лист 1500×1250, 3000×1500 и т.д.) и быстро переключаться между ними.' },
  { category: 'Интерфейс', title: 'Тёмная тема', text: 'В «⚙ Настройки» можно переключить тему интерфейса на тёмную — меньше устают глаза при долгой работе.' },
  { category: 'Интерфейс', title: 'Смена', text: 'Вверху справа можно указать смену — она попадёт в отчёты и на этикетки.' },
  { category: 'Интерфейс', title: 'Показать всё', text: 'Нажмите Пробел — камера вернётся к обзору всего листа. Удобно, если приблизились и потерялись.' },
  { category: 'Интерфейс', title: 'Снять выделение', text: 'Нажмите Esc — снимется выделение со всех деталей. Delete — удалит выделенные детали с листа.' },
  { category: 'Интерфейс', title: 'Добавить к выделению', text: 'Shift + рамка выделения добавляет детали к уже выделенным. Удобно, когда нужно выделить несколько разрозненных деталей.' },
  { category: 'Интерфейс', title: 'Фильтр «Только неразложенные»', text: 'В таблице деталей есть фильтр «Только неразложенные» — показывает детали, которые ещё не размещены на листах.' },
];

export const ADVICE_EN = [
  // ═══ Jobs ═══
  { category: 'Jobs', title: 'Create new job', text: 'Open "📁 Jobs" → "+" (or the "+" button next to "Job" in the "Parts" block). A new job is created empty and becomes active immediately.' },
  { category: 'Jobs', title: 'Switch jobs', text: 'The active job is selected in the "Job" dropdown (Parts block) or by tabs above the canvas. Each job has its own parts, sheets and parameters.' },
  { category: 'Jobs', title: 'Rename job', text: 'In "📁 Jobs" or next to the "Job" field press "✏" — enter a new name. Job name goes to reports and labels.' },
  { category: 'Jobs', title: 'Delete job', text: 'In "📁 Jobs" select a job and press "🗑". Only the selected job with its parts and sheets is deleted — others remain.' },
  { category: 'Jobs', title: 'Move parts to another job', text: 'In "📁 Jobs" you can move selected parts from the current job to another. Useful to split a large order into several layouts.' },
  { category: 'Jobs', title: 'Move unplaced', text: 'Button "⤵ Move unplaced to new job" in the "Parts" block creates a new job with parts that did not fit the sheet limit.' },
  { category: 'Jobs', title: 'Job parameters', text: 'Each job has its own stock parameters (sheet size, thickness, gap, etc.) and its own sheets. Switching jobs changes parameters too.' },
  { category: 'Jobs', title: 'Duplicate parts', text: 'In the parts table select rows and press "Duplicate" — copies with the same quantity appear. Useful for repeated items.' },
  { category: 'Jobs', title: 'Batch quantity change', text: 'Select several rows in the parts table, enter a number in "Qty for selected" and press "Apply". Buttons "+1 / −1 / ×2 / ÷2" change selected quantities.' },
  { category: 'Jobs', title: 'Jobs and project', text: 'When saving a project (.dxfnest.json), all jobs are saved. Opening the project on another computer restores jobs.' },

  // ═══ Remnants ═══
  { category: 'Remnants', title: 'Remnant QR code', text: 'Save a remnant with a QR code — scan it and the program will set remnant dimensions in stock.' },
  { category: 'Remnants', title: 'Remnants in archive', text: 'Used remnants can be returned from the Archive. In "📥 From folder" → "Archive" tab → "↩ Restore".' },
  { category: 'Remnants', title: 'Print remnants', text: 'In "📄 Reports → 📦 Print remnants" you can print a list of active remnants and archive.' },
  { category: 'Remnants', title: 'Remnant from folder', text: 'Button "📥 From folder" loads saved remnants. Do not forget to choose thickness and material — the program filters unsuitable ones.' },
  { category: 'Remnants', title: 'Manual remnant', text: 'Press "📦 Remnant" and click an empty sheet area — the program finds the connected area and remembers it as a remnant.' },
  { category: 'Remnants', title: 'Remnant from DXF', text: 'Button "📥 Remnant from DXF" loads a remnant contour from a DXF file. Useful if a complex remnant is already drawn.' },
  { category: 'Remnants', title: 'Clear manual remnants', text: 'Button "🗑 Clear remnants" removes all manual remnants on sheets. Remnants saved in folder remain.' },
  { category: 'Remnants', title: 'Save remnant to disk', text: 'Button "💾" next to "📦 Remnant" saves the last unsaved manual remnant to DXF + JSON with QR code.' },

  // ═══ Nesting ═══
  { category: 'Nesting', title: 'Stock fit', text: 'Press "🎯 Stock fit" — the program compares variants and shows efficiency. You can choose "Remnants only".' },
  { category: 'Nesting', title: 'Best criterion', text: 'In stock fit you can choose a criterion: min purchase area, min sheets or max efficiency.' },
  { category: 'Nesting', title: 'Fix parts', text: 'Fix a part (📌) — the program will not move it. Useful for "anchor" parts.' },
  { category: 'Nesting', title: 'Part array', text: 'Button "🔲 Array" — quickly place a grid of identical parts with a given step.' },
  { category: 'Nesting', title: 'Area selection', text: 'Button "📐 Area": outline parts — selects them; outline an empty spot — remembers it as a no-go zone for fixing or remnant.' },
  { category: 'Nesting', title: 'Duplicate part', text: 'Select a part and press Ctrl+D (or "⧉ Duplicate") — a copy appears nearby. Useful for paired parts.' },
  { category: 'Nesting', title: 'Grid by Alt', text: 'When dragging with Alt held, the part moves in N mm steps (grid step). This helps align parts in a row.' },
  { category: 'Nesting', title: 'Rotate and mirror', text: 'Select a part and press R (rotate 90°) or Z (mirror). Faster than dragging by a corner.' },
  { category: 'Nesting', title: 'Auto strategy', text: '"Auto — best result" tries 3 variants and picks the best by efficiency. If you need speed — choose "By area".' },
  { category: 'Nesting', title: 'On remnant', text: 'Button "▶ On remnant" nests remaining parts around fixed ones without moving them.' },
  { category: 'Nesting', title: 'Sheet limit', text: 'In stock parameters you can set "Max sheets" — nesting stops when the limit is reached.' },
  { category: 'Nesting', title: 'Usable remnant', text: 'Enable "Cut usable remnant" — the program cuts the empty sheet part with straight cuts and saves it as a remnant.' },

  // ═══ Layers & cut ═══
  { category: 'Layers & cut', title: 'Cut order', text: 'In "🎨 Layers" you can set the cut order of parts and layers — G-code will be generated in the required sequence.' },
  { category: 'Layers & cut', title: 'Cut sheet', text: 'Button "✂ Cut sheet": click → click — a straight cut line. Shift — ortho (strictly horizontal/vertical), Ctrl — no snap.' },
  { category: 'Layers & cut', title: 'Remove cut', text: 'Button "↶" removes the last cut, "🗑" — all sheet cuts. Before new nesting cuts are removed automatically.' },
  { category: 'Layers & cut', title: 'Common line', text: 'In "📦 To shop" you can enable "Common line" — shared lines between parts are cut once. Requires 0 mm gap.' },

  // ═══ Measurements ═══
  { category: 'Measurements', title: 'Ruler', text: 'Button "📏 Ruler" — measures distance between two points on the sheet. Button "🗑" clears measurements.' },
  { category: 'Measurements', title: 'Snap', text: 'Snap radius is set in parameters (default 10 mm). Shift — disable snap while dragging.' },

  // ═══ Project ═══
  { category: 'Project', title: 'Import from list', text: 'In "🛠 Tools → 📋 Import from list" you can paste part numbers from a messenger — the program finds them in the folder.' },
  { category: 'Project', title: 'Hotkey F7', text: 'Press F7 — nesting starts without mouse. Ctrl+S — save project.' },
  { category: 'Project', title: 'Save project', text: 'Button "💾 Save project" writes everything to one .dxfnest.json: parts, sheets, parameters, remnants. It can be opened on another computer.' },
  { category: 'Project', title: 'Autosave', text: 'Project is saved automatically. If the browser closed, on next start you will be prompted to restore the last layout.' },
  { category: 'Project', title: '📲 Install as app', text: 'Press "📲 Install" in the topbar or the install icon in Chrome address bar — the app appears on desktop and opens in a separate window without browser address bar.' },
  { category: 'Project', title: 'Storage paths', text: 'In "⚙ Settings → Storage paths" you can set folders for parts, sheets, remnants, projects and "To shop". Paths are saved between runs.' },

  // ═══ Export ═══
  { category: 'Export', title: 'Shop package', text: 'Button "📦 To shop" collects a package: G-code, reports, player, labels — everything to send to production.' },
  { category: 'Export', title: 'Export DXF per sheet', text: 'Button "Export DXF (per sheet)" saves each sheet as a separate DXF file — useful for transferring to another machine.' },
  { category: 'Export', title: 'Batch saving', text: 'In "📦 To shop" you can choose a destination folder (Chrome/Edge) — all files are saved there without selecting each one.' },
  { category: 'Export', title: 'Settings packages', text: 'In "📦 To shop" you can save sets of checkboxes as packages ("To machine", "Full package") and quickly switch between them.' },

  // ═══ G-code ═══
  { category: 'G-code', title: 'Simulation player', text: 'After nesting press "⚙ G-code" → "Save HTML player" — you will see a cut animation with sound.' },
  { category: 'G-code', title: 'Postprocessor', text: 'In "⚙ G-code" you can choose a postprocessor for your machine. Default — AMN Tech THC.' },
  { category: 'G-code', title: 'Pierces and bridges', text: 'Pierce and bridge parameters are set in "⚙ G-code". For small parts — increase pierce radius or reduce speed.' },

  // ═══ Print ═══
  { category: 'Print', title: 'PDF sheet map', text: 'In "📦 To shop" check "PDF Sheet map" — get a ready PDF with QR code and specification. Convenient to print in the shop.' },
  { category: 'Print', title: 'Part labels', text: 'Button "🏷 Labels" → "Part labels" — 4 cards per A4 with QR code, dimensions and name.' },
  { category: 'Print', title: 'Report JPG', text: 'In "📄 Reports → Report JPG" you can save the report as an image — convenient to send to a messenger.' },
  { category: 'Print', title: 'CSV specification', text: 'In "📄 Reports → Export CSV" — a table with part coordinates for Excel. Separator is already set (sep=;).' },
  { category: 'Print', title: 'ESKD stamp', text: 'In stamp settings (⚙ → ESKD stamp data) you can set developer, checker, material and organization — they appear on part drawings.' },

  // ═══ Interface ═══
  { category: 'Interface', title: 'Collapse stock', text: 'Press "▾" in the "Stock" header — the block collapses and only mini info about the current sheet remains. Useful on small screens.' },
  { category: 'Interface', title: 'Search parts', text: 'The parts table has a search box: search by name, size (e.g. 100x50), quantity or cut length.' },
  { category: 'Interface', title: 'Stock profiles', text: 'In the "Stock" block you can save profiles (sheet 1500×1250, 3000×1500, etc.) and quickly switch between them.' },
  { category: 'Interface', title: 'Dark theme', text: 'In "⚙ Settings" you can switch the interface theme to dark — less eye strain during long work.' },
  { category: 'Interface', title: 'Shift', text: 'In the top right you can set the shift — it goes to reports and labels.' },
  { category: 'Interface', title: 'Show all', text: 'Press Space — the camera returns to the whole sheet view. Useful if you zoomed in and got lost.' },
  { category: 'Interface', title: 'Deselect', text: 'Press Esc — deselects all parts. Delete — removes selected parts from the sheet.' },
  { category: 'Interface', title: 'Add to selection', text: 'Shift + selection box adds parts to already selected ones. Useful to select several scattered parts.' },
  { category: 'Interface', title: 'Filter "Unplaced only"', text: 'The parts table has a filter "Unplaced only" — shows parts not yet placed on sheets.' },
];

export const CATEGORIES_RU = [
  'Все', 'Задания', 'Раскладка', 'Остатки', 'Слои и рез', 'Измерения',
  'Экспорт', 'G-code', 'Печать', 'Проект', 'Интерфейс'
];

export const CATEGORIES_EN = [
  'All', 'Jobs', 'Nesting', 'Remnants', 'Layers & cut', 'Measurements',
  'Export', 'G-code', 'Print', 'Project', 'Interface'
];

export function getAdviceList() {
  return getLang() === 'en' ? ADVICE_EN : ADVICE_RU;
}

export function getCategories() {
  return getLang() === 'en' ? CATEGORIES_EN : CATEGORIES_RU;
}

// Совместимость со старыми импортами
export const ADVICE = ADVICE_RU;
export const CATEGORIES = CATEGORIES_RU;

export const FEEDBACK = {
  email: 'blagoyvv@gmail.com',
  max: 'https://max.ru/join/clKk4c77ai4Daq-_BCO1I6EJKnS5D64w8Yvg6ENN6Xo',
  telegram: '',
  github: 'https://github.com/vtmid/raskladka/issues',
};