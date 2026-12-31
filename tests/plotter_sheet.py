"""Verify the original ICECREM plotter source through the offline UI and Chromium PDF."""
from io import BytesIO
import json

from pypdf import PdfReader
from science import studio


def download(page, selector):
    with page.expect_download() as request:
        page.click(selector)
    return request.value.path().read_bytes()


with studio() as p:
    p.set_default_timeout(30000)
    p.wait_for_function('!worker && current && current.hpgl')
    p.evaluate('window.print=()=>window.queued=true')
    for locale, title in [('ru', 'исходный лист'), ('en', 'original sheet'), ('zh', '原始图纸')]:
        p.select_option('#lang', locale)
        p.click('#printing')
        p.click('#vecOpen')
        assert title in p.locator('#vecSource option[value=plotter]').text_content()
        assert title in p.inner_text('#vecHint')
        p.select_option('#vecSource', 'plotter')
        for field in ('vecOverlay', 'vecMode', 'vecDash', 'vecLegend'):
            assert p.is_disabled('#'+field)
        assert p.is_visible('#vecRotate') and not p.is_visible('#vecHP')
        if locale != 'zh':
            p.click('#close')
    original = p.evaluate('current.hpgl').encode()
    assert download(p, '#vecPLT') == original
    labels = original.count(b' LB')
    strokes = original.count(b' PD')
    assert labels and strokes
    assert p.locator('#vecPreview path').count() == strokes
    assert p.locator('#vecPreview text').count() == labels
    assert 'Example 8' in p.inner_text('#vecPreview')
    assert p.locator('#vecPreview text').filter(has_text='PHOSPHORUS').count()
    axis = p.locator('#vecPreview text').filter(has_text='CONC. IN CM')
    assert axis.get_attribute('transform').endswith('rotate(-90)')
    p.check('#vecRotate')
    p.select_option('#vecDir', 'landscape')
    p.select_option('#vecDpi', '600')
    p.fill('#vecMargin', '18')
    assert axis.get_attribute('transform').endswith('rotate(-180)')
    assert download(p, '#vecPLT') == original
    data = json.loads(download(p, '#vecExport'))
    assert data['source'] == data['job']['mode'] == 'plotter'
    assert data['settings']['rotate'] and data['settings']['secondary'] is None
    assert data['job']['labels'] == labels and data['job']['strokes'] == strokes
    p.fill('#vecMargin', '35')
    assert p.is_disabled('#vecPrint') and p.is_disabled('#vecExport')
    assert download(p, '#vecPLT') == original
    p.fill('#vecMargin', '18')
    p.select_option('#vecSource', 'pair')
    assert not p.is_disabled('#vecMode') and p.is_visible('#vecHP')
    assert b'LBA B' in download(p, '#vecPLT')
    p.select_option('#vecSource', 'plotter')
    assert download(p, '#vecPLT') == original
    p.click('#vecPrint')
    assert p.evaluate('window.queued')
    p.emulate_media(media='print')
    raw = p.pdf(prefer_css_page_size=True, print_background=True)
    document = PdfReader(BytesIO(raw))
    assert len(document.pages) == 1
    page = document.pages[0]
    assert abs(float(page.mediabox.width)*25.4/72-297) < .6
    assert abs(float(page.mediabox.height)*25.4/72-210) < .6
    assert b'/Subtype /Image' not in raw
    text = page.extract_text().replace(' ', '')
    for word in ('Example8', 'PHOSPHORUS', 'DEPTHINUM', 'CONC.INCM'):
        assert word in text, text[:400]
    print('Original PLOTER stream, three locales and A4 landscape PDF passed', strokes, labels)
    p.emulate_media(media='screen')
    p.evaluate("document.body.classList.remove('printSheet')")
    # When a sheet cannot be rendered, never print the previous preview.
    p.evaluate("current.hpgl = 'PD1,1;'.repeat(16001)")
    p.click('#printing')
    p.click('#vecOpen')
    p.select_option('#vecSource', 'plotter')
    assert p.is_disabled('#vecPrint') and p.is_disabled('#vecExport')
    assert not p.locator('#vecPreview svg').count()
    assert download(p, '#vecPLT') == b'PD1,1;'*16001
    p.select_option('#vecSource', 'plot')
    assert not p.is_disabled('#vecPrint') and p.locator('#vecPreview svg').count()
    p.click('#close')
    p.evaluate("delete current.hpgl")
    p.click('#printing')
    p.click('#vecOpen')
    assert not p.locator('#vecSource option[value=plotter]').count()
    assert 'PLOT PAPER=TRUE' in p.inner_text('#vecHint')
    print('Missing and oversized PLOTER results handled')
