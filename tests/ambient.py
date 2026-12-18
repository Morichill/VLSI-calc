from sheets_lab import experiment
import math
with experiment('ambient') as calc:
    a=calc()
    assert math.isclose(a['rows'][-1]['O2'],math.exp(-(300-65)/a['tau']))
    assert all(math.isclose(q['O2']+q['N2']+q['Ar']+q['H2O'],1) for q in a['rows'])
    assert .03<a['ps']<.033
    b=calc(recipe='0 0 0 1 50')
    assert math.isclose(b['rows'][0]['H2O'],.5*b['ps']) and b['rows'][0]['J']>0
    calc(bad=True,recipe='0 0.8 0.1 0 0')
print('ambient 711–720 passed')
