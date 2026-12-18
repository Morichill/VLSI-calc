from sheets_lab import experiment
import math
with experiment('explainFick') as calc:
    r=calc()
    s=r['step']
    assert math.isclose(s['after'],s['before']+s['alpha']*(s['right']-s['left']))
    assert abs(r['rows'][0]['numeric']/r['rows'][0]['exact']-1)<.002
    a=calc(beta=2)
    assert abs(a['rows'][0]['numeric']/a['rows'][0]['exact']-1)>.03
    calc(bad=True,node=3.4)
print('explainFick 1421–1430 passed')
