"""Summarize a completed desktop soak without accepting partial runs."""
import argparse
from bisect import bisect_left, bisect_right
from datetime import datetime, timedelta
import json
import math
from pathlib import Path
from statistics import median


def summarize(path, journal=None, version="0.74.2", expected_hours=6):
    events = [json.loads(line) for line in path.read_text(encoding="utf-8").splitlines()]
    start, end = events[0], events[-1]
    assert math.isfinite(expected_hours) and expected_hours >= 1/60, "Invalid expected duration"
    assert start["event"] == "start" and start["hours"] == expected_hours, "Unexpected test duration"
    samples = events[1:-1]
    assert end["event"] in ("pass", "fail") and len(samples) >= 3, "Run incomplete"
    elapsed_ms = samples[-1]["elapsedMs"]
    assert elapsed_ms >= expected_hours*3_600_000, "Run incomplete"
    if end["event"] == "pass":
        assert len(samples) == end["cycle"] and 0 <= end["elapsedMs"]-elapsed_ms < 2000, "End mismatch"
    assert all(row["event"] == "cycle" and row["cycle"] == i for i, row in enumerate(samples, 1))
    elapsed = [0, *(row["elapsedMs"] for row in samples)]
    assert all(0 < b - a <= 120_000 for a, b in zip(elapsed, elapsed[1:])), "Measurement gap"

    stable = samples[2:]
    window = max(10, len(stable) // 10)
    specs = {"heap": "Куча после сборки мусора, МиБ", "rss": "Суммарный рабочий набор, МиБ",
             "nodes": "Узлы DOM", "documents": "Документы", "jsEventListeners": "Обработчики",
             "cpuPercentOfCore": "CPU в простое, % одного ядра"}
    summary = {}
    for key in specs:
        values = [row[key] for row in stable]
        summary[key] = dict(first=median(values[:window]), last=median(values[-window:]),
                            peak=max(values), p95=sorted(values)[math.ceil(len(values)*.95)-1])
    cpu, heap, rss = (summary[key] for key in ("cpuPercentOfCore", "heap", "rss"))
    cpu_peak = max(row["cpuPercentOfCore"] for row in samples)
    findings = []
    if heap["last"]-heap["first"] >= 2:
        findings.append("Прирост кучи достиг 2 МиБ между крайними окнами.")
    if rss["last"]-rss["first"] >= 64:
        findings.append("Прирост рабочего набора достиг 64 МиБ между крайними окнами.")
    for key, limit in (("nodes", 100), ("documents", 0), ("jsEventListeners", 20)):
        if summary[key]["last"]-summary[key]["first"] > limit:
            findings.append(f"Медиана показателя «{specs[key]}» выросла сверх порога {limit}.")

    through_ui = all("cpuByProcess" in row for row in samples)
    title = "Повторный шестичасовой тест" if through_ui else "Шестичасовой тест"
    if expected_hours != 6:
        title = "Нагрузочный тест"
    lines = [f"# {title} VLSI Studio {version}", "",
             f"Проверен выпуск {version} в компактном режиме на Windows 11 x64, Electron {start['runtime']}.",
             f"Начало {start['time']}, завершение {end['time']}. Выполнено {len(samples)} циклов "
             f"за {elapsed_ms/3600000:.3f} ч в одном экземпляре приложения.", "",
             "В каждом цикле повторялись расчёт сетки и поиск Парето, открытие и закрытие диалогов "
             "и измерение CPU за интервал простоя. Куча измерялась после принудительной сборки мусора. "
             "Суммарный рабочий набор может включать общие страницы нескольких процессов.", "",
             f"В таблице сравнены медианы первых и последних {window} циклов после двух прогревочных циклов. "
             "95-й процентиль и максимум рассчитаны по всем циклам после прогрева.", "",
             "| Показатель | Начало | Конец | 95-й процентиль | Максимум |",
             "|---|---:|---:|---:|---:|"]
    if "revision" in start:
        lines[2] += f" Код приложения `{start['revision']}`."
    if start.get("cpuSource") == "windows":
        lines[2] += " CPU измерен по накопленным пользовательскому и системному счётчикам Windows."
    if start.get("nativeLaunch"):
        lines[2] += " Приложение запущено с обычным фоновым ограничением Chromium."
    if through_ui:
        lines[6:6] = ["Сетка MSH и результаты Парето JSON экспортировались через штатные диалоги. "
                      "Хеши файлов сравнивались после каждого полного экспорта. "
                      "Фоновые рабочие потоки проверялись во всех измерительных циклах.", ""]
    if "workload" in samples[0]:
        lines[5] = ("В каждом измерительном окне замерялся простой. Расчёты и экспорт "
                    "выполнялись в рабочих циклах. Куча измерялась после принудительной сборки мусора. "
                    "Суммарный рабочий набор может включать общие страницы нескольких процессов.")
        done = sum(row["workload"] == "completed" for row in samples)
        hidden = sum(row["workload"] == "completed-hidden" for row in samples)
        locked = sum(row["workload"] == "locked" for row in samples)
        interrupted = sum(row["workload"] == "interrupted-by-lock" for row in samples)
        lines[6:6] = [f"Полные рабочие циклы с экспортом — {done}. Замеры простоя при "
                      f"заблокированном экране — {locked}. Циклы, прерванные блокировкой, — {interrupted}. "
                      f"Контрольный экспорт через команды интерфейса при старте под блокировкой — {hidden}.", ""]
    for key, label in specs.items():
        row = summary[key]
        readings = " | ".join(f"{row[col]:.2f}" for col in ("first", "last", "p95", "peak"))
        lines.append(f"| {label} | {readings} |")
    private_path = path.with_name("private.jsonl")
    if private_path.is_file():
        # The independent sampler can be appending its last record.
        completed = private_path.read_bytes().split(b"\n")[:-1]
        native = [json.loads(line) for line in completed]
        assert len(native) >= 300, "Insufficient private-memory coverage"
        private = [row["privateMiB"] for row in native]
        assert all(math.isfinite(value) and value > 0 for value in private)
        edge = len(private) // 10
        early, late = median(private[:edge]), median(private[-edge:])
        if late-early >= 64:
            findings.append("Прирост частной выделенной памяти достиг 64 МиБ.")
        lines += ["", f"Отдельный замер частной выделенной памяти дерева процессов выполнялся "
                  f"раз в минуту с {native[0]['time']} по {native[-1]['time']}. "
                  f"Получено {len(private)} отсчётов. Медианы начального и конечного децилей "
                  f"составили {early:.2f} и {late:.2f} МиБ, максимум — {max(private):.2f} МиБ. "
                  "Этот показатель учитывает частную память, временно выгруженную из рабочего набора."]
    elif all("privateMiB" in row for row in stable):
        private = [row["privateMiB"] for row in stable]
        early, late = median(private[:window]), median(private[-window:])
        if late-early >= 64:
            findings.append("Прирост частной выделенной памяти достиг 64 МиБ.")
        lines += ["", f"Частная выделенная память. Медианы начального и конечного окон "
                  f"{early:.2f} и {late:.2f} МиБ, максимум {max(private):.2f} МиБ."]
    if all(all("privateMiB" in proc for proc in row.get("cpuByProcess", [])) and
           row.get("cpuByProcess") for row in stable):
        types = sorted({proc["type"] for row in stable for proc in row["cpuByProcess"]})
        lines += ["", "| Процесс | Частная память в начале, МиБ | В конце, МиБ |",
                  "|---|---:|---:|"]
        for kind in types:
            values = [sum(proc["privateMiB"] for proc in row["cpuByProcess"]
                          if proc["type"] == kind) for row in stable]
            lines.append(f"| {kind} | {median(values[:window]):.2f} | {median(values[-window:]):.2f} |")
    lines += ["", *findings] if findings else ["", "Куча после сборки мусора, рабочий набор и объекты интерфейса "
                                              "уложились в пороги роста. Признаков утечки в этих сценариях не обнаружено."]
    lines += ["", f"После прогрева медиана CPU в простое составила "
              f"{median(row['cpuPercentOfCore'] for row in stable):.2f}% одного ядра. "
              f"Максимум за весь прогон — {cpu_peak:.2f}%."]
    if cpu_peak >= 5:
        outliers = [row for row in samples if row["cpuPercentOfCore"] >= 5]
        lines += ["", f"Порог 5% превышен в {len(outliers)} из {len(samples)} интервалов простоя.", ""]
        lines += [f"* Цикл {row['cycle']}, {row['time']}, {row['cpuPercentOfCore']:.2f}% одного ядра."
                  for row in outliers]
    groups = {"Без переходов": [], "Поданные тестом": [], "Полученные от ОС": []}
    for row in samples:
        events = [event for event in row.get("powerEvents", []) if event["event"] != "speed-limit-change"]
        if not events:
            groups["Без переходов"].append(row)
        if any(event.get("injected", False) for event in events):
            groups["Поданные тестом"].append(row)
        if any(not event.get("injected", False) for event in events):
            groups["Полученные от ОС"].append(row)
    if any(groups[key] for key in ("Поданные тестом","Полученные от ОС")):
        lines += ["", "Учитываются события внутри измерительного окна и за пять секунд до него. "
                  "Окно может содержать события из обеих групп. Статус порога рассчитан по всем окнам.", "",
                  "| Источник событий | Окна | Максимум CPU, % одного ядра |",
                  "|---|---:|---:|"]
        for label, rows in groups.items():
            peak = f"{max(row['cpuPercentOfCore'] for row in rows):.2f}" if rows else "—"
            lines.append(f"| {label} | {len(rows)} | {peak} |")
        for label in ("Поданные тестом","Полученные от ОС"):
            for row in groups[label]:
                if row["cpuPercentOfCore"] >= 5:
                    events = sorted({event["event"] for event in row.get("powerEvents", [])
                                     if event["event"] != "speed-limit-change"})
                    lines += ["", f"Цикл {row['cycle']}, {label.lower()}, {', '.join(events)}."]
    os_path = path.with_name("processes.jsonl")
    if os_path.is_file():
        os_samples = [json.loads(line) for line in os_path.read_bytes().split(b"\n")[:-1]]
        stamps = [datetime.fromisoformat(row["time"]) for row in os_samples]
        observed = []
        for row in stable:
            end_time = datetime.fromisoformat(row["time"])
            a = bisect_left(stamps, end_time-timedelta(seconds=19))
            b = bisect_right(stamps, end_time-timedelta(seconds=3))
            if b-a >= 3:
                values = [sum(x["cpuPercentOfCore"].values()) for x in os_samples[a:b]]
                observed.append(sum(values)/len(values))
        if observed:
            lines += ["", f"По счётчикам Windows отдельно проверены середины {len(observed)} интервалов "
                      f"простоя. Медиана {median(observed):.2f}%, максимум {max(observed):.2f}% одного ядра. "
                      "Этот сбор начал работу после первого часа и мог пропустить ранние всплески."]
        by_role = [row["privateByRoleMiB"] for row in os_samples if "privateByRoleMiB" in row]
        if len(by_role) >= 30:
            count = len(by_role)//10
            lines += ["", "Частная память по процессам за период независимого наблюдения, "
                      "медианы начального и конечного децилей в МиБ.", "",
                      "| Процесс | Начало | Конец |", "|---|---:|---:|"]
            for role in sorted({key for row in by_role for key in row}):
                initial = median(row.get(role, 0) for row in by_role[:count])
                final = median(row.get(role, 0) for row in by_role[-count:])
                lines.append(f"| {role} | {initial:.2f} | {final:.2f} |")
    if end["event"] == "fail":
        lines += ["", f"Итог штатного теста — порог не пройден. `{end['message']}`"]
    journal = journal or ("soak-0742-repeat.jsonl" if through_ui else "soak-0742.jsonl")
    if not through_ui and expected_hours == 6 and version == "0.74.2":
        lines += ["", "Первый запуск из терминала потерял связь с окном через 11 минут. Этот прогон "
                  "запущен отдельно через планировщик Windows, с новым профилем приложения."]
    lines += ["", f"[Журнал по циклам]({journal})", ""]
    return "\n".join(lines)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("samples", type=Path)
    parser.add_argument("report", type=Path)
    parser.add_argument("--journal")
    parser.add_argument("--version", default="0.74.2")
    parser.add_argument("--hours", type=float, default=6)
    args = parser.parse_args()
    args.report.write_bytes(summarize(args.samples, args.journal, args.version, args.hours).encode())
