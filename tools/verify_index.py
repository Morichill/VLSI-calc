"""Compare IF@INDEX descriptors and IF@XINDEX raw CHARACTER pairs."""
from pathlib import Path
import json,sys
from lift import sym
from win386 import Machine,SP,END,R
m=Machine()
cases=[]
for s in ('',' ','  ','ABC','ABABA','a b','a\0b','\xff\x80','123456789','A'*79+'X'):
    for needle in ('',' ','A','ABA','BA','b','\0','\x80','X','X!','BC!'):
        for tail in ('!','?'):
            for d,ptr,data in [(0x90100,0x91000,s),(0x90200,0x92000,needle)]:
                m.put(d,ptr)
                m.put(d+4,len(data))
                m.m.mem_write(ptr,(data+tail+'#'*10).encode('latin1'))
            results=[]
            for name,args in [('IF@INDEX',[0x90100,0x90200]),('IF@XINDEX',[0x91000,0x92000,len(s),len(needle)])]:
                for reg,v in zip(R,args):m.w(reg,v)
                m.w(SP,0xefffc)
                m.put(0xefffc,END)
                m.run(sym[name])
                results.append(m.r(R[0]))
            assert results[0]==results[1]
            cases.append([s,needle,tail,results[0]])
path=Path('tests/watcom_index.json')
text=json.dumps(cases)+'\n'
if '--write' in sys.argv:path.write_bytes(text.encode())
else:assert path.read_text()==text
print(len(cases),'INDEX/XINDEX pairs')
