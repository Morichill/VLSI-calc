"""Independent rectangular instrument responses. No acquired observations."""
import json
import subprocess
import sys
from pathlib import Path
from scipy.integrate import quad
from verify_physics import heat, optics

cases=json.loads(subprocess.check_output(['node','tests/instrument.cjs','--dump']))
refs=[]
summary=[]
for case in cases:
    task,p,values,raw=(case[k] for k in ('id','input','values','raw'))
    if task<5310:
        width=p['band']
        ref=[]
        for nm,_ in values:
            # Adaptive Gauss-Kronrod on the independent boundary-value solver.
            x,error=quad(lambda f:optics(p,nm+f*width)['EQE'],-.5,.5,epsabs=1e-11,epsrel=1e-11)
            assert error<1e-9
            ref.append(x)
        delta=max(abs(x-v) for x,(_,v) in zip(ref,values,strict=True))
        effect=max(abs(x-v) for x,v in zip(ref,raw,strict=True))
    else:
        width=p['exposure']
        ref=heat(p)['tau']
        delta=abs(values/ref-1)
        effect=abs(ref/raw-1)
    assert delta<1e-8,(task,width,delta)
    summary.append((task,width,delta,effect))
    refs.append(dict(id=task,expected=ref))
assert len(refs)==80
path=Path('tests/instrument_reference.json')
if '--write' in sys.argv:
    path.write_bytes((json.dumps(refs,indent=1,allow_nan=False)+'\n').encode())
else:
    import numpy as np
    for a,b in zip(refs,json.loads(path.read_bytes()),strict=True):
        assert a['id']==b['id']
        np.testing.assert_allclose(a['expected'],b['expected'],atol=1e-12,rtol=1e-8)
lines=['# Отклик приборов · 0.74.0','',
       'Сопоставление численных методов для 40 учебных образцов. Измерения не использованы. '
       'Каждая строка относится к отдельной настройке прибора. Эффект — отличие независимого решения с учётом прибора от исходной модели Studio без усреднения.','',
       'Для повтора используйте `python tools/instrument_study.py` с NumPy, SciPy и Node.js. Проверка по сохранённым значениям — `node tests/instrument.cjs`.','']
for light in [True,False]:
    items=[s for s in summary if (s[0]<5310)==light]
    print('EQE' if light else 'tau','max error',max(s[2] for s in items),'max effect',max(items,key=lambda a:a[3]))
    lines+=['## '+('Спектр' if light else 'Охлаждение'),'',
            ('Прямоугольная полоса 1 и 5 нм при постоянном потоке фотонов. Максимум абсолютной разности EQE на 20, 50 и 80% диапазона. Независимый расчёт использует интегрирование Гаусса — Кронрода по решениям системы граничных условий.'
             if light else 'Прямоугольная экспозиция 0,1% и 5% времени паузы. Сравнение τ в относительных долях. Для независимого расчёта усреднена матричная экспонента на интервале от открытия до закрытия затвора.'),
            '', '| Пункт | '+('Полоса, нм' if light else 'Экспозиция, мкс')+' | Расхождение методов | Эффект |','|---|---:|---:|---:|']
    lines.extend(f'| {i} | {w:.7g} | {e:.5e} | {d:.5e} |' for i,w,e,d in items)
    lines.append('')
Path('docs/instruments-074.md').write_bytes(('\n'.join(lines)).encode())
