from sheets_lab import experiment
import math
with experiment('simsSrp') as calc:
    a=calc(blur=0)['rows']
    assert a[2]['matrix'] and a[3]['x']==125 and a[0]['SIMS']==1e18
    assert math.isclose(a[0]['SRP'],20) and math.isclose(a[0]['sigma'],20.1)
    assert calc(blur=50)['rows'][0]['chemical']<a[0]['chemical']
    r=calc(anchor=90,blank=10)
    assert r['rows'][0]['sigma'] is None and r['rows'][-1]['belowBlank']
    calc(bad=True,cal='10 100\n30 10')
print('simsSrp 1311–1320 passed')
