"""Portable solver cache and release of old flow subtrees after recalculation."""
from science import studio

with studio() as page:
    session=page.context.new_cdp_session(page)
    url,size,limit=page.evaluate('()=>[solverCache.url,solverCache.size,solverCache.limit]')
    assert url.startswith('blob:') and 0<size<=limit==2097152
    def counters():
        session.send('HeapProfiler.collectGarbage')
        return session.send('Memory.getDOMCounters')
    page.evaluate("""()=>{
      const recipe='GRID DXSI=.01 XMAX=2\\nSUBSTR ELEM=B CONC=1e15 ORNT=111\\n'+
        'OXIDIZE MODE="Dry oxidation" TEMP=1050 TIME=5\\n'.repeat(100)+'PLOT';
      selectPreset('',recipe);
    }""")
    page.wait_for_function('()=>!worker&&current&&result.frames.length>1000')
    before=counters()
    oxide=page.evaluate('current.ox')
    for _ in range(5):
        page.click('#run')
        page.wait_for_function('()=>!worker&&current&&result.frames.length>1000')
        assert page.evaluate('current.ox')==oxide
        assert page.evaluate('solverCache.url')==url
    after=counters()
    print('Repeated oxidation',before,after,'solver bytes',size)
    assert after['jsEventListeners']-before['jsEventListeners']<100
    assert after['nodes']-before['nodes']<500
    page.evaluate("""()=>{
      recent=[];
      for(let i=0;i<8;i++)keepVersion(String(i)+'x'.repeat(290000));
      keepVersion('z'.repeat(900001));
    }""")
    assert page.evaluate('recent.map(x=>x.raw[0])')==['7','6','5']
