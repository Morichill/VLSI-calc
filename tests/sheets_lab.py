from science import studio
from contextlib import contextmanager
import json

@contextmanager
def experiment(name):
    with studio() as p:
        p.click('#chemLab' if name in ('oxide','kinetic','grains','domains','xrd') else '#implants' if name in 'beam ranges pearson target tilt channels bca damage erosion pulses'.split() else '#course' if p.evaluate('name => Object.hasOwn(courseSheets,name+"Lab")',name) else '#research' if p.evaluate('name => Object.hasOwn(researchSheets,name+"Lab")',name) else '#nano' if p.evaluate('name => Object.hasOwn(nanoSheets,name+"Lab")',name) else '#devices' if p.evaluate('name => Object.hasOwn(deviceSheets,name+"Lab")',name) else '#devicePhysics' if p.evaluate('name => Object.hasOwn(physicsSheets,name+"Lab")',name) else '#lithography' if p.evaluate('name => Object.hasOwn(lithoSheets,name+"Lab")',name) else '#coatings' if p.evaluate('name => Object.hasOwn(coatingSheets,name+"Lab")',name) else '#transport')
        p.click('#'+name+'Lab')
        def calculate(bad=False,**kwargs):
            for key,value in kwargs.items():
                loc=p.locator('#'+name+'_'+key)
                if loc.evaluate('e=>e.tagName')=='SELECT':loc.select_option(str(value))
                else:loc.fill(str(value))
            p.click('#sheetRun')
            if bad:
                assert p.is_disabled('#sheetJSON') and p.inner_text('#sheetError')
                return
            assert p.is_enabled('#sheetJSON'),p.inner_text('#sheetError')
            assert p.locator('#sheetResult svg').count()
            with p.expect_download() as dl:p.click('#sheetJSON')
            return json.loads(dl.value.path().read_text(encoding='utf8'))
        yield calculate
