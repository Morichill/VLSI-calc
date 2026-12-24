"""Use the template dialog in an offline fresh browser and reopen its export."""
import json
from pathlib import Path
import subprocess
from science import studio

examples = Path('examples/templates')

with studio() as p:
    p.select_option('#lang', 'en')

    def templates():
        p.click('#services')
        p.click('[data-action="projectTemplates"]')

    def run_template():
        p.click('#templateApply')
        p.wait_for_function("() => fileName==='dry-oxidation.ice' && !!result && !worker")
        return p.evaluate('result.plots.at(-1).ox')

    templates()
    p.set_input_files('#templateOpen', examples/'dry-oxidation.json')
    p.wait_for_selector('[data-field=temperature][aria-invalid=true]')
    assert 'Complete fields: temperature' in p.inner_text('#templateStatus')
    assert p.is_disabled('#templateApply') and not p.inner_text('#templateResult')
    p.click('#templateSample')
    assert abs(run_template() - .02577113) < 1e-7
    templates()
    assert 'matches' in p.inner_text('#templateResult')
    p.fill('[data-field=temperature]', '1000')
    assert p.inner_text('#templateResult') == 'No completed calculation for these values.'
    p.set_input_files('#templateUpdate', examples/'dry-oxidation-r2.json')
    p.wait_for_function("() => document.querySelector('#templateStatus').textContent.includes('revision 2')")
    assert p.input_value('[data-field=temperature]') == '1000'
    assert p.input_value('[data-field=minutes]') == '12'
    with p.expect_download() as save:
        p.click('#templateExport')
    exported = save.value.path()
    metadata = json.loads(subprocess.check_output(['node','tests/project_template.cjs',str(exported)]))
    assert metadata['model'] == 'ICECREM/4.3' and metadata['unit'] == '°C'
    assert metadata['temperature'] == 1000 and 'TEMP=1000 TIME=12' in metadata['macro']
    assert abs(metadata['reference'] - .02905155) < 1e-7
    assert run_template() < .02577113
    templates()
    p.click('#close')
    p.reload()
    p.wait_for_selector('#canvas svg')
    templates()
    assert p.is_disabled('#templateApply')
    # Browser downloads have temporary names, so keep the format explicit.
    p.set_input_files('#templateOpen', {'name': 'project-template.json', 'mimeType': 'application/json',
                                        'buffer': exported.read_bytes()})
    p.wait_for_selector('#templateApply:enabled')
    assert p.input_value('[data-field=temperature]') == '1000'
    assert run_template() < .02577113

print('Project template usage, revision, stale status and reopening the export passed')
