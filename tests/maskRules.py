from science import studio
with studio() as p:
    p.click('#lithography')
    p.click('#maskRulesLab')
    assert not p.inner_text('#maskError'),p.inner_text('#maskError')
    for rule in ['width','gap','enclosure','overlap','island','density']:
        assert p.locator('[data-rule='+rule+']').count(),rule
    p.locator('[data-rule=width]').first.click()
    assert '0.12' in p.inner_text('#drcMap')
    assert float(p.get_attribute('#maskDrawing','viewBox').split()[2])<10
    with p.expect_download() as dl:p.click('#drcCSV')
    assert 'width' in dl.value.path().read_text(encoding='utf8')
    p.fill('#drc_width','.1')
    p.fill('#drc_angle','95')
    p.click('#ruleStore')
    assert not p.locator('[data-rule=width]').count() and p.locator('[data-rule=angle]').count()
    p.select_option('#drcTech','Si-90')
    p.select_option('#drcTech','Si-200')
    assert p.input_value('#drc_width')=='0.1'
    p.fill('#drc_window','0')
    p.click('#drcCheck')
    assert p.is_disabled('#drcCSV')
print('DRC detection, marker zoom, CSV and per-technology rules passed')
