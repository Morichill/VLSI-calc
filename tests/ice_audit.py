import json
from pathlib import Path
import subprocess
import sys
import tempfile


def roundtrip(page, lab, summary, attribute, value, updated, next_value, missing, expected):
    page.click('#' + lab + 'Lab')
    assert page.get_attribute('#' + summary, attribute) == value
    with page.expect_download() as save:
        page.click('#sheetJSON')
    raw = save.value.path().read_bytes()
    assert json.loads(raw) == expected
    upload = page.locator('#sheetFile')
    upload.set_input_files({'name': 'report.json', 'mimeType': 'application/json', 'buffer': raw})
    assert page.get_attribute('#' + summary, attribute) == value
    conditions = expected['conditions'] | updated
    upload.set_input_files({'name': 'changed.json', 'mimeType': 'application/json',
                            'buffer': json.dumps(conditions).encode()})
    page.wait_for_function(
        "([id,a,v])=>document.getElementById(id)?.getAttribute(a)===v", arg=[summary, attribute, next_value])
    del conditions[missing]
    page.fill('#' + lab + '_spec', json.dumps(conditions))
    page.click('#sheetRun')
    page.wait_for_function(
        "field=>document.querySelector('#sheetError').textContent.includes(field)", arg=missing)
    assert not page.locator('#' + summary).count()
    assert page.is_disabled('#sheetJSON')


def browser(reports):
    from science import studio
    with studio() as page:
        page.select_option('#lang', 'en')
        page.click('#course')
        linear = reports['lexical']['conditions']
        repaired = bytes.fromhex(linear['hex']).replace(b'missing', b'closed"')
        roundtrip(page,'iceLexical','iceLexicalSummary','data-code','QUOTE',
                  {'hex':repaired.hex()},'none','delimiters',reports['lexical'])
        good = reports['syntax']['conditions']['cases'][-1]
        roundtrip(page,'iceSyntax','iceSyntaxSummary','data-rejected','2',
                  {'cases':[good]},'0','original',reports['syntax'])
        files = reports['macro-trace']['conditions']['files'] | {
            'sample.mac':'#@param VALUE:length=10nm\nMACRO FILE=sequence.mac'}
        roundtrip(page,'iceMacroTrace','iceMacroTraceSummary','data-diagnostic','none',
                  {'files':files},'LIMIT','files',reports['macro-trace'])
        roundtrip(page,'iceRecording','iceRecordingSummary','data-matches','true',
                  {'insertLine':3},'false','merge',reports['recording'])
        original = bytes.fromhex(reports['binary-archive']['conditions']['hex'])
        roundtrip(page,'iceBinaryArchive','iceBinarySummary','data-bytes','243',
                  {'hex':(original+b'\x90').hex()},'244','recordType',reports['binary-archive'])
        page.locator('#iceBinaryFile').set_input_files({
            'name':'source.bin','mimeType':'application/octet-stream','buffer':original})
        page.wait_for_function("document.querySelector('#iceBinarySummary')?.dataset.bytes==='243'")
        with page.expect_download() as save:
            page.click('#saveIceBinaryOriginal')
        assert save.value.path().read_bytes() == original
        points = reports['numeric']['conditions']['points']
        changed = [point | {'actual':point['actual'] + (1 if point['address']=='0x749a0' else 0)} for point in points]
        roundtrip(page,'iceNumeric','iceNumericSummary','data-first','none',
                  {'points':changed},'0x749a0','original',reports['numeric'])
        page.click('#icePrintAuditLab')
        assert 'Generic / Text Only' in page.inner_text('#iceWinDevice')
        assert 'TTY' in page.inner_text('#iceWinDevice')
        roundtrip(page,'icePrintAudit','icePrintSummary','data-pages','4',
                  {'range':None},'0','settings',reports['print'])
        page.locator('#sheetFile').set_input_files({
            'name':'empty.json','mimeType':'application/json',
            'buffer':json.dumps(reports['print']['conditions'] | {'range':None}).encode()})
        page.wait_for_function("document.querySelector('#icePrintSummary')?.dataset.pages==='0'")
        assert page.is_disabled('#saveIcePrintPDF')
        with page.expect_download() as save:
            page.click('#saveIcePrintTrace')
        packet=json.loads(save.value.path().read_bytes())
        assert packet['conditions']['settings']==reports['print']['conditions']['settings']
        assert packet['trace']==[]


def real_recording():
    from science import studio
    with studio() as page:
        page.select_option('#lang', 'en')
        page.click('#code')
        page.fill('#editor','GRID DXSI=.01um XMAX=1um\nPLOT')
        page.click('#visual')
        page.click('#services')
        page.click('[data-action="macro"]')
        page.click('#record')
        page.click('#add')
        page.select_option('#cmd','DEPOSIT')
        page.click('#insert')
        page.fill('#field0','.02um')
        page.click('#apply')
        page.click('#services')
        page.click('[data-action="macro"]')
        page.click('#record')
        page.click('#recAudit')
        assert page.get_attribute('#iceRecordingSummary','data-matches')=='true'
        with page.expect_download() as save:
            page.click('#saveIceRecordingMacro')
        assert b'OXTHI=0.02um' in save.value.path().read_bytes()
        with page.expect_download() as save:
            page.click('#sheetJSON')
        report=json.loads(save.value.path().read_bytes())
        assert report['conditions']['recordingSource']=='editor'
        assert report['replay']==report['conditions']['observed']
        assert [x['event'] for x in report['conditions']['actions']]==['START','ADD','AMEND','STOP']


if __name__ == '__main__':
    with tempfile.TemporaryDirectory() as folder:
        result = Path(folder) / 'ice-audit.json'
        subprocess.run(['node', 'tests/ice_audit.cjs', str(result)], check=True)
        reports = json.loads(result.read_bytes())
        expected_quote = reports['lexical']['diagnostics'][0]
        assert expected_quote['column'] == 15
        assert bytes.fromhex(reports['lexical']['conditions']['hex'])[expected_quote['byteStart']] == ord('"')
        assert [x['commands'] for x in reports['syntax']['rows'][:2]] == [['GRID'], ['GRID','PLOT']]
        assert 'OXTHI=20nm' in reports['macro-trace']['expanded']
        import struct
        native = json.loads(Path('tests/oxid1.json').read_bytes())['wet']['outputs']
        for point in reports['numeric']['conditions']['points']:
            as_float = point['storage'] == 'f32'
            reference = struct.unpack('<f', struct.pack('<I',native[point['address']]))[0] if as_float else native[point['address']]
            assert reference == point['actual'] == point['reference']
        binary = bytes.fromhex(reports['binary-archive']['conditions']['hex'])
        rows = [binary[i:i+81].split(b'\0',1)[0].decode('cp1251') for i in range(0,len(binary),81)]
        assert rows == [r['text'] for r in reports['binary-archive']['records']]
    if '--ui' in sys.argv:
        sys.argv.remove('--ui')
        browser(reports)
        real_recording()
    print('Independent ICE lexical, syntax and macro exchange passed')
