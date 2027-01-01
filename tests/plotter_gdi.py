"""Use the live offline worker, Win386 screen preview and Chromium PDF output."""
from io import BytesIO
import json
from pathlib import Path

from pypdf import PdfReader
from science import studio


def export(page):
    with page.expect_download() as request:
        page.click('#vecExport')
    return json.loads(request.value.path().read_bytes())


def open_sheet(page):
    page.click('#printing')
    page.click('#vecOpen')
    page.select_option('#vecSource', 'gdi')


with studio() as p:
    p.set_default_timeout(30000)
    p.wait_for_function('!worker && current && current.gdi && current.hpgl')
    p.evaluate('window.print=()=>window.queued=true')
    expected = p.evaluate('''() => ({
        strokes: current.gdi.ops.split('L').length-1,
        labels: current.gdi.labels, number: current.i+1
    })''')
    for locale, title in [('ru', 'экран Win386'), ('en', 'Win386 screen'), ('zh', 'Win386 屏幕')]:
        p.select_option('#lang', locale)
        open_sheet(p)
        assert title in p.locator('#vecSource option[value=gdi]').inner_text()
        assert 'GDI' in p.inner_text('#vecHint')
        assert p.locator('#vecPreview path').count() == expected['strokes']
        assert p.locator('#vecPreview text').all_text_contents() == expected['labels']
        assert p.is_visible('#vecMode') and p.is_enabled('#vecMode')
        for field in ('vecOverlay', 'vecPen', 'vecHP', 'vecDash', 'vecLegend', 'vecPLT'):
            assert p.is_disabled('#'+field) and not p.is_visible('#'+field)
        if locale != 'zh':
            p.click('#close')
    axis = p.locator('#vecPreview text').filter(has_text='CONC. IN CM')
    assert axis.get_attribute('transform').endswith('rotate(-90)')
    paths = p.locator('#vecPreview path')
    colours = 'paths=>new Set(paths.map(p=>p.getAttribute("stroke"))).size'
    assert paths.evaluate_all(colours) > 1
    p.check('#vecScreenMono')
    assert paths.evaluate_all(colours) == 1
    p.uncheck('#vecScreenMono')
    assert paths.evaluate_all(colours) > 1
    for width, height in ((390, 760), (1024, 680), (1440, 920)):
        p.set_viewport_size(dict(width=width, height=height))
        p.select_option('#vecZoom', 'page')
        assert p.locator('#dialog').evaluate('el=>el.scrollWidth===el.clientWidth')
        assert p.locator('#vecPreview').evaluate('''el=>
            el.scrollHeight===el.clientHeight && el.scrollWidth===el.clientWidth''')
        p.select_option('#vecZoom', 'width')
        assert p.locator('#vecPreview').evaluate('el=>el.scrollWidth===el.clientWidth')
    p.select_option('#vecZoom', 'page')
    p.select_option('#vecSize', 'A4')
    p.select_option('#vecDir', 'portrait')
    p.select_option('#vecMode', 'screen')
    p.select_option('#vecDpi', '300')
    p.fill('#vecMargin', '12')
    report = export(p)
    assert report['source'] == 'gdi'
    assert report['settings']['primary'] == expected['number']
    assert report['settings']['secondary'] is None
    assert not report['settings']['hpgl'] and not report['settings']['dashed']
    assert not report['settings']['gray']
    job = report['job']
    assert job['mode'] == 'screen' and job['pen'] == 1
    assert job['viewport'][1] == ['SETWINDOWEXT', 1, 1900, 2500]
    assert job['sheet'][2] == ['SETWINDOWEXT', 2, 2000, -2600]
    assert job['sheet'][-1][:4] == ['CREATEFONTINDIRECT', 70, 16, 2700]
    assert job['primitives'][-2:] == [['SELECTOBJECT', 1, 7], ['SELECTOBJECT', 2, 7]]
    for dc in (1, 2):
        labels = [r[4] for r in job['primitives'] if r[:2] == ['TEXTOUT', dc]]
        assert labels == expected['labels']
    p.select_option('#vecSource', 'plot')
    p.select_option('#vecPen', '4')
    p.check('#vecHP')
    p.select_option('#vecSource', 'gdi')
    p.select_option('#vecMode', 'fit')
    p.select_option('#vecDpi', '600')
    p.select_option('#vecDir', 'landscape')
    p.fill('#vecMargin', '31')
    assert p.is_disabled('#vecPrint') and p.is_disabled('#vecExport')
    assert not p.locator('#vecPreview svg').count()
    p.fill('#vecMargin', '18')
    fit = export(p)['job']
    assert fit['sx'] == fit['sy'] and fit['primitives'] == job['primitives']
    assert fit['sheet'] == job['sheet'] and fit['pen'] == 1
    p.click('#vecPrint')
    assert p.evaluate('window.queued')
    p.emulate_media(media='print')
    raw = p.pdf(prefer_css_page_size=True, print_background=True)
    document = PdfReader(BytesIO(raw))
    assert len(document.pages) == 1
    page = document.pages[0]
    assert abs(float(page.mediabox.width)*25.4/72-297) < .6
    assert b'/Subtype /Image' not in raw
    text = ''.join(page.extract_text().split())
    for word in ('Example8', 'PHOSPHORUS', 'DEPTHINUM', 'CONC.INCM'):
        assert word in text, text[:400]
    print('Win386 display and export DCs, three locales and A4 landscape PDF passed',
          expected['strokes'], len(expected['labels']))
    p.emulate_media(media='screen')
    p.evaluate("document.body.classList.remove('printSheet')")
    p.evaluate('delete current.hpgl')
    open_sheet(p)
    assert p.is_enabled('#vecPrint') and p.is_enabled('#vecExport')
    assert not p.locator('#vecSource option[value=plotter]').count()
    p.click('#close')
    p.evaluate('current.gdi={overflow:true}')
    open_sheet(p)
    assert p.is_disabled('#vecPrint') and p.is_disabled('#vecExport')
    assert not p.locator('#vecPreview svg').count()
    p.select_option('#vecSource', 'plot')
    assert p.is_enabled('#vecPrint') and p.locator('#vecPreview svg').count()
    p.click('#close')
    p.evaluate('delete current.gdi')
    p.click('#printing')
    p.click('#vecOpen')
    assert not p.locator('#vecSource option[value=gdi]').count()
    print('Paper-independent, oversized and missing SCREEN results handled')
    p.click('#close')
    p.click('#code')
    p.fill('#editor', Path(__file__).with_name('plotter_carriers.ice').read_text())
    p.click('#run')
    p.wait_for_function('!worker && current?.gdi?.labels.some(text=>text.trim()==="HOLES")')
    open_sheet(p)
    assert 'B/W-T=TRUE' in p.inner_text('#vecHint')
    job = export(p)['job']
    assert job['screen']['unmappedPens'] == [8, 9]
    assert ['SELECTOBJECT', 1, 70] in job['primitives']
    assert ['SELECTOBJECT', 2, 16] in job['primitives']
    print('Six dopants, total and both carrier curves preserve the Win386 pen diagnostics')
