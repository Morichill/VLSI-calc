"""Compile the second BSU programme without changing completion of steps 1–1500."""
import json
from pathlib import Path

root=Path(__file__).resolve().parents[1]/'roadmap'
def save(name,text):
    path=root/name
    data=text.encode('utf8')
    if not path.exists() or path.read_bytes()!=data:
        path.write_bytes(data)

fixtures=json.loads((root.parent/'tests/ice_pairs.json').read_text(encoding='utf8'))
assert len(fixtures)==20
last=7500
pending=set(range(2309,2501,10)) | set(range(5110,5501,10))
proof=['tests/ice_pairs.json','tests/ice_workshop.py','tests/ice_cases.cjs','src/iceWorkshop.js','src/iceWorkshop.js','tests/ice_workshop.py','tests/ice_workshop.py','tests/ice_cases.cjs','tools/ice_cases.py','tests/ice_workshop.py']
proof=proof*len(fixtures)+['tools/macro_steps.py','src/macroReference.js','tests/macro_session.py',
 'src/macroSession.js','src/macroSession.js','tests/macro_session.py','src/projects.js',
 'tests/macro_session.py','tests/macro_steps.cjs','src/compat.js']*2
proof+=['tools/editor_steps.py','src/editorReference.js','tests/editor_steps.py','src/editorSession.js',
 'src/macroSession.js','tests/editor_steps.py','tests/editor_steps.py','tests/editor_steps.py',
 'tests/editor_steps.py','src/compat.js']*5
for implementation,test in [('src/projects.js','tests/document_session.py'),('src/engine.js','tests/document_session.py'),
                            ('src/documentSession.js','tests/document_session.py'),('src/services.js','tests/macro_files.py'),
                            ('src/services.js','tests/macro_files.py')]:
    proof+=['tools/document_steps.py','src/documentReference.js',test,implementation,'src/macroSession.js',
            test,test,test,'tests/document_steps.cjs' if implementation=='src/engine.js' else test,'src/compat.js']
for implementation in ['src/chart.js','src/debug.js','src/ui.js','src/navigation.js']:
    proof+=['tools/navigation_steps.py','src/navigationReference.js','tests/navigation.py',implementation,
            'src/macroSession.js','tests/navigation.py','src/navigation.js','tests/navigation.py',
            'tests/navigation.py','src/compat.js']
proof+=['tools/navigation_steps.py','src/navigationReference.js','tests/profile_open.py','src/projects.js',
        'src/macroSession.js','tests/profile_open.py','tests/profile_open.py','tests/profile_open.py',
        'tests/profile_open.py','src/compat.js']
for implementation in ['src/inspector.js','src/branch.js','src/engine.js']:
    proof+=['tools/branch_steps.py','src/branchReference.js','tests/branches.py',implementation,
            'src/macroSession.js','tests/branches.py','tests/branches.py','tests/branches.py',
            'tests/branches.py','src/compat.js']
proof+=['REVERSE.md','tests/resttl.json','tools/portable.js','tools/portable.js','tests/resttl.cjs',
        'tools/portable.js','tools/verify_resttl.py','tests/resttl.json','REVERSE.md','tools/lift.py']
for suite,verify,source in [('doinit','init','tools/portable.js'),('implant_kernel','implant','tools/portable.js'),
                            ('implant_kernel','implant','tools/portable.js'),('cumin','cumin','src/cumin.js')]:
    proof+=['REVERSE.md',f'tests/{suite}.json',source,source,f'tests/{suite}.cjs',source,
            f'tools/verify_{verify}.py',f'tests/{suite}.json','REVERSE.md','tools/lift.py']
for suite,source in [('oxid1','tools/oxidation.js'),('oxid2','tools/structured.py'),
                     ('oxitri','tools/tridiagonal.js'),('epi_kernel','tools/structured.py')]:
    proof+=['REVERSE.md',f'tests/{suite}.json',source,source,f'tests/{suite}.cjs',source,
            f'tools/verify_{suite}.py',f'tests/{suite}.json','REVERSE.md','tools/lift.py']
for proc in ('RESDEP','SESTRT','UTH','CNIEFF','UMOD','CHASUM','SENSIT','ANPASS'):
    source='tools/structured.py' if proc in ('RESDEP','UTH','UMOD','ANPASS') else 'tools/electrical.js'
    proof+=['REVERSE.md','tests/electrical_kernel.json',source,source,'tests/electrical_kernel.cjs',source,
            'tools/verify_electrical.py','tests/electrical_kernel.json','REVERSE.md','tools/lift.py']
for proc in ('PLOTER','EXPFMT','PRIOUT'):
    proof+=['REVERSE.md','tests/output_kernel.json','tools/structured.py','tools/structured.py',
            'tests/output_kernel.cjs','tools/structured.py','tools/verify_output.py',
            'tests/output_kernel.json','REVERSE.md','tools/lift.py']
proof+=['tests/print_title.json','tools/verify_print.py','tests/print_title.py','src/winPrint.js',
        'src/services.js','src/style.css','tests/print_title.py','tests/print_title.py',
        'tests/print_title.py','PRINT-TEST.md']
for topic in ('scale','orientation','pen','log','gap','clip','legend'):
    proof+=['tests/vector_gdi.json','tools/verify_vector.py','tests/vector_pdf.py','src/vectorPrint.js',
            'src/vectorLab.js','src/vectorLab.js','tests/vector_pdf.py','tests/vector_pdf.py',
            'tests/vector_pdf.py','PRINT-TEST.md']
for topic in ('wrap','tractor','decimal','micron'):
    proof+=['tests/print_matrix.json','tools/verify_print.py','tests/print_matrix.cjs','src/winPrint.js',
            'src/services.js','src/services.js','tests/print_title.py','tests/print_title.py',
            'tests/print_title.py','PRINT-TEST.md']
for topic in ('overlay','copies','range','tail','dash','plotter','fields','abort'):
    if topic in ('overlay','dash','plotter'):
        fixture,probe,model,ui,test='vector_gdi','vector','vectorPrint','vectorLab','vector_pdf'
    else:
        fields=topic in ('fields','abort')
        fixture='print_fields' if fields else 'print_queue'
        probe,model,ui,test='print','winPrint','services','print_title' if fields else 'print_queue'
    proof+=[f'tests/{fixture}.json',f'tools/verify_{probe}.py',f'tests/{test}.py',
            f'src/{ui if topic in ("fields","abort") else model}.js',f'src/{ui}.js',f'src/{ui}.js',
            *[f'tests/{test}.py']*3,'PRINT-TEST.md']
for source in ['src/ui.js','src/projects.js','src/solverWire.js','src/solverWire.js']:
    proof+=['tests/startup.cjs','tests/startup.py','tests/startup.json','tests/startup.json',
            source,source,'tests/startup.py','tests/startup.cjs','PERFORMANCE.md','tests/startup.py']
for source in ['src/seriesLab.js','src/history.js','src/svgView.js','src/svgView.js','src/compare.js']:
    proof+=['tests/view_cases.cjs','tests/startup.py','tests/views.json','tests/views.json',
            source,source,'tests/startup.py','tests/view_cases.cjs','PERFORMANCE.md','tests/startup.py']
for source in ['src/simsSrp.js','src/maskLayout.js','src/projects.js','src/ui.js','src/chart.js']:
    proof+=['tests/io_cases.cjs','tests/startup.py','tests/io.json','tests/io.json',
            source,source,'tests/startup.py','tests/io_cases.cjs','PERFORMANCE.md','tests/startup.py']
for source in ['src/mesh3.js','src/tradeoff.js','src/labBook.js','src/macros.js','src/materials.js','src/ui.js']:
    proof+=['tests/compute_cases.cjs','tests/startup.py','tests/compute.json','tests/compute.json',
            source,source,'tests/startup.py','tests/compute_cases.cjs','PERFORMANCE.md','tests/startup.py']
proof+=['src/mbeFront.js','tests/growth.cjs','tests/growth.cjs','src/mbeFront.js',
        'tests/growth.cjs','src/mbeFront.js','tests/growth.cjs','tests/mbe_front.py',
        'tests/growth.cjs','tests/growth.cjs']*6
proof+=['src/mbeProgram.js','tests/growth.cjs','tests/growth.cjs','src/mbeFront.js',
        'tests/growth.cjs','src/mbeProgram.js','tests/growth.cjs','tests/mbe_program.py',
        'tests/growth.cjs','tests/growth.cjs']*8
proof+=['src/mbeFront.js','tests/growth.cjs','tests/growth.cjs','src/mbeProgram.js',
        'tests/growth.cjs','src/mbeStructure.js','tests/growth.cjs','tests/mbe_structure.py',
        'tests/growth.cjs','tests/growth.cjs']*6
proof+=['src/cvdFlow.js','tests/growth.cjs','tests/growth.cjs','tests/growth.cjs',
        'tests/growth.cjs','tests/cvd_flow.py','tests/growth.cjs','tests/growth.cjs',
        'tests/growth.cjs','tests/cvd_flow.py']*7
proof+=['src/cvdMix.js','tests/growth.cjs','tests/growth.cjs','tests/growth.cjs',
        'tests/growth.cjs','tests/cvd_mix.py','tests/growth.cjs','tests/growth.cjs',
        'tests/growth.cjs','tests/cvd_mix.py']*13
proof+=['tests/sic_pairs.py','src/sicPairs.js','tests/growth.cjs','src/sicPairs.js',
        'tests/growth.cjs','src/sicPairs.js','tests/sic_pairs.py','tests/growth.cjs',
        'tests/growth.cjs','tests/sic_pairs.py']*20
proof+=['tests/growth.cjs','src/pvdTrace.js','tests/growth.cjs','src/pvdTrace.js',
        'tests/growth.cjs','tests/pvd_trace.py','tests/growth.cjs','tests/growth.cjs',
        'tests/growth.cjs','tests/pvd_trace.py']*20
proof+=['tests/sections.cjs','src/sectionStats.js','tests/sections.cjs','tests/sections.cjs',
        'tests/section_stats.py','src/sectionStats.js','tests/sections.cjs','tests/sections.cjs',
        'tests/section_stats.py','src/sectionStats.js']*20
proof+=(['src/aldCycles.js']*7+['tests/ald_cycles.py','tests/ald_cycles.cjs','tests/ald_cycles.cjs'])*20
proof+=(['src/specimen.js']*7+['tests/specimen.cjs','tests/specimen.cjs','tests/specimen.py'])*20
proof+=(['src/ionFlight.js']*2+['src/bca.js']+['src/ionFlight.js']*4+['tests/ion_flight.py','tests/ion_flight.cjs','tests/ion_flight.cjs'])*20
proof+=(['GUIDE.md']+['src/annealSeries.js']*6+['tests/anneal_series.cjs']*2+['tests/anneal_series.py'])*20
proof+=(['src/etchFront.js']*8+['tests/etch_front.cjs','tests/etch_front.py'])*20
proof+=(['src/electroMap.js']*5+['tests/electro_map.py']+['tests/electro_map.cjs']*4)*20
proof+=(['src/carrierPath.js']*6+['tests/carrier_path.py']*2+['tests/carrier_path.cjs']*2)*20
proof+=(['src/reliability.js']*5+['tests/reliability.cjs']*2+['src/reliability.js','tests/reliability.cjs','tests/reliability.py'])*20
proof+=(['src/photoSpectrum.js','src/filmLight.js','tests/photo_spectrum.cjs','tests/photo_spectrum.py']+['src/photoSpectrum.js']*3+['tests/photo_spectrum.cjs']*2+['tests/photo_spectrum.py'])*20
proof+=(['src/pulseHeat.js']*6+['tests/pulse_heat.cjs','src/pulseHeat.js','tests/pulse_heat.cjs','tests/pulse_heat.py'])*20
proof+=(['src/solverBench.js']*3+['src/linear.js','src/solverBench.js','tests/solver_bench.cjs','tests/solver_bench.py','tests/solver_bench.cjs','roadmap/solver-bench.md','tests/solver_reference.json'])*20
proof+=(['src/digitalLab.js','tests/digital_lab.cjs']+['src/digitalLab.js']*6+['tests/digital_lab.cjs','tests/digital_lab.py'])*20
proof+=(['src/inverseLab.js','tests/inverse_lab.py','src/inverseLab.js','src/inverseLab.js','tests/inverse_lab.cjs']+['src/inverseLab.js']*3+['tests/inverse_lab.cjs']*2)*20
proof+=(['src/spaceLab.js']*7+['tests/space_lab.py']*2+['tests/space_lab.cjs'])*20
for profile in range(20):
    proof+=['src/exchange.js','tools/exchange_examples.py','GUIDE.md','tests/exchange.cjs','tests/exchange.py','src/exchange.js','src/exchange.js','tests/exchange.cjs','tests/exchange.py' if profile in (4,15) else 'tests/exchange_external.py','GUIDE.md']
proof+=['src/lesson.js','tests/lesson.py','src/lesson.js','tests/lesson.py','tests/lesson.cjs','src/lesson.js','src/lesson.js','tests/lesson.cjs','src/lesson.js','tests/lesson.py']*20
proof+=['src/meter.js','src/meter.js','tests/meter.cjs','tests/meter.cjs','tests/meter.cjs','tests/meter.py','tests/meter.py','src/meter.js','tests/meter.cjs','tests/meter.py']*20
proof+=['src/pilot.js','tests/pilot.cjs','tests/pilot.py','tests/pilot.cjs','src/pilot.js','src/pilot.js','src/pilot.js','tests/pilot.cjs','tests/pilot.py','tests/pilot.py']*20
proof+=['src/windowPlan.js','tests/window_plan.cjs','src/windowPlan.js','tests/window_plan.cjs','src/windowPlan.js','tests/window_plan.cjs','tests/window_plan.cjs','src/windowPlan.js','tests/window_plan.cjs','tests/window_plan.py']*20
proof+=['src/reviewer.js','src/reviewer.js','tests/reviewer.py','src/reviewer.js','tests/reviewer.py','src/projects.css','src/reviewer.js','src/reviewer.js','tests/reviewer.py','tests/reviewer.py']*20
assert len(proof)==last-1500 and all((root.parent/p).is_file() for p in proof)
lines=iter((root/'next.txt').read_text(encoding='utf8').splitlines())
waves,steps,groups=[],[],[]
md=['# БГУ · предложения 1501–7500','',
    'Пункты 1501–1700 проверены на контрольных парах Win386. Для 1701–1720 сопоставлены переходы STEPS и проверена запись Studio. Для 1721–1770 проверены ветви диалога и удаление диапазона. Для 1771–1820 проверены документы, RESTTL и файлы макросов. Для 1821–1860 проверены навигация PLOT, перенос точки останова, остановка и история ошибок. Для 1861–1870 проверена загрузка профилей. Для 1871–1900 проверены единицы, ветви OPTIM и граница STEPS. В 1901–1910 перенесена RESTTL. В 1911–1950 перенесены DOINIT, IMPPAR, AMOIMP и CUMIN. В 1951–1990 проверены OXID1, OXID2, OXITRI и EPI. В 1991–2070 перенесены восемь процедур электрофизики, анализа чувствительности и подгонки. В 2071–2100 проверены PLOTER, EXPFMT и PRIOUT. В 2101–2110 проверен кириллический заголовок через виртуальную очередь. В 2111–2170 сверены масштаб, ориентация, перья, логарифмические подписи, разрывы и обрезка. В 2171–2220 проверены легенда, перенос строк, поля перфорированной бумаги, десятичная точка и знак µ. В 2221–2300 проверены наложение PLOT, очередь, штрихи, координаты HPGL, текстовые поля и отмена задания. В 2301–2500 проведены испытания с ограничениями Windows Job Object. На физическом двухъядерном ПК с 4 ГБ остаются открыты 2309, 2319, 2329, 2339, 2349, 2359, 2369, 2379, 2389, 2399, 2409, 2419, 2429, 2439, 2449, 2459, 2469, 2479, 2489 и 2499. В 2501–2560 реализованы шесть учебных систем МЛЭ. В 2561–2640 добавлены примеси, градиент, δ-слой и сверхрешётка. В 2641–2700 проверены буфер, яма, SOI, ступенчатая поверхность и два изотопа Si. Сопоставление с XRR проверено на синтетических данных. В 2701–2770 проверены семь прекурсоров CVD для Si и Ge и сравнение с синтетическими профилями. В 2771–2900 проверены 13 схем CVD для сплавов, соединений и W. В 2901–3100 проверены парные серии 3C-SiC по 20 факторам с синтетическими измерениями и наложением TEM. Нужна экспериментальная калибровка. В 3101–3300 проверены 20 вариантов баллистического напыления на синтетических измерениях. В 3301–3500 проверены 20 измерителей на размеченных эталонах и сравнение с импортированными матрицами. В 3501–3700 проверены 20 систем ALD на балансе центров, пределе насыщения и синтетических данных QCM. В 3701–3900 проверены паспорта 20 материалов, устойчивость тензора, интерполяция и сравнение двух синтетических источников. В 3901–4100 проверены траектории в 20 системах, баланс дозы и энергии, аналитический предел без рассеяния. Таблица торможения учебная. В 4101–4300 проверены 20 систем отжига, два термоцикла, баланс примеси и подбор по синтетическим сериям. Параметры учебные. В 4301–4500 проверены сечения для 20 процессов травления, измельчение сетки и сравнение с синтетическими координатами SEM. В 4501–4700 проверены 20 учебных структур, баланс зарядов, дифференциальная ёмкость и плоский предел без объёмного заряда. В 4701–4900 проверены 20 одномерных сечений, баланс токов и независимые аналитические серии для однородного профиля при нулевом управлении. В 4901–5100 проверены 20 учебных механизмов деградации, цензурирование, оценки распределений и проверка прогноза по третьей группе на синтетических данных. Для 5101–5300 проверены спектры и фотогенерация 20 учебных структур. Ввод данных монохроматора и расчёт отклонений проверены на контрольных числах. Задачи 5110, 5120 и далее через десять до 5300 ожидают экспериментальных спектров. Для 5301–5500 проверены 20 одномерных эквивалентов, извлечение сети Фостера и баланс энергии. Импорт охлаждения проверен на синтетических данных. Пункты 5310–5500 с шагом 10 ожидают термограмм образцов. Для 5501–5700 проверены 20 безразмерных тестов пространственных операторов с заданным решением, сгущением сетки, сравнением двух предобуславливателей и замерами на x64 и ARM64. Нелинейные и нестационарные задачи проверяются на отдельном шаге с фиксированными коэффициентами. Для 5701–5900 проверены синтетические одномерные выгрузки 20 методик, единицы, калибровка, контрольный фон, гауссов отклик, подгонка, оценка неопределённости и повтор обработки из JSON. Для 5901–6100 проверены 20 учебных обратных задач с одним искомым параметром и одним параметром фона. Проверены градиенты, локальные оценки информации и восстановление на 400 синтетических выборках. Для 6101–6300 проверены 20 скалярных полей на прямоугольных сетках, произвольная плоскость, профиль, курсор, синхронизация, разности, воспроизведение по времени и экспорт. Использованы синтетические данные и проверка показаний по узловой таблице. Для 6301–6500 проверены ограниченные подмножества 20 форматов, импорт примеров, экспорт, повторное чтение и проверки независимыми инструментами. Для 6501–6700 проверены 20 учебных опытов с вариантами, допуском интерполяции и локальными протоколами. Для 6701–6900 реализовано 20 виртуальных приборов с синтетическими отсчётами, проверкой шкалы и журналом. Для 6901–7100 проверены 20 учебных маршрутов, контрольные сечения, расчёт теплового бюджета, выхода годных и паспортов. Для 7101–7300 проверены 20 планов исследований с дополняющей серией, независимыми повторами и расчётом окон процесса. Для 7301–7500 добавлена панель F2 для 20 инструментов. Проверены клавиатурные сценарии, роли и разметка при 1366 × 768. Оставшиеся 60 пунктов требуют испытаний на оборудовании или экспериментальных данных. Каждая тема объединяет десять работ. '
    'Внутри раздела сравниваются разные объекты по общей методике. '
    'Для закрытия пункта приложите проверяемый результат и ссылку на тест, данные или протокол.','']
for title in lines:
    if title.startswith('# '):
        wave=title[2:]
        waves.append(wave)
        md+=['## '+wave,'']
        continue
    topics,actions=next(lines).split('|'),next(lines).split('|')
    assert len(set(topics))==20 and len(set(actions))==10,title
    md+=['### '+title,'']
    groups.append([wave,title,topics,actions])
    for topic in topics:
        md+=['#### '+topic,'']
        for action in actions:
            number=1501+len(steps)
            done=number<=last and number not in pending
            evidence=proof[number-1501]+(' · Review ' if number>=7301 else ' · Window ' if number>=7101 else ' · Pilot ' if number>=6901 else ' · Meter ' if number>=6701 else ' · Lesson ' if number>=6501 else ' · Exchange ' if number>=6301 else ' · Field ' if number>=6101 else ' · Inverse ' if number>=5901 else ' · Lab ' if number>=5701 else ' · FEM ' if number>=5501 else ' · Heat ' if number>=5301 else ' · EQE ' if number>=5101 else ' · Life ' if number>=4901 else ' · SG ' if number>=4701 else ' · Poisson ' if number>=4501 else ' · Etch ' if number>=4301 else ' · Anneal ' if number>=4101 else ' · MC ' if number>=3901 else ' · MAT ' if number>=3701 else ' · ALD ' if number>=3501 else ' · 2D ' if number>=3301 else ' · PVD ' if number>=3101 else ' · SiC ' if number>=2901 else ' · CVD ' if number>=2701 else ' · МЛЭ ' if number>=2501 else ' · ICE ')+str(1501+10*((number-1501)//10)) if done else ''
            steps.append(dict(id=number,wave=wave,section=title,topic=topic,action=f"{topic} · {action}",status='completed' if done else 'proposed',evidence=evidence))
            md.append(f'- [x] {number} {action} · {evidence}' if done else f'- [ ] {number} {action} · [Промежуточная проверка](../docs/verification-073.md#s{number})')
        md.append('')
assert len(waves)==6 and len(groups)==30 and len(steps)==6000
assert len({s['action'] for s in steps})==6000
save('1501-7500.md','\n'.join(md))
save('next.json',json.dumps(steps,ensure_ascii=False,indent=1)+'\n')
data=json.dumps(groups,ensure_ascii=False).replace('<','\\u003c')
save('BSU-7500.html',(root/'next.html').read_text(encoding='utf8').replace('/*DATA*/',data).replace('/*LAST*/',str(last)).replace('/*PENDING*/',json.dumps(sorted(pending))).replace('/*PROOF*/',json.dumps([r['evidence'] for r in steps[:last-1500]],ensure_ascii=False)))
print('BSU 1501–7500,',len(steps),'steps, completed',last-1500-len(pending))
