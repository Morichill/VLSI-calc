from science import studio
with studio() as p:
    p.click('#volumeView')
    assert p.locator('.iso3').count()>50
    assert p.evaluate("""tetraSurface([[0,1],[0,1],[0,1]],(x,y,z)=>z,.4).flat().every(p=>Math.abs(p[2]-.4)<1e-10)""")
    def slide(key,value):
        p.eval_on_selector('#'+key,'(el,v)=>{el.value=v;el.dispatchEvent(new Event("input",{bubbles:true}))}',value)
    slide('az3',75)
    p.click('#save3')
    slide('az3',10)
    p.click('#restore3')
    assert p.input_value('#az3')=='75'
    for key,value in [('cutX',2),('cutY',1.5),('cutZ',1),('gap3',.2),('opacity31',70)]:
        slide(key,value)
    assert p.locator('.iso3').count()
    assert not p.locator('[data-volume="2"]').count()
    p.select_option('#volumeId','5')
    assert 'Al-01' in p.inner_text('#caption3')
    assert p.locator('#box3 [stroke-dasharray]').count()
    p.uncheck('#hidden3')
    assert not p.locator('#box3 [stroke-dasharray]').count()
    assert '1.8' in p.inner_text('#distance3')
    assert p.locator('#box3 text').count()==3
    with p.expect_download() as dl:p.click('#saveTrace3')
    assert len(dl.value.path().read_text().splitlines())==122
    p.select_option('#volumeData','ice')
    assert 'NaN' not in p.inner_html('#box3')
    assert p.locator('#profile3 path').last.get_attribute('d')
print('Volume 0161–0170 passed')
