"""Pressure inversion survives the worker, stage selection, inspector and JSON export."""
import json

from science import studio


recipe = '''GRID DXSI=.035um XMAX=1um
SUBSTR ELEM=Boron CONC=1e15
XMODEL MODE="Dry oxidation" MODEL="Power-law oxidation"
OXIDIZE MODE="Dry oxidation" TEMP=1000 TIME=8 OXTHI=.03um
PLOT
OXIDIZE MODE="Dry oxidation" TEMP=1000 TIME=.1 ELEM1=Boron
PLOT'''

with studio() as page:
    page.set_default_timeout(45000)
    page.click('#code')
    page.fill('#editor', recipe)
    page.click('#run')
    page.wait_for_function('!worker && result?.plots.length===2')
    page.click('#visual')
    page.locator('.OXIDIZE').first.click()
    assert page.is_visible('#field2') and page.is_visible('#field3')
    assert 'По времени и толщине оксида' in page.inner_text('.defaults')
    # Switch from a pressure target to a prescribed pressure and back.
    page.fill('#field3', '')
    page.fill('#field4', '2bar')
    page.click('#apply')
    text = page.input_value('#editor')
    assert 'PRES=2bar' in text and 'OXTHI=' not in text, text
    page.locator('.OXIDIZE').first.click()
    page.fill('#field3', '')
    page.fill('#field4', '30nm')
    page.click('#apply')
    text = page.input_value('#editor')
    assert 'OXTHI=30nm' in text and 'PRES=' not in text, text
    page.click('#run')
    page.wait_for_function('!worker && result?.plots.length===2')
    page.locator('.OXIDIZE').last.click()
    assert 'CONC1 = 10¹⁵' in page.inner_text('.defaults')
    for language, unit in [('ru', 'бар'), ('en', 'bar'), ('zh', '巴')]:
        page.select_option('#lang', language)
        page.select_option('#stage', '0')
        metrics = page.inner_text('#metrics')
        assert 'PRES' in metrics and '4.781' in metrics and unit in metrics, metrics
        page.select_option('#stage', '1')
        assert 'PRES' not in page.inner_text('#metrics')
    page.click('#evolve')
    assert 'PRES' in page.inner_text('#motionFrame')
    with page.expect_download() as save:
        page.click('#saveMotion')
    data = json.loads(save.value.path().read_bytes())
    assert data['units']['pressureBar'] == 'bar'
    assert data['units']['durationMin'] == 'min'
    frame, = [f for f in data['frames'] if 'pressureBar' in f]
    assert frame['pressureBar'] == 4.78126859664917 and frame['durationMin'] == 8
    page.click('#close')
    page.click('#code')
    page.fill('#editor', recipe.replace('OXTHI=.03um', 'OXTHI=.03um PRES=3bar'))
    page.click('#run')
    page.wait_for_function('!worker && !!lastError')
    assert page.evaluate('lastError') == '4|VALUE|TIME / OXTHI / PRES|oxidationPair'
    for language, phrase in [('ru', 'два параметра'), ('en', 'any two'), ('zh', '任选两个')]:
        page.select_option('#lang', language)
        assert phrase in page.inner_text('#error')
print('Pressure, timeline, source defaults and translated validation passed')
