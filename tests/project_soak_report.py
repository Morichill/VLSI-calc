"""Verify a complete project_soak.cjs journal and print its measurements as Markdown."""
import argparse
import json
import math
import re
from pathlib import Path
from statistics import median


METRICS = {
    'heap': 'Куча JS после сборки мусора, МиБ',
    'privateMiB': 'Частная память процессов, МиБ',
    'rss': 'Сумма рабочих наборов, МиБ',
    'nodes': 'Узлы DOM',
    'documents': 'Документы',
    'jsEventListeners': 'Обработчики событий',
    'cpuPercentOfCore': 'Простой, % одного логического ядра',
    'switchMs': 'Поиск, открытие и расчёт, мс',
    'saveMs': 'Сохранение с опросом результата, мс',
}


def require(condition, message):
    if not condition:
        raise ValueError(message)


def summarize(events):
    require(len(events) >= 7, 'At least four cycles are required')
    load, start, *samples, end = events
    require(load['event'] == 'loaded' and start['event'] == 'start' and
            start['compact'] is True and start['routes'] == 1000, 'Unexpected workload')
    require(end['event'] == 'end' and end['cycles'] == len(samples), 'Incomplete run')
    seconds = start['seconds']
    require(30 <= seconds <= 21600, 'Invalid duration')
    previous = 0
    digests = set()
    for i, row in enumerate(samples, 1):
        require(row['event'] == 'cycle' and row['cycle'] == i and
                row['index'] == ((i - 1) * 173 + 91) % 1000, f'Unexpected cycle {i}')
        require(row['workers'] == 0 and row['exited'] == 0, f'Incomplete idle sample {i}')
        require(all(math.isfinite(row[key]) and row[key] >= 0 for key in METRICS),
                f'Invalid metrics at cycle {i}')
        for breakdown, total in [('cpuByProcess', 'cpuPercentOfCore'), ('privateByProcess', 'privateMiB')]:
            if breakdown in row:
                values = [value for _, value in row[breakdown]]
                require(values and all(value >= 0 for value in values) and
                        math.isclose(sum(values), row[total]), f'Invalid {breakdown} at cycle {i}')
        require(0 < row['bytes'] <= 64 * 2**20 and re.fullmatch('[0-9a-f]{64}', row['digest']),
                f'Invalid file at cycle {i}')
        if i <= 1000:
            require(row['digest'] not in digests, f'Repeated project at cycle {i}')
            digests.add(row['digest'])
        interval = row['elapsedMs'] - previous
        require((1700 if seconds < 120 else 11900) <= row['idleMs'] < interval <= 120000,
                f'Invalid sample interval at cycle {i}')
        previous = row['elapsedMs']
    require(previous >= seconds * 1000 and 0 <= end['elapsedMs'] - previous < 2000,
            'Truncated or inconsistent duration')
    stable = samples[2:]
    width = max(1, len(stable) // 4)
    lines = [
        f"Studio {start['version']} ({start['architecture']}), экономный режим. "
        f"Число циклов за {previous/1000:.1f} с — {len(samples)}.",
        f"Суммарное время замеров простоя — {sum(row['idleMs'] for row in samples)/1000:.1f} с.",
        '',
        f'При сравнении начала и конца два цикла прогрева исключены. Размер окна для медианы — {width}. '
        'Медиана всего прогона, 95-й процентиль и максимум включают прогрев.',
        '',
        '| Показатель | Начало | Конец | Медиана | P95 | Максимум |',
        '| --- | ---: | ---: | ---: | ---: | ---: |',
    ]
    for key, title in METRICS.items():
        values = [row[key] for row in samples]
        stats = [median(values[2:2+width]), median(values[-width:]), median(values),
                 sorted(values)[math.ceil(.95 * len(values)) - 1], max(values)]
        lines.append(f'| {title} | ' + ' | '.join(f'{v:.3f}'.rstrip('0').rstrip('.') for v in stats) + ' |')
    busy = [str(row['cycle']) for row in samples if row['cpuPercentOfCore'] >= 5]
    lines.extend(['', f'Число окон с загрузкой от 5% одного ядра — {len(busy)}.'])
    if busy:
        lines.append('Номера циклов — ' + ', '.join(busy) + '.')
    return '\n'.join(lines)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('journal', type=Path)
    args = parser.parse_args()
    try:
        print(summarize([json.loads(line) for line in args.journal.read_text('utf8').splitlines()]))
    except (ValueError, KeyError, TypeError) as error:
        parser.error(str(error))
