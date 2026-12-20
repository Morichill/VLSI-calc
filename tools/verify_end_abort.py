"""Exercise EndAbortDialog_ in the original load image with simulated window handles."""
from pathlib import Path
import json,sys
from win386 import Machine,sym,R

def trace(slot,mask):
    m=Machine()
    calls=[]
    def record(name,n):
        from win386 import SP
        calls.append([name,*[m.word(m.r(SP)+4*i) for i in range(n,0,-1)]])
        m.ret(1,n)
    m.hook('ENABLEWINDOW',lambda:record('ENABLEWINDOW',2))
    m.hook('DESTROYWINDOW',lambda:record('DESTROYWINDOW',1))
    m.hook('_COVER_FREEPROCINSTANCE',lambda:record('FREE',1))
    m.put(0x7d836,91)
    for i in range(4):
        m.put(0x7dda0+4*i,1000+i)
        m.put(0x7ddb0+2*i,51+i if mask&(1<<i) else 0)
        m.put(0x7ddc8+2*i,1)
    m.w(R[0],slot)
    m.run(sym['EndAbortDialog_'])
    return [slot,mask,calls,[[m.word(base+2*i)&65535 for i in range(4)] for base in (0x7ddb0,0x7ddc8)]]

cases=[trace(slot,mask) for slot in range(1,5) for mask in range(16)]
path=Path('tests/end_abort.json')
text=json.dumps(cases)+'\n'
if '--write' in sys.argv:path.write_bytes(text.encode())
else:assert path.read_text()==text
print(len(cases),'EndAbortDialog cases',cases[1])
