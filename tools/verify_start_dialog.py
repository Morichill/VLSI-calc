"""Trace StartDialog_ with synthetic window handles, without entering Win16."""
import json,sys
from pathlib import Path
from win386 import Machine,sym,R,SP

def trace(slot,mask,created):
    m=Machine()
    events=[]
    def args(n):
        return [m.word(m.r(SP)+4*i) for i in range(n,0,-1)]
    def enable():
        events.append(['ENABLEWINDOW',*args(2)])
        m.ret(1,2)
    def make():
        selector,proc,instance=args(3)
        events.append(['MAKE',proc,instance])
        m.ret(0x80001000+slot,3)
    def create():
        instance,name,parent,proc=args(4)
        events.append(['CREATE',instance,m.string(name),parent,proc])
        m.ret(created,4)
    m.hook('ENABLEWINDOW',enable)
    m.hook('_COVER_MAKEPROCINSTANCE',make)
    m.hook('_COVER_CREATEDIALOG',create)
    m.put(0x7d832,92)
    m.put(0x7d836,91)
    for j in range(4):
        m.put(0x7ddb0+2*j,51+j if mask&(1<<j) else 0)
    m.w(R[0],slot)
    m.run(sym['StartDialog_'])
    return [slot,mask,created,events,m.word(0x7ddd4),m.word(0x7dd9c+4*slot),
            [m.word(0x7ddb0+2*j)&65535 for j in range(4)]]

cases=[trace(slot,mask,handle) for slot in range(1,5) for mask in range(16) for handle in (0,333)]
path=Path('tests/start_dialog.json')
text=json.dumps(cases)+'\n'
if '--write' in sys.argv:path.write_bytes(text.encode())
else:assert path.read_text()==text
print(len(cases),[row[3] for row in cases[1::32]])
