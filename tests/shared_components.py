"""Check shared catalog exchange and, optionally, both application shells."""
from contextlib import contextmanager
import json
import math
import os
from pathlib import Path
import subprocess
import sys
import tempfile


def verify(report, n_exit=1.5):
    assert report['format'] == 'Studio.ui-catalog-archive/1'
    catalog = report['catalog']
    assert catalog['format'] == 'Studio.ui-catalog/1'
    demo = catalog['demo']
    assert demo == {'model': 'normal-incidence-interface', 'nIncident': 1, 'nExit': n_exit}
    assert [screen['locale'] for screen in report['screens']] == ['ru', 'en', 'zh']
    for screen in report['screens']:
        locale = screen['locale']
        assert screen['panels'] == {key: label[locale] for key, label in catalog['panels'].items()}
        rows = {row['id']: row for row in screen['quantities']}
        assert set(rows) == {'R', 'T'}
        for key in ('R', 'T'):
            assert rows[key]['label'] == catalog['quantities'][key]['names'][locale]
            assert rows[key]['unit'] == '1'
        assert math.isclose(rows['R']['value'], (1-n_exit)**2/(1+n_exit)**2)
        assert math.isclose(rows['T']['value'], 4*n_exit/(1+n_exit)**2)
    return catalog


def part(page, key):
    return page.locator(f'.shared-ui [data-ui="{key}"]')


def check_panels(page):
    root = page.locator('.shared-ui')
    assert part(page, 'status').get_attribute('data-state') == 'ready'
    for width in (1260, 900, 640):
        page.set_viewport_size({'width': width, 'height': 820})
        for locale in ('ru', 'en', 'zh'):
            part(page, 'language-select').select_option(locale)
            part(page, 'tab-inputs').click()
            assert part(page, 'inputs').is_visible()
            part(page, 'tab-inputs').press('ArrowRight')
            assert part(page, 'tab-results').get_attribute('aria-selected') == 'true'
            assert math.isclose(float(part(page, 'R').get_attribute('data-value')), .04)
            assert root.evaluate("""root=>{
                const bounds=root.getBoundingClientRect();
                const visible=[...root.querySelectorAll('button,label,dt,dd,[role=status]')].filter(e=>e.getClientRects().length);
                return visible.length>0&&visible.every(e=>{
                    const r=e.getBoundingClientRect();
                    return e.scrollWidth<=e.clientWidth+2&&e.scrollHeight<=e.clientHeight+2&&
                        r.right<=bounds.right+2&&r.left>=bounds.left-2;
                });
            }"""), (width, locale)
            part(page, 'tab-results').press('ArrowLeft')
            assert part(page, 'tab-inputs').get_attribute('aria-selected') == 'true'
    value = part(page, 'nExit')
    value.fill('2')
    assert part(page, 'status').get_attribute('data-state') == 'pending'
    assert not part(page, 'R').count()
    value.press('Control+Enter')
    assert part(page, 'status').get_attribute('data-state') == 'ready'
    assert math.isclose(float(part(page, 'R').get_attribute('data-value')), 1/9)
    with page.expect_download() as save:
        part(page, 'export').click()
    data = save.value.path().read_bytes()
    catalog = verify(json.loads(data), n_exit=2)
    part(page, 'tab-inputs').click()
    value.fill('0')
    value.press('Control+Enter')
    assert part(page, 'status').get_attribute('data-state') == 'invalid'
    assert 'demo.nExit' in part(page, 'status').inner_text()
    assert not part(page, 'R').count()
    catalog['commands'][2]['key'] = 'ArrowLeft'
    rejected = json.dumps(catalog).encode()
    part(page, 'import').set_input_files({'name': 'bad.json', 'mimeType': 'application/json', 'buffer': rejected})
    page.wait_for_function("document.querySelector('[data-ui=status]').textContent.includes('commands[2].key')")
    assert part(page, 'export').is_disabled()
    return data


def open_vlsi(page):
    page.click('#research')
    page.click('#sharedComponentsLab')


@contextmanager
def rfe(checkout):
    from playwright.sync_api import sync_playwright
    for local, filename in [
        ('src/sharedComponents.js', 'shared-components.js'),
        ('src/sharedComponents.css', 'shared-components.css'),
        ('examples/exchange/shared-components.json', 'shared-components.json'),
    ]:
        assert Path(local).read_bytes().replace(b'\r\n', b'\n') == (
            checkout/'app/ui'/filename).read_bytes().replace(b'\r\n', b'\n'), filename
    with tempfile.TemporaryDirectory() as state:
        env = dict(os.environ, OPTICS_HOME=state, PYTHONUTF8='1')
        with subprocess.Popen([sys.executable, '-u', str(checkout/'app/server.py'), '--port', '0'],
                              env=env, stdout=subprocess.PIPE, text=True) as server:
            try:
                url = server.stdout.readline().strip()
                assert url.startswith('http://127.0.0.1:')
                with sync_playwright() as pw:
                    browser = pw.chromium.launch(channel='chrome')
                    page = browser.new_page(viewport={'width': 1260, 'height': 820})
                    page.set_default_timeout(20000)
                    errors = []
                    page.on('pageerror', lambda error: errors.append(str(error)))
                    page.goto(url)
                    page.click('#otherToggle')
                    page.click('#sharedComponents')
                    assert not errors, errors
                    yield page
                    assert not errors, errors
                    browser.close()
            finally:
                server.terminate()
                server.wait(timeout=20)


if __name__ == '__main__':
    with tempfile.TemporaryDirectory() as folder:
        path = Path(folder)/'catalog.json'
        subprocess.run(['node', 'tests/shared_components.cjs', str(path)], check=True)
        verify(json.loads(path.read_bytes()))
    if '--ui' in sys.argv:
        checkout = Path(sys.argv[sys.argv.index('--rfe')+1]).resolve() if '--rfe' in sys.argv else None
        sys.argv = sys.argv[:1]
        from science import studio
        with studio() as page:
            open_vlsi(page)
            data = check_panels(page)
        print('VLSI Studio passed clip, keyboard and result checks in RU, EN and ZH')
        with studio() as page:
            open_vlsi(page)
            part(page, 'import').set_input_files({'name': 'catalog.json', 'mimeType': 'application/json', 'buffer': data})
            page.wait_for_function("document.querySelector('[data-ui=nExit]').value==='2'")
            part(page, 'tab-results').click()
            assert math.isclose(float(part(page, 'R').get_attribute('data-value')), 1/9)
        print('VLSI Studio reopened the exported catalog in a clean browser profile')
        if checkout:
            with rfe(checkout) as page:
                report_rfe = check_panels(page)
                assert json.loads(report_rfe) == json.loads(data)
            print('Both application shells passed clip, keyboard and result checks in RU, EN and ZH')
    print('Independent Fresnel and catalog exchange checks passed')
