"""Independent EXE comparisons for the portable CHARACTER and GFMT procedures."""
from struct import pack, unpack
import json, subprocess
from verify_fortran import watcom
from win386 import R, SP, sym

def verify():
    cases=[]
    for x in [.0099995,.099995,.99995,1,9.9995,10,99.995,100,999.95,1000]:
        bits=unpack('<I',pack('<f',x))[0]
        for d in range(-3,4):
            a=unpack('<f',pack('<I',bits+d))[0]
            cases.extend([a,-a])
    cases.extend([0,1e-35,-1e35])
    words=['',' ','  ',' ab ', '   text','AB   ','\t   ','  \t ', ' '*79+'z', ' '*80]
    m=watcom()
    desc,buf=0x90200,0x90210
    m.put(desc,buf)
    def invoke(name):
        m.w(SP,0xefffc)
        m.w(R[0],0x90000 if name=='GFMT' else desc)
        m.w(R[1],desc)
        m.run(sym[name])
        return m.r(R[0])
    expected=[]
    for x in cases:
        m.put(desc+4,9)
        m.m.mem_write(0x90000,pack('<f',x))
        invoke('GFMT')
        expected.append(m.string(buf,9))
    for word in words:
        m.put(desc+4,len(word))
        m.m.mem_write(buf,word.encode())
        expected.append([invoke('ISTRT'),invoke('NBLEN')])
    js="""const k=require('./src/kernel')(),b=Buffer.from(k.I.buffer),d=0x90200;
    const [cases,words]=JSON.parse(process.argv[1]);
    k.I[d>>2]=d+16;k.I[(d+4)>>2]=9;
    console.log(JSON.stringify([...cases.map(x=>{
      k.F[0x90000>>2]=x;k.invoke('GFMT',[0x90000,d]);return b.toString('ascii',d+16,d+25)
    }),...words.map(w=>{
      k.I[(d+4)>>2]=w.length;b.write(w,d+16);return ['ISTRT','NBLEN'].map(n=>k.invoke(n,[d]))
    })]))"""
    actual=json.loads(subprocess.check_output(['node','-e',js,json.dumps([cases,words])]))
    assert actual==expected,[(x,a,e) for x,a,e in zip(cases+words,actual,expected) if a!=e][:10]
    print(len(cases),'formats and',len(words)*2,'character positions matched Win386')

if __name__=='__main__':verify()
