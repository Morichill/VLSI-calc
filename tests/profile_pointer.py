"""Regression tests for the profile cursor and on-demand reference data."""
from pathlib import Path

from science import studio


with studio() as page:
    assert page.evaluate('legacyReferenceCache.size') == 0
    references = {
        'epiRef': 'epiRef', 'oxidationRef': 'oxidationRef', 'thermalRef': 'thermalRef',
        'amorphDoses': 'amorphous', 'impGrid': 'ranges', 'umodSamples': 'umod',
    }
    for count, (key, file) in enumerate(references.items(), 1):
        raw = (Path('src') / f'{file}.json').read_text(encoding='utf8')
        assert page.evaluate('([key,raw])=>JSON.stringify(legacyReference(key))===JSON.stringify(JSON.parse(raw))',
                             [key, raw]), key
        assert page.evaluate('key=>legacyReference(key)===legacyReferenceCache.get(key)', key)
        assert page.evaluate('legacyReferenceCache.size') == count
    assert page.evaluate("JSON.stringify(implantIons)===JSON.stringify(Object.keys(legacyReference('impGrid')))")

    assert page.evaluate("""() => {
        for (const xs of [[0], [1,1,1,3,3,5], [3,0,4], [1,2,3,4,5]]) {
            const ordered = xs.every((x,i)=>!i||x>=xs[i-1]);
            for (let d=-1;d<=6;d+=.25) {
                const expected=xs.reduce((best,value,i)=>Math.abs(value-d)<Math.abs(xs[best]-d)?i:best,0);
                if (profileCursorIndex(xs,d,ordered)!==expected) return false;
            }
        }
        return true;
    }""")
    pointer = page.evaluate("""async () => {
        const canvas=$('canvas'), tip=$('tip'), cursor=$('cursor');
        const rect=canvas.getBoundingClientRect();
        const graph=canvas.querySelector('svg'),bounds=graph.viewBox.baseVal;
        let svgMutations=0;
        const history=new MutationObserver(records=>svgMutations+=records.length);
        history.observe(graph,{subtree:true,attributes:true,childList:true});
        let reads=0;
        const read=canvas.getBoundingClientRect.bind(canvas);
        canvas.getBoundingClientRect=()=>{reads++;return read()};
        const move=x=>canvas.dispatchEvent(new PointerEvent('pointermove',{
            clientX:rect.left+x,clientY:rect.top+bounds.height/2
        }));
        const afterFrame=()=>new Promise(resolve=>requestAnimationFrame(resolve));
        try{
            for(let i=0;i<100;i++)move(150+i);
            await afterFrame();
            const filled=!tip.hidden&&tip.textContent.trim().length>0;
            const collected={reads,filled,graphUnchanged:svgMutations+history.takeRecords().length===0,
                lastX:new DOMMatrixReadOnly(getComputedStyle(cursor).transform).m41};
            move(270);
            canvas.dispatchEvent(new PointerEvent('pointerleave'));
            await afterFrame();
            return {...collected,cleared:tip.hidden&&cursor.hidden&&reads===1};
        } finally {history.disconnect();delete canvas.getBoundingClientRect;}
    }""")
    assert pointer == {'reads': 1, 'filled': True, 'graphUnchanged': True, 'lastX': 249, 'cleared': True}, pointer
print('Six deferred reference tables and profile cursor frame coalescing verified')
