# Настольная сборка

Версия VLSI Studio хранится в package.json. Обозначение 4.3 в интерфейсе относится к историческому ICECREM.

## Повторение выпуска

Сборочная машина для всех четырёх пакетов — Windows x64, Python 3.12 и 7-Zip. Установите 7-Zip в стандартный путь или добавьте 7z.exe в PATH. В корне проекта выполните

```powershell
python tools/desktop.py
python tests/distributions.py
```

Отдельно можно задать `win32-x64`, `win32-arm64`, `linux-x64` и `linux-arm64` в аргументах tools/desktop.py. Сборщик создаёт переносимую версию и четыре установщика в dist с SHA256SUMS.txt. Для проверки полного выпуска используйте чистый каталог dist. В Git находятся исходники, файлы установщиков публикуются в GitHub Releases.

При первой сборке нужны официальные дистрибутивы [Electron](https://github.com/electron/electron/releases/tag/v45.8.2), [rcedit](https://github.com/electron/rcedit/releases/tag/v2.0.0) и [NSIS из electron-builder](https://github.com/electron-userland/electron-builder-binaries/releases/tag/nsis-3.0.4.1). Сборщик сверяет SHA-256 с закреплёнными значениями и кэширует пакеты в .analysis/desktop. При повторной сборке с заполненным кэшем они доступны без сети. Собранная программа распространяется вместе с лицензиями среды выполнения и Chromium. Исходный Win386 EXE отсутствует в дистрибутивах.

В соответствии со [схемой упаковки Electron](https://www.electronjs.org/docs/latest/tutorial/application-distribution) локальные страницы и оболочка размещаются в resources/app. Установщик NSIS работает от текущего пользователя. В сборках Debian пакет устанавливает исполняемый файл в /opt/vlsi-studio, описание для меню приложений, тип файла и иконку. Chromium использует песочницу. Код страницы не получает Node.js или доступ к произвольному чтению диска. Предзагрузка передаёт содержимое открытого через ОС проекта и предоставляет отдельный интерфейс запуска решателя. Путь к исполняемому файлу выбирается в системном диалоге и хранится в основном процессе приложения. Дополнительное окно разрешено для пустой страницы со вторым графиком.

## Тест настоящей установки

На чистом тестовом профиле Windows x64 с установленными Node.js и Playwright выполните

```powershell
python -m pip install -r tools/requirements.txt
$env:PLAYWRIGHT_PACKAGE = python -c "import playwright,pathlib;print(pathlib.Path(playwright.__file__).parent/'driver'/'package')"
python tests/installer.py
```

Тест отказывается запускаться поверх зарегистрированной копии. Он устанавливает и обновляет программу в тестовой папке с кириллицей и пробелом, запускает установленный файл с проектом .vlsi, проверяет рассчитанную толщину, материалы, интерфейс и языки. В конце проверяет удаление программы и сохранение пользовательского файла. Для ручной проверки загрузки проекта можно выбрать «Открыть с помощью» в Проводнике Windows. Открытие проекта из второй копии передаётся уже работающему приложению.

При наличии оригинального установщика VLSI-Studio-0.73.0-Setup-x64.exe в dist можно задать в PowerShell переменную `$env:VLSI_TEST_UPGRADE_0730 = '1'` перед запуском tests/installer.py. Тест проверит SHA-256 старого установщика, номера версий в реестре до и после обновления и расчёты равновесия реакции, пробега B при 80 кэВ, окисления, рекристаллизации и осаждения покрытий, чтение GDSII и расчёты оптики, переноса через p–n-переход, интеграла проводимости, тестовой линейки TLM, квантовой ямы и фототока из FDTD в установленной версии. Для проверки с 0.59.0, 0.58.0, 0.57.0, 0.56.0, 0.55.0, 0.54.0, 0.53.0, 0.52.0, 0.51.0, 0.50.0, 0.49.0, 0.48.0, 0.47.0, 0.46.0, 0.45.0, 0.44.0, 0.43.0, 0.42.0, 0.41.0, 0.40.0, 0.39.0, 0.38.0, 0.37.0, 0.36.0, 0.35.0, 0.34.0, 0.33.0, 0.32.0, 0.31.0, 0.30.0, 0.29.0, 0.28.0, 0.27.0, 0.26.0, 0.25.0, 0.24.0, 0.23.0, 0.22.0, 0.21.0, 0.20.0, 0.19.0, 0.18.0, 0.17.0, 0.16.0, 0.15.0, 0.14.0, 0.13.0, 0.12.0, 0.11.0, 0.10.0, 0.9.0, 0.8.0, 0.7.0, 0.6.0, 0.5.0, 0.4.0 и 0.3.0 предусмотрены переменные VLSI_TEST_UPGRADE_0590, VLSI_TEST_UPGRADE_0580, VLSI_TEST_UPGRADE_0570, VLSI_TEST_UPGRADE_0560, VLSI_TEST_UPGRADE_0550, VLSI_TEST_UPGRADE_0540, VLSI_TEST_UPGRADE_0530, VLSI_TEST_UPGRADE_0520, VLSI_TEST_UPGRADE_0510, VLSI_TEST_UPGRADE_0500, VLSI_TEST_UPGRADE_0490, VLSI_TEST_UPGRADE_0480, VLSI_TEST_UPGRADE_0470, VLSI_TEST_UPGRADE_0460, VLSI_TEST_UPGRADE_0450, VLSI_TEST_UPGRADE_0440, VLSI_TEST_UPGRADE_0430, VLSI_TEST_UPGRADE_0420, VLSI_TEST_UPGRADE_0410, VLSI_TEST_UPGRADE_0400, VLSI_TEST_UPGRADE_0390, VLSI_TEST_UPGRADE_0380, VLSI_TEST_UPGRADE_0370, VLSI_TEST_UPGRADE_0360, VLSI_TEST_UPGRADE_0350, VLSI_TEST_UPGRADE_0340, VLSI_TEST_UPGRADE_0330, VLSI_TEST_UPGRADE_0320, VLSI_TEST_UPGRADE_0310, VLSI_TEST_UPGRADE_0300, VLSI_TEST_UPGRADE_0290, VLSI_TEST_UPGRADE_0280, VLSI_TEST_UPGRADE_0270, VLSI_TEST_UPGRADE_0260, VLSI_TEST_UPGRADE_0250, VLSI_TEST_UPGRADE_0240, VLSI_TEST_UPGRADE_0230, VLSI_TEST_UPGRADE_0220, VLSI_TEST_UPGRADE_0210, VLSI_TEST_UPGRADE_0200, VLSI_TEST_UPGRADE_0190, VLSI_TEST_UPGRADE_0180, VLSI_TEST_UPGRADE_0170, VLSI_TEST_UPGRADE_0160, VLSI_TEST_UPGRADE_0150, VLSI_TEST_UPGRADE_0140, VLSI_TEST_UPGRADE_0130, VLSI_TEST_UPGRADE_0120, VLSI_TEST_UPGRADE_0110, VLSI_TEST_UPGRADE_0100, VLSI_TEST_UPGRADE_090, VLSI_TEST_UPGRADE_080, VLSI_TEST_UPGRADE_070, VLSI_TEST_UPGRADE_060, VLSI_TEST_UPGRADE_050, VLSI_TEST_UPGRADE_040 и VLSI_TEST_UPGRADE_030. Без этих переменных проверяется повторная установка текущей версии.

Для Windows тест distributions.py извлекает файлы из обоих установщиков через 7-Zip, проверяет архитектуру PE и сравнивает содержимое приложения с исходниками. Для Linux тест distributions.py разбирает заголовки ar, control, data и ELF, проверяет права песочницы и сравнивает ресурсы с рабочим деревом. Перед развёртыванием в лаборатории требуется также проверить установку, зависимости, графику, печать и расчёт на каждой целевой платформе.
