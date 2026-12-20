"""Capture the README figures from the offline UI. Run after tools/build.py."""
from pathlib import Path
from science import studio

folder=Path('docs/images')
folder.mkdir(parents=True,exist_ok=True)
with studio() as p:
    p.set_viewport_size({'width':1440,'height':1080})
    p.select_option('#lang','ru')
    for menu,name,output in [
        ('implants','ionFlight','implant'),
        ('transport','annealSeries','anneal'),
        ('lithography','etchFront','etch'),
        ('devicePhysics','electroMap','potential')
    ]:
        p.click('#'+menu)
        p.click('#'+name+'Lab')
        if name=='electroMap':
            p.select_option('#electroMap_pair','16')
        if name=='ionFlight':
            p.fill('#ionFlight_N','1024')
        if name=='annealSeries':
            p.fill('#annealSeries_limit','1e22')
            p.fill('#annealSeries_center','.2')
            p.fill('#annealSeries_L','.45')
            p.fill('#annealSeries_levels','1')
            p.fill('#annealSeries_hold','2')
            p.fill('#annealSeries_up','120')
            p.fill('#annealSeries_down','120')
        if name=='etchFront':
            p.select_option('#etchFront_pair','6')
            for k,v in {'v':10,'t':20,'load':0,'delivery':0}.items():
                p.fill('#etchFront_'+k,str(v))
            p.fill('#etchFront_sem','0,-700,700\n120,-660,660\n200,-500,500')
        p.click('#sheetRun')
        assert p.is_enabled('#sheetJSON'),p.inner_text('#sheetError')
        chart=p.locator('#sheetResult svg').first
        chart.evaluate("e=>e.scrollIntoView({block:'center'})")
        p.mouse.move(10,10)
        chart.screenshot(path=folder/(output+'.png'))
        print(output,p.locator('#sheetResult').inner_text()[:120])
        p.click('#close')
