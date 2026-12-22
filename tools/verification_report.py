"""Refresh release 0.74 evidence from saved benchmarks and the current solver."""
import json, subprocess
from pathlib import Path

def read(path):
    return json.loads(Path(path).read_bytes())

topics={s['id']:s['topic'] for s in read('roadmap/next.json') if s['status']=='proposed'}
bench=read('tests/restricted074.json')
host=bench['host']
rows=bench['runs']
assert bench['version']=='0.74.0'
assert len(rows)==20 and bench['kind']=='restricted-process'
lines=['# VLSI Studio 0.74.0 · промежуточные проверки',
       '', 'Все 60 пунктов остаются открытыми. Таблицы показывают результаты программных проверок. Для приёмки нужны независимые измерения и испытания на целевой машине.',
       '', '[Полоса монохроматора и экспозиция камеры](instruments-074.md) · [Сравнение трёх сеток, аналитический интеграл EQE и проверка τ на 128 ячейках](grid-073.md) · [Проверка протоколов](../GUIDE.md#evidence)',
       '', '## Компактный режим',
       '', f"{host['os']}, {host['physicalCores']} физических ядер, {host['logicalCores']} логических процессоров, {host['ramMiB']} МиБ ОЗУ. Для дерева процессов выделены два логических процессора и лимит 1024 МиБ через Job Object. Остальная система имеет доступ ко всей памяти. Один запуск на сценарий, пять снимков. Время зависит от фоновой нагрузки.",
       '', 'Протокол и пороги приведены в [PERFORMANCE.md](../PERFORMANCE.md). Для закрытия нужен двухъядерный компьютер с Windows 10 и 4 ГБ.',
       '', '| № | Сценарий | Запуск, мс | Пик рабочих наборов, МиБ | Пик commit, МиБ | Макс. задержка, мс | Тест |',
       '|---|---|---:|---:|---:|---:|---|']
def label(i):
    return f'<a id="s{i}"></a>{i} | {topics[i]}'
for row in rows:
    state='прошёл' if row['passed'] else 'ошибка'
    lines.append(f"| {label(row['id'])} | {row['launchMs']} | {row['peakMiB']} | {row['commitMiB']} | {row['maxLagMs']} | {state} |")
previous=read('tests/restricted073.json')['runs']
lines+=['','### Сравнение с предыдущим запуском','',
        'Разности между 0.74.0 и 0.73.0 по одному запуску на версию. Знак плюс означает рост. Различия времени нельзя интерпретировать как устойчивую тенденцию. В журнале 0.74.0 сохранены все пять снимков каждого сценария.','',
        '| № | Δ запуск, мс | Δ пик, МиБ | Δ commit, МиБ | Δ задержка, мс | Числовой результат совпал |',
        '|---|---:|---:|---:|---:|---|']
for row,old in zip(rows,previous,strict=True):
    assert row['id']==old['id'] and len(row['readings'])==5
    same='да' if row['numeric']==old['numeric'] else 'нет'
    lines.append(f"| {row['id']} | {row['launchMs']-old['launchMs']:+d} | {row['peakMiB']-old['peakMiB']:+.1f} | {row['commitMiB']-old['commitMiB']:+.1f} | {row['maxLagMs']-old['maxLagMs']:+d} | {same} |")
cases=json.loads(subprocess.check_output(['node','tests/physics_cases.cjs','--dump']))
refs=read('tests/physics_reference.json')
assert set(topics)=={s['id'] for s in rows+cases}
lines+=['','## Спектры фотоприёмников','',
        'Для каждой структуры решена общая комплексная система граничных условий для двух поляризаций. Сравнение использует одинаковые оптические параметры и сетки. Указаны максимальные абсолютные отклонения по девяти длинам волн. Для проверки физической точности нужен спектр EQE монохроматора для каждого образца.',
        '', '| № | Структура | R | T | Поглощение активного слоя | EQE |','|---|---|---:|---:|---:|---:|']
for case,ref in zip(cases,refs,strict=True):
    i=case['id']
    assert i==ref['id']
    a,b=case['values'],ref['values']
    if i<5310:
        errors=[max(abs(v[k]-w[k]) for v,w in zip(a,b,strict=True)) for k in ('R','T','Aactive','EQE')]
    else:
        if i==5310:
            lines+=['','## Импульсный нагрев','',
                    'Для той же дискретной тепловой задачи использованы матричная экспонента и метод Брента для первого пересечения уровня 1/e. В таблице приведены относительные отклонения. Для каждого прибора нужна термограмма с измеренной температурой окружающей среды.',
                    '', '| № | Прибор | Rth | Пиковая температура | Средний перегрев в начале охлаждения | τ |','|---|---|---:|---:|---:|---:|']
        errors=[abs(a[k]-b[k])/abs(b[k]) for k in ('Rth','peak','avg','tau')]
    assert max(errors)<1e-8
    lines.append(f'| {label(i)} | '+' | '.join(f'{v:.3e}' for v in errors)+' |')
lines+=['','## Воспроизведение','',
        'Запустите из корня проекта с Node.js и Python 3.10+ при установленных NumPy и SciPy. Для проверки по готовым эталонам достаточно второй команды.',
        '', '```sh','python tools/verify_physics.py','node tests/physics_cases.cjs','python tools/instrument_study.py','node tests/instrument.cjs','python tools/verification_report.py','```','',
        'Исходные файлы — [сценарии](../tests/restricted074.json) и [численные эталоны](../tests/physics_reference.json). Проверка контролирует согласованность методов при заданных параметрах. Она не устанавливает погрешность свойств материалов или дискретизации пространства.']
Path('docs/verification-074.md').write_bytes(('\n'.join(lines)+'\n').encode())
