from sheets_lab import experiment
import math
with experiment('metalLife') as calc:
    a=calc()
    b=calc(I=-1)
    assert a['JL']>a['blech'] and a['peak']['J']>a['rows'][0]['J']
    assert a['onset'] and a['R']>a['R0'] and math.isclose(a['R'],b['R'])
    assert math.isclose(a['rows'][40]['flux'],-b['rows'][40]['flux'])
    assert a['rows'][0]['P']>0>b['rows'][0]['P']
    assert a['rows'][-1]['void']>0 and b['rows'][0]['void']>0
    assert a['peak']['black']<a['rows'][0]['black']
    c=calc(I=0)
    assert c['R']==c['R0'] and c['onset'] is None and c['peak']['black'] is None
    assert calc(delta=40)['rows'][0]['initial']<0
    calc(bad=True,neck=0)
print('metalLife 1291–1300 passed')
