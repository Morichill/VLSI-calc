"""Verify consistent quantity IDs through downloads and language changes."""
import json
from pathlib import Path
import subprocess
import sys
import tempfile


FIXTURE = Path('examples/training/quantity-cards.json')


def verify(result):
    source = json.loads(FIXTURE.read_bytes())
    assert result['conditions'] == source
    for row, term in zip(result['rows'], source['terms'], strict=True):
        assert row == {**{k: v for k, v in term.items() if k != 'names'}, **term['names']}


def launch(page, language):
    page.select_option('#lang', language)
    page.click('#course')
    page.click('#quantityCardsLab')


def browser(expected):
    from science import studio
    with studio() as page:
        launch(page, 'ru')
        search, table = page.locator('#quantityCardSearch'), page.locator('#quantityCardsResult')
        assert table.locator('tbody tr').count() == 6
        selectors = [('2√(Dt)', 'ru', 'Диффузионная длина'),
                     ('diffusion length', 'zh', '扩散长度'), ('扩散长度', 'en', 'Diffusion length'),
                     ('Диффузионная длина', 'ru', 'Диффузионная длина')]
        for query, language, title in selectors:
            search.fill(query)
            page.select_option('#quantityCardLang', language)
            row = table.locator('tbody tr')
            assert row.count() == 1 and row.get_attribute('data-quantity-id') == 'diffusion-length'
            assert row.locator('td').first.inner_text() == title
        search.fill('++')
        assert not table.locator('tbody tr').count()
        assert 'Совпадений нет' in page.inner_text('#quantityCardsStatus')
        with page.expect_download() as save:
            page.click('#sheetJSON')
        saved = save.value.path().read_bytes()
        assert json.loads(saved) == expected

    with studio() as page:
        launch(page, 'zh')
        changed = json.loads(saved)
        changed['conditions']['terms'][1]['names']['zh'] = '硅中扩散长度'
        page.locator('#sheetFile').set_input_files({
            'name': 'quantity-table.json', 'mimeType': 'application/json',
            'buffer': json.dumps(changed).encode()})
        page.wait_for_function("document.querySelector('[data-quantity-id=diffusion-length] td')?.textContent==='硅中扩散长度'")
        page.locator('#sheetFile').set_input_files({
            'name': 'quantity-table.json', 'mimeType': 'application/json', 'buffer': saved})
        page.wait_for_function("document.querySelector('[data-quantity-id=diffusion-length] td')?.textContent==='扩散长度'")
        del changed['conditions']['terms'][1]['names']['zh']
        page.fill('#quantityCards_spec', json.dumps(changed))
        page.click('#sheetRun')
        assert 'terms[1].names.zh' in page.inner_text('#sheetError')
        assert not page.locator('#quantityCardsResult').count()
        assert page.is_disabled('#sheetJSON')


if __name__ == '__main__':
    use_browser = '--ui' in sys.argv
    if use_browser:
        sys.argv.remove('--ui')
    with tempfile.TemporaryDirectory() as folder:
        target = Path(folder) / 'cards.json'
        subprocess.run(['node', 'tests/quantity_cards.cjs', str(target)], check=True)
        expected = json.loads(target.read_bytes())
        verify(expected)
    if use_browser:
        browser(expected)
    print('Independent glossary table and locale verification passed')
