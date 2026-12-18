from science import studio
with studio() as p:
    p.click('#electro')
    p.click('#umodView')
    for species,n in [('B',5),('P',6),('As',6)]:
        p.select_option('#umodDopant',species)
        assert p.locator('#umodData polyline').count()==n
        assert p.locator('#umodData tbody td').count()==10*(n+1)
    with p.expect_download() as dl:p.click('#umodCSV')
    assert len(dl.value.path().read_text().splitlines())==11
print('UMOD reference passed')
