"""Win386 INPUTDLGPROC and DeleteSteps_ control flow with isolated call boundaries."""
import json,sys
from pathlib import Path
from win386 import Machine, R, SP, BP, PC, sym, pack

def dialog(cmd,button,invalid=False):
    m=Machine()
    events=[]
    word=lambda a:m.word(a)&65535
    m.put(0x7d910,cmd)
    m.hook('GETFOCUS',lambda:m.ret(11))
    for name in ['fillcom_','FillDlg_','rdinp_']:
        m.hook(name,lambda key=name:(events.append(key),m.ret()))
    def check():
        final=m.word(m.r(R[1]))
        events.append('CHECK '+str(final))
        m.put(m.r(BP)-32,int(final and invalid))
        m.ret(count=4)
    m.hook('CHECK',check)
    def command(message,id):
        sp=0xefe00
        m.w(SP,sp)
        for offset,value in [(12,id),(16,message),(20,42)]:m.put(sp+offset,value)
        m.run(sym['INPUTDLGPROC'],0x1176b if message==0x110 else sym['ENDDIALOG'])
    command(0x110,0)
    before=word(0x7ded2)
    command(0x111,button)
    return dict(cmd=cmd,button=button,before=before,events=events,after=word(0x7ded2),
                reason=word(0x6146a),result=m.word(m.r(SP)+4))

def delete(anchor,focus,total):
    m=Machine()
    m.m.mem_write(0x61478,pack('<h',anchor))
    m.m.mem_write(0x7d918,pack('<hh',focus,total))
    copy=[]
    def move():
        copy.extend([m.r(R[1]),m.word(m.r(SP)+8),m.word(m.r(SP)+20)])
        m.ret(count=5)
    m.hook('CopyProcessSteps_',move)
    m.run(sym['DeleteSteps_'],0x12cad)
    return dict(anchor=anchor,focus=focus,total=total,copy=copy,cursor=m.word(0x7d918)&65535,left=m.word(0x7d91a)&65535)

rows=[dialog(9,2),dialog(14,1),dialog(16,1),dialog(14,1,True),dialog(0,2),
      delete(1,4,6),delete(5,2,6),delete(3,6,6),delete(0,6,6)]
for r in rows:print(r)
path=Path('src/editorReference.js')
text='const editorReference='+json.dumps(rows,separators=(',',':'))+';\n'
if '--write' in sys.argv:path.write_bytes(text.encode())
else:assert text==path.read_text()
