"""Use the native worker via the batch dialog and verify its results independently."""
import json
from pathlib import Path
import subprocess
from science import studio

example = Path('examples/batch/oxidation.json')
with studio() as p:
    p.select_option('#lang','en')

    def open_queue():
        p.click('#services')
        p.click('[data-action=batchQueue]')

    def done():
        p.wait_for_selector('[data-job=cool][data-state=done]')
        assert p.locator('[data-job=missing]').get_attribute('data-state') == 'failed'
        assert p.locator('[data-job=blocked]').get_attribute('data-state') == 'blocked'

    open_queue()
    assert p.is_disabled('#batchRun')
    p.set_input_files('#batchFile',example)
    p.wait_for_selector('#batchRun:enabled')
    p.click('[data-job=cool] [data-task=cancel]')
    assert p.locator('[data-job=cool]').get_attribute('data-state') == 'cancelled'
    p.click('[data-job=cool] [data-task=retry]')
    done()
    with p.expect_download() as save:
        p.click('#batchResults')
    lines = [json.loads(s) for s in save.value.path().read_text(encoding='utf-8').splitlines()]
    hot = lines[0]
    reference = subprocess.check_output(['node','-e',"""const run=require('./src/engine');
      console.log(run(process.argv[1],{},()=>{},require('./src/kernel')).plots.at(-1).ox)""",
        hot['job']['source']],text=True)
    assert abs(float(reference) - hot['result']['oxideUm']) < 1e-8
    assert hot['units']['oxideUm'] == 'um'
    assert f"{hot['result']['oxideUm']:.8g}" in p.inner_text('[data-job=hot]')
    p.reload()
    open_queue()
    done()
    p.fill('#batchText',example.read_text(encoding='utf-8').replace('TEMP=1050','TEMP=950'))
    assert p.locator('[data-job=hot]').count() == 0
    p.click('#batchValidate')
    p.click('#batchRun')
    done()
    with p.expect_download() as changed:
        p.click('#batchResults')
    report = json.loads(changed.value.path().read_text(encoding='utf-8').splitlines()[0])
    assert report['result']['oxideUm'] < hot['result']['oxideUm']

print('Batch UI, failure isolation, restart, updated recipe and independent oxide check passed')
