from sheets_lab import experiment
import math
with experiment('homo') as calc:
    r=calc()
    assert math.isclose(r['thickness'],r['v']*117/1000)
    assert math.isclose(r['fromGas'],1e11*117) and r['dose']>r['fromGas']
    assert r['calls']==251 and r['contrast'][0]['P']>1e19
    b=calc(auto=0,tau=0,D=0)
    assert math.isclose(b['dose'],b['imposed'])
    assert b['rows'][0]['net']>0>b['rows'][-1]['net']
    calc(bad=True,delay=150)
print('homo 771–780 passed')
