"""Exercise STEPS' END branch and MACOFF with substituted Watcom I/O."""
from win386 import Machine, R, SP, PC, sym
import subprocess,json

def trace(cmd,active,status):
    m=Machine()
    formats=[]
    m.w(SP,0xefe00)
    m.put(0x697e0,cmd)
    m.put(0x670c0,active)
    def fmt():
        formats.append(m.r(R[0]))
        m.ret()
    for name in ('SetUnit','IOWrite','EndIO','SetErr','SetStat','IOClose'):
        m.hook('RT@'+name,lambda:m.ret())
    m.hook('RT@SetFmt',fmt)
    m.hook(0x235c3,lambda:m.w(PC,0x2360b))
    if status==-1:
        m.run(0x2359b,0x2360b)
    else:
        m.put(m.r(SP),0xffff0)
        m.w(R[0],0x90400)
        m.w(R[1],0x670c0)
        m.put(0x90400,status)
        m.run(sym['MACOFF'])
    return [m.word(0x670c0),formats]

assert trace(98,1,-1)==[1,[]]
assert trace(99,0,-1)==[0,[]]
js="""const create=require('./src/kernel');
console.log(JSON.stringify([-1,0,1].map(status=>{
 const {I,io,invoke}=create();io.start();io.trace=[];
 I[0x670c0/4]=1;I[0x90400/4]=status;invoke('MACOFF',[0x90400,0x670c0]);
 return [I[0x670c0/4],io.trace.map(x=>x[1])];
})))"""
assert [trace(99,1,i) for i in [-1,0,1]]==json.loads(subprocess.check_output(['node','-e',js]))
print('STEPS 98/99, MACOFF flag and output formats matched')
