"""Exercise integer conversion and case handling in the original runtime."""
from pathlib import Path
import json,sys
from win386 import Machine,R,SP,END,sym

m=Machine()
def call(name,arg):
    m.w(R[0],arg&0xffffffff)
    m.w(SP,0xefffc)
    m.put(0xefffc,END)
    m.run(sym[name])
    v=m.r(R[0])
    return v if v<2**31 else v-2**32

out={'integer':[],'letters':[],'upper':[]}
ptr=0x90001
samples=['','+','-','--1','  - 4','12.3','1e2','0x10','+2147483647','2147483648',
         '-2147483649','4294967296','9'*100,'12\0'+'34','\t\n\v\f\r  -42Z']
for s in samples+[chr(i)+'73' for i in range(256)]:
    m.m.mem_write(ptr,s.encode('latin1')+b'\0')
    out['integer'].append([s,call('atoi_',ptr)])
for code in [-2147483648,-1,*range(257),2147483647]:
    out['letters'].append([code,call('toupper_',code),call('tolower_',code)])
for s in ['','aZ_09','a\0b',*samples,''.join(map(chr,range(1,256)))]:
    m.m.mem_write(ptr,s.encode('latin1')+b'\0#')
    assert call('strupr_',ptr)==ptr
    out['upper'].append([s,bytes(m.m.mem_read(ptr,len(s)+2)).decode('latin1')])
path=Path('tests/watcom_atoi.json')
text=json.dumps(out)+'\n'
if '--write' in sys.argv:path.write_bytes(text.encode())
else:assert path.read_text()==text
print({k:len(v) for k,v in out.items()})
