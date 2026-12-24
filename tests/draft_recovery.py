"""Restore a shipped archive and local copies through the regular project UI."""
import json
from pathlib import Path
import subprocess
from science import studio

fixture = Path('examples/recovery/dry-oxidation.json')

with studio() as p:
    p.select_option('#lang', 'en')
    p.on('dialog', lambda d: d.accept())

    def recovery():
        p.click('#project')
        p.click('#openDrafts')

    def ready(name):
        p.wait_for_function("(name) => projectName===name && !!result && !worker", arg=name)
        return p.evaluate('result.plots.at(-1).ox')

    recovery()
    p.set_input_files('#draftImport', fixture)
    p.wait_for_selector('input[name=draftCopy][value="1"]')
    assert 'Generation 2' in p.inner_text('#draftCopies')
    assert 'Previous' in p.inner_text('#draftCopies')
    assert 'Results will be recalculated.' in p.inner_text('#draftPreview')
    p.set_input_files('#draftImport', {'name': 'broken.json', 'mimeType': 'application/json', 'buffer': b'{}'})
    p.wait_for_function("() => document.querySelector('#draftReason').textContent.includes('Could not read')")
    assert p.is_disabled('#draftRestore') and not p.inner_text('#draftPreview')
    p.set_input_files('#draftImport', fixture)
    p.wait_for_selector('#draftRestore:enabled')
    p.click('#draftRestore')
    high = ready('Oxidation at 1050 °C')
    assert abs(high - .02577113) < 1e-7

    def temperature(value):
        p.click('#project')
        p.set_input_files('#dataInput', {'name': 'oxidation.mac', 'mimeType': 'text/plain',
                                        'buffer': f'OXIDIZE MODE="Dry oxidation" TEMP={value} TIME=10'.encode()})
        p.wait_for_function("(value) => files['oxidation.mac'].includes('TEMP='+value) && !result", arg=value)
        p.click('#close')

    temperature(1050)
    p.wait_for_function("() => draftWritten?.record.generation===1 && !draftPending")
    temperature(1000)
    p.click('#run')
    low = ready('Oxidation at 1050 °C')
    assert low < high
    p.wait_for_function("() => draftWritten?.record.generation===2 && !draftPending")
    p.reload()
    p.select_option('#lang', 'en')
    p.click('#recover')
    assert 'Generation 2' in p.inner_text('#draftCopies')
    with p.expect_download() as save:
        p.click('#draftDownload')
    exported = save.value.path()
    outcome = json.loads(subprocess.check_output(['node','tests/draft_recovery.cjs',str(exported)]))
    assert 'TEMP=1000 TIME=10' in outcome['macro']
    assert abs(outcome['oxideUm'] - low) < 1e-8
    p.check('input[name=draftCopy][value="1"]')
    p.click('#draftRestore')
    assert abs(ready('Oxidation at 1050 °C') - high) < 1e-8

    p.evaluate("""() => {
        const [key]=JSON.parse(localStorage.getItem(draftHeadKey));localStorage.setItem(key,'broken');
    }""")
    p.reload()
    p.select_option('#lang', 'en')
    p.click('#recover')
    assert 'Some records are unavailable.' in p.inner_text('#draftReason')
    assert p.locator('input[name=draftCopy]').count() == 1
    p.click('#draftRestore')
    assert abs(ready('Oxidation at 1050 °C') - high) < 1e-8

    fresh = p.context.browser.new_page(offline=True)
    fresh.goto(Path('ICECREM.html').resolve().as_uri())
    fresh.wait_for_selector('#canvas svg')
    assert fresh.evaluate("localStorage.getItem(draftHeadKey)") is None
    fresh.click('#project')
    fresh.click('#openDrafts')
    fresh.set_input_files('#draftImport', {'name': 'draft-recovery.json', 'mimeType': 'application/json',
                                           'buffer': exported.read_bytes()})
    fresh.wait_for_selector('#draftRestore:enabled')
    fresh.click('#draftRestore')
    fresh.wait_for_function("() => projectName==='Oxidation at 1050 °C' && !!result && !worker")
    assert abs(fresh.evaluate('result.plots.at(-1).ox') - low) < 1e-8
    fresh.close()

print('Archived and local draft restoration, calculation, corrupt fallback and export round trip passed')
