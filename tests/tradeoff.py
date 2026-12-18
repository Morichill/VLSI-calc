from sheets_lab import experiment
import math
with experiment('tradeoff') as calc:
    r=calc()
    assert r['n']>3 and r['violations'] and r==calc()
    for v in r['rows']:
        if v['eligible']:
            assert v['T']<=1080 and v['B']<=50000 and v['rank']==1
            assert not any(u['Xj']>v['Xj'] and u['Rs']<v['Rs'] and u['B']<v['B'] for u in r['rows'] if not u['violation'])
    assert 'OXIDIZE' in r['route'] and calc(choice=2)['route']!=r['route']
    assert calc(j='range',thermal=1)['route'] is None
    calc(bad=True,gen=1.5)
print('tradeoff 1361–1370 passed')
