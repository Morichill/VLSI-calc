"""Cross-check the three UI grids, and separate solver differences from mesh sensitivity."""
import json
import subprocess
from pathlib import Path
from verify_physics import heat, optics

def study():
    groups=json.loads(subprocess.check_output(['node','tests/physics_cases.cjs','--grids']))
    assert len(groups)==3 and all(len(g)==40 for g in groups)
    rows=[]
    for trio in zip(*groups,strict=True):
        task=trio[0]['id']
        light=task<5310
        errors=[]
        values=[]
        for factor,case in zip((1,2,4),trio,strict=True):
            p=case['input']
            assert case['id']==task and int(p['refine'])==factor
            if light:
                assert p['cells']==40*factor and len(case['values'])==9
                values.append([a['EQE'] for a in case['values']])
                for a in case['values']:
                    b=optics(p,a['nm'])
                    errors.extend(abs(a[k]-v) for k,v in b.items())
            else:
                a=case['values']
                b=heat(p)
                values.append([a['tau']])
                errors.extend(abs(a[k]/v-1) for k,v in b.items())
        assert all(e<1e-8 for e in errors),(task,max(errors))
        def gap(a,b):
            return max(abs(x-y)/(1 if light else abs(y)) for x,y in zip(a,b,strict=True))
        reference=([optics(p,a['nm'],continuous=True)['EQE'] for a in case['values']] if light
                   else [heat(dict(p,refine=8))['tau']])
        fine=gap(values[2],reference)
        assert fine<gap(values[0],reference),(task,fine)
        rows.append((task,max(errors),gap(*values[:2]),gap(*values[1:]),gap(values[0],values[2]),fine))
    return rows

if __name__=='__main__':
    rows=study()
    text=['# Чувствительность к сетке · версия 0.73.0','',
          'Расчётные примеры. Измерения монохроматора и термограммы для этих структур отсутствуют.',
          'Запуск из корня проекта с NumPy, SciPy и Node.js — `python tools/grid_study.py`.','',
          'В столбце «Решатели» указан максимум расхождения с независимым расчётом на той же сетке по всем трём разрешениям. Остальные столбцы сравнивают результаты Studio между сетками. Сетка 4× используется для сравнения и сама имеет погрешность.','']
    for light in [True,False]:
        subset=[r for r in rows if (r[0]<5310)==light]
        text+=[('## Монохроматор · 20 структур' if light else '## Охлаждение · 20 приборов'),'',
               ('На девяти длинах волн проверены R, T, поглощение активного слоя и EQE по граничным условиям полей. Изменение EQE дано в абсолютных долях, максимум по спектру. Число ячеек оптики и сбора — 97/40, 194/80 и 388/160. Ориентир — интегрирование потока энергии с экспоненциальной функцией сбора по частям без разбиения активного слоя.'
                if light else 'Проверены Rθ, максимум температуры, начальный средний перегрев и τ по матричной экспоненте. Изменение τ дано в относительных долях от результата на более мелкой сетке. Число ячеек — 16, 32 и 64. Ориентир — отдельный расчёт со 128 ячейками.'),
               '', '| Пункт | Решатели | 1× → 2× | 2× → 4× | 1× → 4× | 4× → ориентир |','|---|---:|---:|---:|---:|---:|']
        for task,*diff in subset:
            text.append(f'| {task} | '+' | '.join(f'{v:.5e}' for v in diff)+' |')
        text.append('')
        print('EQE' if light else 'tau', 'largest mesh change',max(subset,key=lambda r:r[4]),
              'solver error',max(r[1] for r in subset),'nondecreasing',[r[0] for r in subset if r[3]>=r[2]])
    Path('docs/grid-073.md').write_bytes(('\n'.join(text)).encode())
