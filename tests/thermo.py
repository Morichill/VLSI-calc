from science import studio
import math,json
with studio() as p:
    p.click('#chemLab')
    p.click('#thermoLab')
    def calc():
        with p.expect_download() as dl:p.click('#thSave')
        return json.loads(dl.value.path().read_text())
    a=calc()
    p.fill('#thT','950')
    b=calc()
    for r in (a,b):
        x=1/(1+math.exp(-r['lnK']/2))
        assert abs(x-r['best']['extent'])<1e-10
        assert r['initialG']>r['best']['total']
        assert abs(r['best']['slope'])<1e-9
        assert abs(r['dG0']-r['dH']+r['T']*r['dS']/1000)<1e-10
        assert len(r['curve'])==61
    assert a['best']['extent']>b['best']['extent'] and 1.8<a['lnK']<2.6
    p.fill('#th0a','2')
    c=calc()
    assert abs(c['dG']-b['dG']+8.314462618e-3*950*math.log(2))<1e-8
    p.fill('#thT','1010')
    assert p.is_disabled('#thSave')
    p.click('#thermoManual')
    p.fill('#thEquation','Si + O2 -> SiO2')
    p.click('#thermoBuild')
    for i,(h,s,cp,phase) in enumerate([(0,19,20,'s'),(0,205,30,'g'),(-910,42,45,'s')]):
        p.select_option(f'#th{i}phase',phase)
        for key,v in zip(['H','S','Cp'],[h,s,cp]):p.fill(f'#th{i}'+key,str(v))
    manual=calc()
    assert abs(manual['best']['extent']-1)<1e-8
    assert math.isclose(manual['dH'],-910-5*(1010-298.15)/1000)
print('Thermodynamics 0421–0430 passed',a['best']['extent'],b['best']['extent'])
