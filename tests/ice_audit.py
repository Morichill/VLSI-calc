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
    assert missing in page.inner_text('#sheetError')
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
    if '--ui' in sys.argv:
        sys.argv.remove('--ui')
        browser(reports)
    print('Independent ICE lexical, syntax and macro exchange passed')
