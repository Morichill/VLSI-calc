"""Capture Watcom C string copy destinations and register results."""
import json
from pathlib import Path
import sys
from win386 import Machine, R, SP, END, sym

m = Machine()
src = 0x90003
dst = 0x90301
rows = []
for length in [*range(33), 63, 64, 127, 128, 255]:
    raw = bytes(1+(i*137)%255 for i in range(length))
    m.m.mem_write(src, raw+b'\0tail')
    for count in [None, *sorted({0, 1, 2, 8, max(0,length-1), length, length+1, length+5})]:
        n = count if count is not None else length+1
        m.m.mem_write(dst-1, b'~'*(n+2))
        m.w(R[0],dst)
        m.w(R[1],src)
        m.w(R[2],0x1234 if count is None else count)
        m.w(SP,0xefffc)
        m.put(0xefffc, END)
        m.run(sym['strcpy_' if count is None else 'strncpy_'])
        assert m.r(R[0])==dst
        rows.append([raw.hex(),count,m.r(R[1])-src,m.r(R[2]),bytes(m.m.mem_read(dst-1,n+2)).hex()])
path = Path('tests/watcom_copy.json')
data = (json.dumps(rows)+'\n').encode()
if '--write' in sys.argv:
    path.write_bytes(data)
assert path.read_bytes()==data
print(len(rows),'Watcom string copies')
