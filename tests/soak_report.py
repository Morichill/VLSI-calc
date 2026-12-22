"""Summarize a completed six-hour desktop soak without accepting partial runs."""
import argparse
import json
import math
from pathlib import Path
from statistics import median


def summarize(path):
    events = [json.loads(line) for line in path.read_text(encoding="utf-8").splitlines()]
    start, end = events[0], events[-1]
    assert start["event"] == "start" and start["hours"] == 6, "Expected a six-hour run"
    samples = events[1:-1]
    assert end["event"] in ("pass", "fail") and len(samples) >= 500, "Run incomplete"
    elapsed_ms = samples[-1]["elapsedMs"]
    assert elapsed_ms >= 21_600_000, "Run incomplete"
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

    lines = ["# Шестичасовой тест VLSI Studio 0.74.2", "",
             f"Проверен выпуск 0.74.2 в компактном режиме на Windows 11 x64, Electron {start['runtime']}.",
             f"Начало {start['time']}, завершение {end['time']}. Выполнено {len(samples)} циклов "
             f"за {elapsed_ms/3600000:.3f} ч в одном экземпляре приложения.", "",
             "В каждом цикле повторялись расчёт сетки и поиск Парето, открытие и закрытие диалогов "
             "и измерение CPU за интервал простоя. Куча измерялась после принудительной сборки мусора. "
             "Суммарный рабочий набор может включать общие страницы нескольких процессов.", "",
             f"В таблице сравнены медианы первых и последних {window} циклов после двух прогревочных циклов. "
             "95-й процентиль и максимум рассчитаны по всем циклам после прогрева.", "",
             "| Показатель | Начало | Конец | 95-й процентиль | Максимум |",
             "|---|---:|---:|---:|---:|"]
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
    if end["event"] == "fail":
        lines += ["", f"Итог штатного теста — порог не пройден. `{end['message']}`"]
    lines += ["",
              "Первый запуск из терминала потерял связь с окном через 11 минут. Итоговый прогон "
              "запущен отдельно через планировщик Windows, с новым профилем приложения.", "",
              "[Журнал по циклам](soak-0742.jsonl)", ""]
    return "\n".join(lines)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("samples", type=Path)
    parser.add_argument("report", type=Path)
    args = parser.parse_args()
    args.report.write_bytes(summarize(args.samples).encode())
