from science import studio
import json
with studio() as p:
    p.click('#course')
    p.click('#replayLabLab')
    old=p.evaluate('draftSource()')
    with p.expect_download(timeout=60000) as d:p.click('#replaySave')
    archive=json.loads(d.value.path().read_text(encoding='utf8'))
    def replay():
        p.set_input_files('#replayFile',dict(name='test.json',mimeType='application/json',buffer=json.dumps(archive).encode()))
        p.wait_for_function("!document.getElementById('replayLog').disabled",timeout=60000)
        return json.loads(p.inner_text('#replayStatus'))
    first=replay()
    assert first['match'],str(first)[:550]
    archive['input']['source']+=' '
    assert replay()['integrity']['path']=='hashes.source'
    archive['input']['source']=old
    archive['environment']['arch']='other'
    p.select_option('#replayLab_environment','strict')
    assert not replay()['match']
    p.select_option('#replayLab_environment','compare')
    archive['output']['plots'][0]['curves'][0]['y'][0]=42
    report=replay()
    assert report['difference']['path']=='result.plots[0].curves[0].y[0]' and not report['match']
    assert p.evaluate('draftSource()')==old
print('Offline replay, altered source, changed environment and first mismatch passed')
