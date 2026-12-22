"""Check collated page ranges against the original TextOut and offline PDFs."""
from pathlib import Path
import json, subprocess, sys
from PIL import Image, ImageChops, ImageFilter
from playwright.sync_api import sync_playwright
from pypdf import PdfReader

channel=sys.argv[1] if len(sys.argv)>1 else 'chrome'
out=Path('.analysis/print-queue-'+channel)
out.mkdir(exist_ok=True,parents=True)
cases=json.loads(Path('tests/print_queue.json').read_text())
with sync_playwright() as pw:
    b=pw.chromium.launch(channel=channel)
    p=b.new_page(offline=True,viewport={'width':1440,'height':2200},device_scale_factor=2)
    p.set_default_timeout(10000)
    p.add_init_script("window.print=()=>window.queued=true")
    def download(id):
        with p.expect_download() as dl:p.click(id)
        return dl.value.path().read_bytes()
    for case in cases:
        if case['n']!=17:continue
        dpi=case['dpi']
        p.goto(Path('ICECREM.html').resolve().as_uri())
        p.wait_for_selector('#canvas svg')
        for id in ['printing','printData','previewMask','winProof','winQueueTest']:p.click('#'+id)
        p.select_option('#winDpi',str(dpi))
        assert json.loads(download('#winJob'))['pages']==case['pages']
        p.fill('#winFirst','2')
        p.fill('#winCopies','0')
        assert p.is_disabled('#winPrint')
        p.fill('#winCopies','2')
        p.check('#winActual')
        job=json.loads(download('#winJob'))
        assert job['simulation']['calls'].count('STARTPAGE')==5
        p.locator('details:has(#winStatus) summary').click()
        p.select_option('#winStatus','abort')
        assert 'ABORTDOC' in p.inner_text('#winTrace')
        p.select_option('#winStatus','lock')
        assert 'Not enough memory' in p.inner_text('#winTrace')
        p.select_option('#winStatus','ok')
        p.locator('details:has(#winStatus) summary').click()
        assert job['declared']==2 and job['total']==3
        assert job['order']==[dict(number=i,copy=c,rows=8 if i==2 else 1) for c in [1,2] for i in [2,3]]
        assert len(download('#winBuffer'))==81*17
        assert download('#winSave').count(b'\x0c')==3
        p.select_option('#winZoom','400')
        assert p.locator('.winPhysical').last.evaluate('e=>e.style.zoom')=='4'
        p.select_option('#winZoom','100')
        p.add_style_tag(content='#winPreview{max-height:none;overflow:visible}.winBoundary{outline:none!important}#dialog{max-height:none;overflow:visible}')
        for i in range(4):
            p.locator('.winPhysical').evaluate_all("(pages,i)=>pages.forEach((e,j)=>e.hidden=j!==i)",i)
            p.locator('.winPhysical').nth(i).screenshot(path=str(out/f'{dpi}-{i+1}-screen.png'))
        p.locator('#winPrint').evaluate('e=>e.click()')
        assert p.evaluate('window.queued')
        pdf=out/f'{dpi}.pdf'
        p.pdf(path=str(pdf),prefer_css_page_size=True)
        pages=PdfReader(str(pdf)).pages
        assert len(pages)==4,len(pages)
        subprocess.run(['pdftoppm','-r','192','-png',str(pdf),str(out/f'{dpi}')],check=True)
        radius=int(job['toleranceMm']*192/25.4)
        def mask(path):
            return Image.open(path).convert('L').crop((40,40,1540,2210)).point(lambda x:255 if x<160 else 0)
        def excess(a,b):return ImageChops.subtract(a,b.filter(ImageFilter.MaxFilter(2*radius+1)))
        for i,(page,row) in enumerate(zip(pages,job['order']),1):
            text=' '.join(page.extract_text().split())
            assert f"[{row['copy']}/2]" in text and f"Page {row['number']} of 3" in text,text
            assert text.count('PLOT')==row['rows'] and 'PLOT 01' not in text,text
            assert all(' '.join(t.split()) in text for _,_,t in case['pages'][row['number']-1][1:])
            screen=mask(out/f'{dpi}-{i}-screen.png')
            paper=mask(out/f'{dpi}-{i}.png')
            diff=ImageChops.lighter(excess(screen,paper),excess(paper,screen))
            diff.save(out/f'{dpi}-{i}-diff.png')
            row['offsetMm']=max(abs(x-y) for x,y in zip(screen.getbbox(),paper.getbbox()))*25.4/192
            print(dpi,i,round(row['offsetMm'],3),diff.getbbox(),flush=True)
            assert not diff.getbbox() and row['offsetMm']<=job['toleranceMm']
        (out/f'{dpi}.json').write_text(json.dumps(job,indent=2))
    b.close()
