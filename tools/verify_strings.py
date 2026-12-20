"""Exercise real Watcom fixed-length strings, including embedded byte values."""
from pathlib import Path
import sys,json
from win386 import Machine,R,sym,SP

def sample(a,b):
    m=Machine()
    def run(name):
        for j,text in enumerate([a,b]):
            addr=0x90000+j*0x100
            m.m.mem_write(addr,text.encode('latin1'))
            m.put(addr+128,addr)
            m.put(addr+132,len(text))
            m.w(R[j],addr+128)
        m.w(SP,0xefffc)
        m.run(sym[name])
    run('RT@LexCmp')
    v=m.r(R[0])
    run('RT@Move')
    return [a,b,v if v<2**31 else v-2**32,bytes(m.m.mem_read(0x90000,len(a))).decode('latin1')]

samples=[' ','A','A ','A\t','A\0B','A\xa0','a','\xf1','\x01','ABC DEF ']
cases=[sample(a,b) for a in samples for b in samples]
path=Path('tests/watcom_strings.json')
text=json.dumps(cases)+'\n'
if '--write' in sys.argv:path.write_bytes(text.encode())
else:assert path.read_text()==text
print(len(cases),set(v for a,b,v,c in cases),cases[:9])
