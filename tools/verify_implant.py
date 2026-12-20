"""Win386 IMPPAR and AMOIMP with the original AKID and x87 exponentiation."""
from pathlib import Path
from struct import pack,unpack
from subprocess import check_output
from tempfile import TemporaryDirectory
from unicorn import UC_HOOK_MEM_READ,UC_HOOK_MEM_WRITE,UC_MEM_READ
from win386 import Machine,R,SP,END,sym
from verify_init import spans
import sys,json

def native(name,ion,energy,dose,access):
    m=Machine()
    imp=name=='IMPPAR'
    args=list(range(0x90000,0x90038 if imp else 0x90018,4))
    for a in args:m.put(a,-1)
    m.put(args[int(imp)],ion)
    m.m.mem_write(args[int(not imp)],pack('<f',energy))
    if not imp:m.m.mem_write(args[2],pack('<f',dose))
    for reg,value in zip(R,args):m.w(reg,value)
    sp=0xf0000-4*(len(args)-3)
    m.w(SP,sp)
    for i,v in enumerate([END,*args[4:]]):m.put(sp+4*i,v)
    if access:
        def hook(uc,kind,a,n,value,user):
            if a<0xe0000:access[kind!=UC_MEM_READ].update(range(a,a+n))
        m.m.hook_add(UC_HOOK_MEM_READ|UC_HOOK_MEM_WRITE,hook)
    m.run(sym[name])
    count=12 if imp else 3
    return list(unpack('<'+'i'*count,m.m.mem_read(args[2 if imp else 3],4*count)))

def run():
    cases=[]
    for ion in range(1,8):
        for energy in [1,5,17.125,80,125.5,399.75,999.99994,1000]:
            cases.append(['IMPPAR',ion,energy,0])
        for energy in [5,999.99994,1000,1000.000061]:
            for dose in [0,1e16]:cases.append(['AMOIMP',ion,energy,dose])
    cases.extend([['IMPPAR',ion,e,0] for ion,e in [(1,5000),(2,1000.01),(7,4513.99),(7,4514),(7,7100)]])
    cases.append(['AMOIMP',0,1,1])
    actual=json.loads(check_output(['node','tests/implant_kernel.cjs','--read'],input=json.dumps(cases).encode()))
    vectors=[]
    traces={k:[set(),set()] for k in ['IMPPAR','AMOIMP']}
    errors={k:[0]*n for k,n in [('IMPPAR',12),('AMOIMP',3)]}
    for row,got in zip(cases,actual,strict=True):
        name,ion,e,d=row
        trace=traces[name] if e in (80,5,1000,4514) and ion in (1,2,6,7) else None
        expected=native(*row,trace)
        vectors.append([row,expected])
        for j,(a,b) in enumerate(zip(got,expected)):
            if a!=b:
                errors[name][j]=max(errors[name][j],abs(a-b))
                print(row,j,a,b,unpack('<ff',pack('<ii',a,b)))
    print('Maximum word differences',errors)
    assert all(not any(diffs) for diffs in errors.values())
    report=dict(vectors=vectors,maxWordDifference=errors,
        access={k:dict(readBytes=spans(r),writtenBytes=spans(w)) for k,(r,w) in traces.items()})
    path=Path('tests/implant_kernel.json')
    text=json.dumps(report,separators=(',',':'))+'\n'
    if '--write' in sys.argv:path.write_bytes(text.encode())
    else:assert path.read_text()==text
    if '--bench' in sys.argv:
        with TemporaryDirectory() as folder:
            old=Path(folder)/'base.cjs'
            old.write_bytes(check_output(['git','show','58b9729:src/kernel.js']))
            for p in [old,Path('src/kernel.js').resolve()]:
                print(check_output(['node','--expose-gc','tests/implant_kernel.cjs','--bench',p],text=True))

if __name__=='__main__':run()
