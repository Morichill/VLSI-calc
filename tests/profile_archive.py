"""Exercise the shipped archive example in the browser and convert its export."""
import hashlib
import json
import subprocess
import sys
import tempfile
from pathlib import Path
import h5py
import numpy as np
from science import studio

fixture = Path('examples/archive/two-stages.vlsi')
with studio() as p:
    p.select_option('#lang', 'en')
    p.set_input_files('#files', fixture)
    p.wait_for_function("() => projectName==='Two archived profiles' && result?.plots.length===2 && !worker")

    def archive():
        p.click('#services')
        p.click('[data-action="profileArchive"]')

    def export():
        with p.expect_download() as save:
            p.click('#archiveExport')
        return save.value.path()

    archive()
    assert p.locator('#archiveStage option').count() == 2
    p.select_option('#archiveStage', '1')
    assert 'B, P' in p.inner_text('#archiveSummary')
    exported = export()
    text = json.loads(exported.read_bytes())
    original = text['stages'][0]
    assert original['index'] == 1
    assert original['x_um'] == p.evaluate('result.plots[1].x')
    assert text['environment']['engineSHA256'] == hashlib.sha256(
        Path('ICECREM.html').read_text(encoding='utf-8').split('<script id="worker" type="text/plain">',1)[1]
        .split('</script>',1)[0].encode()).hexdigest()
    assert str(exported.stat().st_size) in p.inner_text('#archiveSummary')
    with tempfile.TemporaryDirectory() as tmp:
        output = Path(tmp) / 'selected.h5'
        subprocess.run([sys.executable,'api/profile_archive.py',str(exported),str(output)], check=True)
        with h5py.File(output) as h:
            assert list(h) == ['1']
            for channel in ('chemical_cm3', 'active_cm3', 'sigma_S_cm'):
                assert np.array_equal(h['1/'+channel][:], np.asarray(original[channel], dtype=np.float64))
            assert h['1/x_um'].attrs['unit'] == 'µm'
    p.click('#close')
    p.evaluate("""() => {
        $('editor').value=$('editor').value.replace('DOSE=1e13','DOSE=2e13');
        mark();
    }""")
    archive()
    assert p.inner_text('#archiveStatus') == 'Run the calculation first.'
    assert p.locator('#archiveExport').count() == 0
    p.click('#close')
    p.click('#run')
    p.wait_for_function('() => result?.plots.length===2 && !worker')
    archive()
    p.select_option('#archiveStage','1')
    assert json.loads(export().read_bytes())['stages'][0]['chemical_cm3'][1] != original['chemical_cm3'][1]

print('Archive browser example, stale status, profile change and exported HDF5 passed')
