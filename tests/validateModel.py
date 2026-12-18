from sheets_lab import experiment
import math
with experiment('validateModel') as calc:
    r=calc()
    assert r['model']['power']==2 and r['criterion'][0]['AIC']<r['criterion'][1]['AIC']
    assert abs(r['dx']-.02)<.002 and r['extrapolated']==4 and 0<r['coverage']<1
    assert all(v['id']==1 for v in r['training']) and all(v['id']==2 for v in r['rows'])
    assert calc(by='temp')['model']==r['model']
    q=calc(data=r['input']['data'].replace('8.52e18','8.52e12'))
    assert q['model']==r['model'] and q['criterion']==r['criterion'] and q['RMSE']>r['RMSE']+1
    calc(bad=True,temp=1070)
print('validateModel 1391–1400 passed')
