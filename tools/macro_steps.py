"""Isolated STEPS entries. Capture the macro unit separately from END cleanup."""
import json,subprocess,sys
from pathlib import Path
from win386 import Machine, R, SP, PC, sym

def capture(active,close):
    m=Machine()
    events=[]
    m.put(0x670c0,active)
    m.hook(0x235c3,lambda:m.w(PC,0x2360b))
    def io(name):
        def call():
            if name in ('SetUnit','SetFmt'):events.append([name,m.r(R[0])])
            elif name in ('IOWrite','IOClose'):events.append([name])
            m.ret(close if name=='IOClose' else 0)
        m.hook('RT@'+name,call)
    for key in ('SetUnit','SetFmt','IOWrite','EndIO','SetErr','SetStat','IOClose'):io(key)
    trace=[]
    for cmd in [98,98,99,99]:
        events.clear()
        m.w(SP,0xefffc)
        for j in range(3):
            m.w(R[j],0x90200+4*j)
            m.put(0x90200+4*j,0)
        m.put(0x697e0,cmd)
        before=m.word(0x670c0)
        m.run(sym['STEPS'],0x2360b)
        trace.append(dict(cmd=cmd,before=before,after=m.word(0x670c0),events=events.copy()))
    return dict(active=active,close=close,trace=trace)

rows=[capture(a,c) for a in [0,1] for c in [0,1]]
for row in rows:
    print(row)
path=Path('src/macroReference.js')
text='const macroReference='+json.dumps(rows,separators=(',',':'))+';\n'
if '--write' in sys.argv:path.write_bytes(text.encode())
else:assert text==path.read_text()
