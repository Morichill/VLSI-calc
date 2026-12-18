from sheets_lab import experiment
import math
with experiment('furnace') as calc:
    a=calc()
    assert max(q['Si'] for q in a['rows'])<1300
    b=calc(mode='table',recipe='0 1200\n60 1200',sensors='0 1190 1210\n60 1195 1205')
    assert b['rows'][300]['T1']==1192.5
    assert math.isclose(b['budget']['B'],60*.76*math.exp(-3.46/(8.617333262e-5*1200)))
    calc(bad=True,recipe='0 1200\n0 1400')
    c=calc(mode='ramp',hold=0,smooth=0,tc=0,wafer=0)
    assert all(q['Si']==q['target'] for q in c['rows'])
print('furnace 701–710 passed')
