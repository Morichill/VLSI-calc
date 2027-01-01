"""Compare portable PLOTER SCREEN calls to the original Win386 GDI boundary."""
import argparse
import base64
from collections import Counter
import hashlib
import json
from pathlib import Path
import struct
import subprocess

from verify_plotter_sheet import prepare_plotter
from win386 import R, SP, sym


def original(image):
    m, _, records = prepare_plotter(image)
    assert m.word(0x670c4) == 1
    log = []
    counts = Counter()
    # Stable handles. The two DCs are 1, 2 and the closed metafiles 3, 4.
    # Pens are numbered 1..7 and the two fonts 8, 9.
    first = dict(CREATEMETAFILE=1, CLOSEMETAFILE=3, CREATEPEN=1, CREATEFONTINDIRECT=8)

    def intercept(name, count):
        def call():
            args = [m.word(m.r(SP)+i*4) for i in range(count, 0, -1)]
            args = [v if v < 2**31 else v-2**32 for v in args]
            if name == 'TEXTOUT':
                args[3:] = [m.string(args[3], args[4])]
            if name == 'CREATEFONTINDIRECT':
                font = args[0]
                args = [*struct.unpack('<5h8B', m.m.mem_read(font, 18)), m.string(font+18, 32)]
            log.append([name, *args])
            result = first[name]+counts[name] if name in first else 1
            counts[name] += 1
            m.ret(result, count)
        m.hook(name, call)

    for name, count in dict(CREATEMETAFILE=1, SETWINDOWEXT=3, SETWINDOWORG=3,
                            CREATEPEN=3, CREATEFONTINDIRECT=1, SELECTOBJECT=2,
                            MOVETO=3, LINETO=3, TEXTOUT=5, CLOSEMETAFILE=1,
                            DELETEOBJECT=1, SETMAPMODE=2, SETVIEWPORTEXT=3,
                            SETVIEWPORTORG=3, SETBKMODE=2, PLAYMETAFILE=2).items():
        intercept(name, count)
    m.put(0x635ee, 1)
    m.hook('ShowPlotWnd_', lambda: m.ret())
    m.run(sym['PLOTER'], timeout=60000000, count=50000000)
    # TSHEET calls fnnwPen_ / fnMove_ before creating the first DC.
    assert log[:4] == [['SELECTOBJECT', 0, 0]]*2 + [['MOVETO', 0, 0, 0]]*2
    start = next(i for i, row in enumerate(log) if row[:2] == ['SELECTOBJECT', 1])
    stop = log.index(['CLOSEMETAFILE', 1])
    assert log[stop+1] == ['CLOSEMETAFILE', 2]
    sheet, primitives = log[4:start], log[start:stop]
    log.clear()
    # Replay the window paint code with an A4 portrait viewport at 300 dpi.
    w, h = [int((v-24)*300/25.4) for v in (210, 297)]
    m.w(SP, 0xefffc)
    m.w(R[0], 1)
    m.put(0x7e3c6, (w << 16) | h)
    m.run(0x118db, 0x1193f)
    return dict(sheet=sheet, primitives=primitives, viewport=log), records


def verify(recipe):
    samples = json.loads(subprocess.check_output(
        ['node', 'tests/plotter_gdi.cjs', '--capture', recipe]))
    summary = []
    for index, row in enumerate(samples, 1):
        events, records = original(base64.b64decode(row['state']))
        for key, expected in events.items():
            observed = row['events'][key]
            if observed != expected:
                diff = [(i, a, b) for i, (a, b) in enumerate(zip(expected, observed), 1) if a != b]
                raise AssertionError((recipe, index, key, len(expected), len(observed), len(diff), diff[:3]))
        assert ''.join(s+'\r\n' for s in records) == row.get('text', '')
        digest = hashlib.sha256(json.dumps(events, separators=(',', ':')).encode()).hexdigest()
        calls = Counter(event[0] for event in events['primitives'] if event[1] == 1)
        width, height = events['viewport'][1][2:]
        summary.append(dict(commands=calls.total()-calls['TEXTOUT'], strokes=calls['LINETO'],
                            labels=calls['TEXTOUT'], width=width, height=height, sha256=digest))
        print(recipe, index, summary[-1], flush=True)
    return summary


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--write', action='store_true')
    options = parser.parse_args()
    report = {name: verify(name) for name in ('ex7.ice', 'ex8.ice', 'ex9.ice', 'mono', 'carriers')}
    target = Path('tests/plotter_gdi.json')
    if options.write:
        target.write_bytes((json.dumps(report, indent=2)+'\n').encode('ascii'))
    else:
        assert json.loads(target.read_bytes()) == report
