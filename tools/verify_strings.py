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

def concatenate(name,width,parts):
    m=Machine()
    m.m.mem_write(0x90000,b'#'*24)
    sp=0xeff00
    m.w(SP,sp)
    m.put(sp,0xffff0)
    m.put(sp+4,len(parts))
    for i,text in enumerate(['']+parts):
        addr=0x90000+i*256
        if text:m.m.mem_write(addr,text.encode('latin1'))
        m.put(addr+128,addr)
        m.put(addr+132,len(text) if i else width)
        m.put(sp+8+4*i,addr+128)
    m.run(sym['RT@'+name])
    return [name,width,parts,m.word(0x90084),bytes(m.m.mem_read(0x90000,24)).decode('latin1')]

cases=[concatenate(name,w,parts) for name in ['Cat','TCat'] for w in [0,1,3,5,10,16]
       for parts in [[],[''],['A','B '],['A\0B','\xff'],['','\t','C','D'],['ABC',' DEF ',' G']]]
path=Path('tests/watcom_concat.json')
text=json.dumps(cases)+'\n'
if '--write' in sys.argv:path.write_bytes(text.encode())
else:assert path.read_text()==text
print(len(cases),'concatenations')

# The common 167BE routine reads forward in dwords, then single bytes.
m=Machine()
cases=[]
for name in ['Move','Cat','TCat']:
    for delta in [-5,-1,0,1,2,3,4,5,8]:
        for length in [0,2,3,4,5,7,8,11,16]:
            width=13
            m.m.mem_write(0x90000,bytes(range(40)))
            m.put(0x90100,0x90008+delta)
            m.put(0x90104,width)
            m.put(0x90200,0x90008)
            m.put(0x90204,length)
            sp=0xeff00
            m.w(SP,sp)
            m.put(sp,0xffff0)
            m.put(sp+4,1)
            for i,desc in enumerate([0x90100,0x90200]):
                m.w(R[i],desc)
                m.put(sp+8+4*i,desc)
            m.run(sym['RT@'+name])
            cases.append([name,delta,length,m.word(0x90104),bytes(m.m.mem_read(0x90000,40)).hex()])
path=Path('tests/watcom_overlap.json')
text=json.dumps(cases)+'\n'
if '--write' in sys.argv:path.write_bytes(text.encode())
else:assert path.read_text()==text
print(len(cases),'overlapping string copies')
