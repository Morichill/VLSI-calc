"""Offline virtual printer. Measure the actual raster and the SVG anchors."""
from pathlib import Path
from io import BytesIO
import json,subprocess,sys
from PIL import Image,ImageChops,ImageFilter
from pypdf import PdfReader
from playwright.sync_api import sync_playwright

out=Path('.analysis/vector-'+(sys.argv[1] if len(sys.argv)>1 else 'chrome'))
out.mkdir(parents=True,exist_ok=True)
traces=json.loads(Path('tests/vector_gdi.json').read_text())
with sync_playwright() as pw:
    b=pw.chromium.launch(channel=sys.argv[1] if len(sys.argv)>1 else 'chrome')
    p=b.new_page(offline=True,viewport={'width':1440,'height':1500},device_scale_factor=2)
    p.set_default_timeout(10000)
    p.add_init_script("window.print=()=>window.queued=true")
    errors=[]
    p.on('pageerror',lambda e:print(e) or errors.append(str(e)))
    for trace in traces['captures']+[dict(t,pair=True) for t in traces['captures'][:3]]:
        dpi=trace['dpi']
        orientation='landscape' if trace['landscape'] else 'portrait'
        pair=trace.get('pair',False)
        key=f'{orientation}-{dpi}'+('-overlay' if pair else '')
        p.goto(Path('ICECREM.html').resolve().as_uri())
        p.wait_for_selector('#canvas svg')
        p.click('#printing')
        p.click('#vecOpen')
        assert p.locator('#vecPreview path').count()>4
        p.select_option('#vecSource','pair' if pair else 'test')
        if pair:
            count=p.locator('#vecPreview path').count()
            p.check('#vecDash')
            p.check('#vecHP')
            with p.expect_download() as plt:p.click('#vecPLT')
            content=plt.value.path().read_bytes()
            assert b'PD 7661, 9644;' in content and b'LBA B' in content
            assert p.locator('#vecPreview path').count()>count
        p.select_option('#vecDir',orientation)
        p.select_option('#vecDpi',str(dpi))
        p.select_option('#vecMode','screen')
        def record():
            with p.expect_download() as dl:p.click('#vecExport')
            return json.loads(dl.value.path().read_text(encoding='utf8'))
        p.select_option('#vecLegend','native')
        assert record()['settings']['legend']=='native'
        screen=record()['job']
        assert screen['viewport']==trace['viewport'] and screen['sx']!=screen['sy']
        p.select_option('#vecLegend','outside')
        p.select_option('#vecMode','fit')
        p.select_option('#vecPen','0')
        assert record()['job']['thickness']==25.4/dpi
        p.select_option('#vecZoom','400')
        assert p.locator('.vectorPage').evaluate('e=>e.style.zoom')=='4'
        p.select_option('#vecZoom','100')
        # The hairline case is printed at 96 DPI. Higher resolutions
        # test the original one-unit pen and the two-unit override.
        p.select_option('#vecPen',{96:'0',300:'1',600:'2'}[dpi])
        report=record()
        job=report['job']
        assert job['sx']==job['sy']
        width,height=job['width'],job['height']
        assert (width>height)==trace['landscape']
        p.add_style_tag(content='#vecPreview{overflow:visible;max-height:none}#dialog{max-height:none;overflow:visible}#vecPreview rect{visibility:hidden}.vectorPage{box-shadow:none!important}')
        p.evaluate('document.fonts.ready')
        shot=p.locator('.vectorPage').screenshot()
        (out/f'{key}-screen.png').write_bytes(shot)
        p.locator('#vecPrint').evaluate('e=>e.click()')
        assert p.evaluate('window.queued')
        pdf=out/f'{key}.pdf'
        p.pdf(path=str(pdf),prefer_css_page_size=True)
        doc=PdfReader(str(pdf))
        assert len(doc.pages)==1,(key,len(doc.pages))
        page=doc.pages[0]
        text=page.extract_text()
        assert all(s in text for s in (['A B','B B'] if pair else ['BORON','ALUMINIUM'])) and 'ICECREM' in text and all(str(j) in text for j in range(14,19)),text
        assert max(abs(float(v)*25.4/72-target) for v,target in zip((page.mediabox.width,page.mediabox.height),(width,height)))<.6
        subprocess.run(['pdftoppm','-singlefile','-r','192','-png',str(pdf),str(out/f'{key}-pdf')],check=True)
        scale=192/25.4
        crop=(60,60,round(width*scale)-60,round(height*scale)-60)
        def mask(im):return im.convert('L').crop(crop).point(lambda x:255 if x<205 else 0)
        a=mask(Image.open(BytesIO(shot)))
        c=mask(Image.open(out/f'{key}-pdf.png'))
        radius=int(report['toleranceMm']*scale)
        def excess(a,b):return ImageChops.subtract(a,b.filter(ImageFilter.MaxFilter(2*radius+1)))
        diff=ImageChops.lighter(excess(a,c),excess(c,a))
        diff.save(out/f'{key}-diff.png')
        boxes=[a.getbbox(),c.getbbox()]
        deviation=max(abs(x-y) for x,y in zip(*boxes))/scale
        report['comparison']=dict(rasterDpi=192,boxes=boxes,offsetMm=deviation,outside=diff.getbbox())
        (out/f'{key}.json').write_text(json.dumps(report,indent=2),encoding='utf8')
        print(key,boxes,round(deviation,3),diff.getbbox(),flush=True)
        assert deviation<=report['toleranceMm'] and diff.getbbox() is None
    assert not errors,errors
    b.close()
