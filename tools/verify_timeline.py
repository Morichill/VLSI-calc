"""Compare time-line fields and scrolling with Win386, without a Win16 desktop."""
import json,sys
from pathlib import Path
from win386 import Machine,SP,sym,R

def trace(slot,row):
    m=Machine()
    calls=[]
    def arg(j):return m.word(m.r(SP)+4*j)
    def put():
        calls.append(['SETDLGITEMTEXT',arg(3),arg(2),m.string(arg(1))])
        m.ret(1,3)
    def get():
        calls.append(['GETDLGITEMTEXT',arg(4),arg(3),arg(1)])
        s=str(arg(3)).encode()
        m.m.mem_write(arg(2),s+b'\0')
        m.ret(len(s),4)
    m.hook('SETDLGITEMTEXT',put)
    m.hook('GETDLGITEMTEXT',get)
    m.hook('PEEKMESSAGE',lambda:m.ret(0,5))
    m.put(0x7ddae+slot*2,110+slot)
    count=0x7ddb4+4*slot
    m.put(count,row)
    m.w(R[0],slot)
    m.w(R[1],0x92000)
    m.m.mem_write(0x92000,bytes(range(48,108)))
    m.run(sym['SetTimeLine_'])
    return [slot,row,m.word(count),calls]

cases=[trace(slot,row) for slot in range(1,5) for row in range(7)]
path=Path('tests/timeline.json')
text=json.dumps(cases)+'\n'
if '--write' in sys.argv:path.write_bytes(text.encode())
else:assert path.read_text()==text
print('Win386 SetTimeLine_',len(cases))
