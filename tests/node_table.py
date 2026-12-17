from science import studio
with studio() as p:
    p.click('#profiles')
    p.click('#dataTable')
    assert p.locator('[data-row]').count()<55
    assert '1236' in p.inner_text('#tableStats')
    p.click('[data-col="4"]')
    p.click('[data-col="4"]')
    p.click('[data-row="1"] td:first-child')
    selected=p.locator('[data-row="1"] td').all_inner_texts()[:2]
    p.click('#rawOrder')
    assert p.locator('tr[aria-selected=true] td').all_inner_texts()[:2]==selected
    p.click('#showNode')
    assert '#'+selected[1] in p.text_content('.selectedNode')
    p.click('#dataTable')
    assert p.locator('tr[aria-selected=true] td').all_inner_texts()[:2]==selected
    p.select_option('#tableMetric','x')
    p.fill('#rowLow','0.3')
    p.fill('#rowHigh','0.5')
    p.press('#rowHigh','Tab')
    assert .3<=float(p.locator('[data-row="0"] td:nth-child(3)').inner_text())<=.5
    p.click('#nodesLab summary')
    p.select_option('#leftCol','P')
    p.select_option('#rightCol','P act')
    p.click('#calcCol')
    assert 'C1' in p.inner_text('#tableStats')
    p.uncheck('#checkCols input:first-child')
    p.fill('#digits','4')
    p.press('#digits','Tab')
    assert '—' in p.locator('[data-row="0"]').inner_text()
    p.click('[data-row="11"] td:first-child')
    p.click('[data-row="14"] td:first-child',modifiers=['Shift'])
    assert 'n=4' in p.inner_text('#tableStats')
    with p.expect_download() as dl:p.click('#saveRows')
    data=dl.value.path().read_text().splitlines()
    assert len(data)==5 and 'C1 [cm⁻³]' in data[0] and 'Nᴅ' not in data[0]
    assert p.evaluate("nodeRows(selected()).rows[0]['P act']===undefined")
    assert p.evaluate("getComputedStyle(document.querySelector('[data-row] td')).position")== 'sticky'
print('Tables 0181–0190 passed')
