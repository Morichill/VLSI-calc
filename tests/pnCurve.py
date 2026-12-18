from sheets_lab import experiment
import math
with experiment('pnCurve') as calc:
    a=calc()
    assert math.isclose(a['fit']['Is'],1e-13) and math.isclose(a['fit']['n'],1.3)
    assert all(math.isclose(t['NA'],a['Ne']) and math.isclose(t['W'],t['Wp']+t['Wn']) for t in a['rows'])
    assert a['rows'][0]['NG']<a['rows'][-1]['NG']
    data='\n'.join(f'{v} {2e-11*math.expm1(v/(1.7*300*8.617333262e-5))}' for v in [.1,.23,.32])
    r=calc(source='text',data=data)
    assert math.isclose(r['xj'],.35) and math.isclose(r['gradient'],1e21)
    assert math.isclose(r['fit']['n'],1.7) and math.isclose(r['fit']['Is'],2e-11)
    calc(bad=True,source='route')
    calc(bad=True,source='text',data='0.1 -1')
print('pnCurve 1111–1120 passed')
