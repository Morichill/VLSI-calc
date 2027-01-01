"""Compare the PLOTER paper stream with the original Watcom sequential writes."""
import argparse
import base64
import hashlib
import json
from pathlib import Path
import struct
import subprocess

from verify_fortran import sequential_unit, watcom
from win386 import R, sym


def prepare_plotter(image):
    m = watcom()
    m.m.mem_write(0x67000, image)
    unit = m.word(0x69660)
    records = sequential_unit(m, unit)

    def clock(*values):
        for reg, value in zip(R, values):
            m.m.mem_write(m.r(reg), struct.pack('<H', value))
        m.ret()

    m.hook('GETDAT', lambda: clock(1998, 1, 21))
    m.hook('GETTIM', lambda: clock(9, 46, 59, 0))
    m.hook('OPPLOF', lambda: (m.put(m.r(R[1]), 0), m.ret()))
    m.hook('RT@IOClose', lambda: m.ret())
    m.m.mem_write(sym['FLUSHUNIT'], b'\xd9\xee\xc3')
    return m, unit, records


def original(image):
    m, unit, records = prepare_plotter(image)
    m.put(0x670c4, 0)  # Paper only. The combined path is checked in verify_plotter_gdi.py.
    m.run(sym['PLOTER'], timeout=60000000, count=50000000)
    return unit, records


def verify(recipe):
    sheets = json.loads(subprocess.check_output(
        ['node', 'tests/plotter_sheet.cjs', '--capture', recipe]))
    summary = []
    for index, sheet in enumerate(sheets, 1):
        unit, lines = original(base64.b64decode(sheet['state']))
        # FPutRec_ provides logical records. The Windows file wrapper adds CRLF.
        original_text = ''.join(line + '\r\n' for line in lines)
        if original_text != sheet['text']:
            expected = sheet['text'].split('\r\n')[:-1]
            diff = [(i, a, b) for i, (a, b) in enumerate(zip(lines, expected), 1) if a != b]
            raise AssertionError((recipe, index, len(lines), len(expected), len(diff), diff[:3]))
        data = original_text.encode('latin1')
        summary.append(dict(unit=unit, records=len(lines), bytes=len(data),
                            strokes=sum(line.startswith(' PD') for line in lines),
                            labels=sum(line.startswith(' LB') for line in lines),
                            sha256=hashlib.sha256(data).hexdigest()))
        print(recipe, index, summary[-1], flush=True)
    return summary


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--write', action='store_true')
    options = parser.parse_args()
    report = {name: verify(name) for name in ('ex7.ice', 'ex8.ice', 'ex9.ice')}
    target = Path('tests/plotter_sheet.json')
    if options.write:
        target.write_bytes((json.dumps(report, indent=2) + '\n').encode('ascii'))
    else:
        assert json.loads(target.read_bytes()) == report
