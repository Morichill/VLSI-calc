"""Transactions and legacy text encodings when opening ICECREM data."""
from science import studio

with studio() as p:
    p.evaluate("files['a.ref']='original'")
    prompts = []

    def reject(d):
        prompts.append(d.message)
        d.dismiss()

    p.on('dialog', reject)
    p.evaluate("""() => attachFiles([
        new File(['new'], 'extra.dat'), new File(['replacement'], 'A.REF')
    ])""")
    assert len(prompts) == 1 and 'a.ref' in prompts[0].lower(), prompts
    assert p.evaluate("files['a.ref']==='original' && !('extra.dat' in files)")
    p.remove_listener('dialog', reject)
    p.once('dialog', lambda d: d.accept())
    p.evaluate("""() => attachFiles([
        new File(['new'], 'extra.dat'), new File(['replacement'], 'A.REF')
    ])""")
    assert p.evaluate("files['a.ref']==='replacement' && files['extra.dat']==='new'")
    p.evaluate("""async () => {
        const old = projectState();
        let resume;
        const wait = new Promise(resolve => { resume = resolve });
        const read = attachFiles([{name:'late.dat', text:()=>wait.then(()=>'old'),
            arrayBuffer:()=>wait.then(()=>new TextEncoder().encode('old').buffer)}]);
        changed = docs[active].changed = false;
        hydrate(JSON.stringify(old));
        resume();
        await read;
    }""")
    assert p.evaluate("!Object.hasOwn(files, 'late.dat')")

    sample = 'Профиль №1\r\n\r\n\r\n0\r\nB\r\n0 1D16\r\n1 1D15\r\n1D30 1D30\r\n'
    for mode, codec in [('auto','cp1251'), ('cp866','cp866'), ('auto','utf8')]:
        p.evaluate("mode=>routeFileEncoding=mode", mode)
        raw = list(sample.encode(codec))
        p.evaluate("bytes=>openProfile(new File([Uint8Array.from(bytes)], 'test.ref'))", raw)
        p.wait_for_function("!worker && result && !lastError")
        assert p.evaluate("files['test.ref']") == sample
        assert p.evaluate("result.plots[0].curves[0].symbol") == 'B'
    print('Project imports preserve original records, reject stale reads and replace files atomically')
