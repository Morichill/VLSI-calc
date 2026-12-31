from science import studio
from pypdf import PdfReader
from io import BytesIO
from pathlib import Path
import sys

with studio() as p:
    p.click('#printing')
    p.click('#platePrint')
    assert p.locator('.figurePanel').count()==4
    assert p.locator('.commonLegend').count()==1
    p.click('#pens summary')
    p.wait_for_function("document.querySelectorAll('#penPreview [data-pen]').length>5")
    assert p.evaluate("penPreview('IN;SP3;PU0,0;PD100,100;',.35).includes('data-pen=\\\"3\\\"')")
    p.select_option('#panel0','')
    assert p.inner_text('#penStatus').startswith('#2 ')
    p.select_option('#panel0','0')
    before=p.inner_html('#plateWindow')
    p.set_input_files('#penFile','Icecrem/hpgl.dat')
    p.wait_for_selector('#penPreview svg[data-strokes="393"][data-labels="30"]')
    assert 'hpgl.dat' in p.inner_text('#penStatus')
    assert p.locator('#penPreview [data-pen="3"]').count()==60
    axis=p.locator('#penPreview text').filter(has_text='CONC. IN CM')
    assert axis.get_attribute('transform').startswith('rotate(-90 ')
    p.check('#penPaper')
    assert axis.get_attribute('transform').startswith('rotate(-180 ')
    assert before==p.inner_html('#plateWindow')
    for data,key in [(b'LBunterminated','penError'),(b' '*524289,'penSize')]:
        p.set_input_files('#penFile',dict(name='bad.plt',mimeType='application/octet-stream',buffer=data))
        p.wait_for_function("key=>document.querySelector('#penStatus').textContent===tr(key)",arg=key)
        assert not p.locator('#penPreview svg').count()
    p.click('#penBack')
    assert p.inner_text('#penStatus').startswith('#1 ')
    assert before==p.inner_html('#plateWindow')
    p.click('#pens summary')
    p.fill('#panelW','112')
    p.press('#panelW','Tab')
    assert p.is_disabled('#emitPlate')
    p.fill('#panelW','90')
    p.check('#plateRows')
    assert not p.is_disabled('#emitPlate'),p.inner_text('#plateStatus')
    count=p.locator('.sciencePage').count()
    assert count>20
    p.evaluate('window.print=()=>document.body.dataset.printed="yes"')
    p.click('#emitPlate')
    p.wait_for_function("document.body.dataset.printed==='yes'")
    p.emulate_media(media='print')
    pdf=p.pdf(prefer_css_page_size=True,print_background=True)
    if len(sys.argv)>2:Path(sys.argv[2]).write_bytes(pdf)
    parsed=PdfReader(BytesIO(pdf))
    assert len(parsed.pages)==count,(len(parsed.pages),count)
    first=parsed.pages[0]
    mm=25.4/72
    assert abs(float(first.mediabox.width)*mm-210)<.6
    assert abs(float(first.mediabox.height)*mm-297)<.6
    # Chromium records the SVG viewport as a clip in printer coordinates.
    a=float(first.get_contents().operations[0][0][0])
    windows=[(float(args[2])*a*mm,float(args[3])*a*mm)
             for args,op in first.get_contents().operations if op==b're']
    assert sum(abs(w-90)<.35 and abs(h-82)<.35 for w,h in windows)>=4,windows[:15]
    tag=p.evaluate('result.runLabel')
    for i,page in enumerate(parsed.pages):
        text=page.extract_text().replace(' ','')
        assert tag in text,(i,text[-100:])
        assert ('ELEM' in text if i else '(d)' in text),text[:160]
    assert b'/FontFile2' in pdf or b'/FontFile3' in pdf
    assert b'/Subtype /Image' not in pdf
    print('Plates 0191–0200 passed',count)

