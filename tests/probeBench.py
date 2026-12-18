from sheets_lab import experiment
import math
with experiment('probeBench') as calc:
    r=calc()
    assert r==calc() and r['synthetic'] and r['rows'][-1]['compliance']
    a=calc(fault='open')
    assert a['truth']==r['truth'] and max(a['readings'])<1
    b=calc(fault='bad',noise=0,bits=8)
    assert b['gain']<r['gain'] and b['lsb']>r['lsb']
    assert calc(f=1e6)['truth'][-1]>r['truth'][-1]
    calc(bad=True,hi='B')
print('probeBench 1441–1450 passed')
