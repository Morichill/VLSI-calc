"""Offline virtual queue. Dependencies: Playwright, Pillow, pypdf, pdftoppm."""
from pathlib import Path
from io import BytesIO
import json,subprocess,sys
from PIL import Image,ImageChops,ImageFilter
from pypdf import PdfReader
from playwright.sync_api import sync_playwright

out=Path('.analysis/print-title-'+(sys.argv[1] if len(sys.argv)>1 else 'chrome'))
out.mkdir(parents=True,exist_ok=True)
cases=json.loads(Path('tests/print_title.json').read_text(encoding='utf8'))
cases+=json.loads(Path('tests/print_matrix.json').read_text(encoding='utf8'))
fields=json.loads(Path('tests/print_fields.json').read_text(encoding='utf8'))
cases+=fields['jobs']
assert [s[-1] for s in fields['abort']['states']]==[1,1,0,1]
with sync_playwright() as pw:
    browser=pw.chromium.launch(channel=sys.argv[1] if len(sys.argv)>1 else 'chrome')
    p=browser.new_page(viewport={'width':1440,'height':1024},offline=True,device_scale_factor=2)
    p.set_default_timeout(10000)
    p.add_init_script('window.print=()=>{window.queued=true}')
    for case in cases:
        dpi=case['dpi']
        p.goto(Path('ICECREM.html').resolve().as_uri())
        p.wait_for_selector('#canvas svg')
        p.click('#printing')
        p.click('#printData')
        p.click('#previewMask')
        p.click('#winProof')
        matrix='wrap' in case
        key=str(dpi)+('-wrap' if case.get('wrap') else '-cut' if matrix else '')
        if 'fields' in case:
            key+='-fields'
            p.fill('#winSpecimen',case['fields'][0])
            p.fill('#winOperator',case['fields'][1])
        if matrix:
            p.check('#winSample')
            p.check('#winTractor')
            if case['wrap']:p.check('#winWrap')
        else:p.click('#winTest')
        p.fill('#winRows',str(case['rows']))
        p.select_option('#winDpi',str(dpi))
        def download(selector):
            with p.expect_download() as d:p.click(selector)
            return d.value.path().read_bytes()
        if 'fields' in case:
            p.click('#winAbort')
            assert p.is_disabled('#winPrint') and p.is_disabled('#winJob') and p.is_disabled('#winBuffer')
            assert p.locator('.winPhysical').count()==0 and not p.evaluate('!!window.queued')
            p.click('#winAbort')
            assert not p.is_disabled('#winPrint')
        job=json.loads(download('#winJob'))
        assert job['calibration'] and job['pages']==case['pages'],job
        assert job['layout']['stepDots']==case['stepDots']
        raw=download('#winBuffer')
        if matrix:
            assert raw[-81:].rstrip(b'\0').decode('cp1251')=='SiC  0.125 µm'
            assert job['clipped']==int(not case['wrap'])
        elif 'fields' in case:
            assert len(raw)==405 and raw[:13]==b'Sample: Si-17' and raw[81:94]==b'Operator: BSU'
        else:assert len(raw)==243 and raw[:80].rstrip(b'\0').decode('cp1251')==case['title']
        p.set_input_files('#winDiff',{'name':'difference.png','mimeType':'image/png','buffer':p.locator('#winTest').screenshot()})
        p.wait_for_function("document.getElementById('winMap').naturalWidth>0")
        p.select_option('#winZoom','400')
        assert p.locator('#winMap').evaluate('e=>e.style.zoom')=='4'
        assert p.locator('.winPhysical').evaluate('e=>e.style.zoom')=='4'
        p.select_option('#winZoom','100')
        # Remove the screen-only ruler before comparing glyphs.
        p.add_style_tag(content='#winPreview{max-height:none;overflow:visible}.winBoundary{outline:none!important}#dialog{max-height:none;overflow:visible}')
        shot=p.locator('.winPhysical').screenshot()
        (out/f'{key}-screen.png').write_bytes(shot)
        p.locator('#winPrint').evaluate('e=>e.click()')
        assert p.evaluate('window.queued')
        pdf=out/f'{key}.pdf'
        p.pdf(path=str(pdf),prefer_css_page_size=True)
        doc=PdfReader(str(pdf))
        assert len(doc.pages)==1
        text=doc.pages[0].extract_text()
        if matrix:
            assert '0.001' in text and '1.000E+15' in text and 'µm' in text,text
            assert ('81 END' in text)==case['wrap'],text
        else:assert case['title'] in text,text
        if 'fields' in case:assert all(label in text for label in case['fields'])
        width=241.3 if matrix else 210
        right=int(width*192/25.4)-8
        assert abs(float(doc.pages[0].mediabox.width)*25.4/72-width)<.5
        subprocess.run(['pdftoppm','-singlefile','-r','192','-png',str(pdf),str(out/f'{key}-pdf')],check=True)
        def mask(im):
            # Compare the printed area only, excluding the page outline.
            ink=im.convert('L').crop((0,0,right,440)).point(lambda x:255 if x<160 else 0)
            ink.paste(0,(0,0,right,80))
            return ink
        screen=mask(Image.open(BytesIO(shot)))
        paper=mask(Image.open(out/f'{key}-pdf.png'))
        tol=int(job['toleranceMm']*192/25.4)
        def excess(a,b):return ImageChops.subtract(a,b.filter(ImageFilter.MaxFilter(2*tol+1)))
        diff=ImageChops.lighter(excess(screen,paper),excess(paper,screen))
        diff.save(out/f'{key}-diff.png')
        # Record positions of all lines in mm from the physical page.
        positions=[]
        for x,y,label in case['pages'][0]:
            top=round(job['layout']['margin']*192/25.4+y*192/dpi)
            bottom=top+round(case['stepDots']*192/dpi)
            boxes=[im.crop((0,top,right,bottom)).getbbox() for im in (screen,paper)]
            assert all(boxes),(label,boxes)
            delta=max(abs(a-b) for a,b in zip(*boxes))*25.4/192
            positions.append(dict(text=label,boxesPx=boxes,maxOffsetMm=round(delta,3)))
        job['comparison']=positions
        (out/f'{key}.json').write_text(json.dumps(job,ensure_ascii=False,indent=2),encoding='utf8')
        print(key,[r['maxOffsetMm'] for r in positions],diff.getbbox())
        assert diff.getbbox() is None and max(r['maxOffsetMm'] for r in positions)<=job['toleranceMm']
    browser.close()
