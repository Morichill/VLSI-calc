"""Direct thermal calls on Win386. Compare every written byte outside the call stack."""
import hashlib,json,sys
from pathlib import Path
from struct import unpack_from
from subprocess import check_output,run
from tempfile import TemporaryDirectory
from unicorn import UC_HOOK_MEM_READ,UC_HOOK_MEM_WRITE,UC_MEM_READ
from win386 import Machine,sym,R,SP,END
from verify_init import spans

addresses='69a78 69a88 74978 749a0 749a4 7af70 7af74 7af78 7af8c 7af90 7afb8 7afbc 7afc0 7aff0 7d694 7d698 7d69c 7d748 7d74c 7d750 7d754 7d770 7d774 7d778 7d77c 7d7e8 7d808 90000'.split()

def verify(proc,suite,revision):
    timed=proc in ('OXID2','EPI')
    start=0x63840 if timed else 0x67000
    size=0x98000-start
    outputs='7a920 770e0 77720 783a0 84bf0'.split() if proc=='OXITRI' else addresses
    data=check_output(['node',f'tests/{suite}.cjs','capture'])
    pos=0
    rows={}
    while pos<len(data):
        name=data[pos:pos+24].decode().rstrip('\0 ')
        count=unpack_from('<I',data,pos+24)[0] if timed else 0
        j=pos+(28 if timed else 24)
        pos=j+2*size+12*count
        steps=[list(unpack_from('<fff',data,k)) for k in range(j+2*size,pos,12)]
        before,after=data[j:j+size],data[j+size:j+2*size]
        m=Machine()
        m.m.mem_write(0x67000,before[0x67000-start:])
        if timed:m.m.mem_write(start,before[:12])
        reads,writes=set(),set()
        def access(uc,kind,a,n,value,user):
            if a<0xe0000:
                (reads if kind==UC_MEM_READ else writes).update(range(a,a+n))
        m.m.hook_add(UC_HOOK_MEM_READ|UC_HOOK_MEM_WRITE,access)
        m.w(R[0],0x90000)
        trace=[]
        if timed:
            m.w(R[1],0x90004)
            m.hook(0x51b36,lambda:trace.append([unpack_from('<f',m.m.mem_read(a,4))[0]
                                               for a in (0x69a78,0x7d79c,0x74978)]))
        if proc=='OXITRI':
            args=[0x90000,0x90004,0x6f820,0x7a920,0x770e0,0x77720,0x90008,0x9000c,0x6dee0,0x90010,0x783a0]
            for r,a in zip(R,args):m.w(r,a)
            m.w(SP,0xeffe0)
            for k,a in enumerate([END]+args[4:]):m.put(0xeffe0+4*k,a)
        m.run(sym[proc])
        assert trace==steps,(name,trace[:2],steps[:2])
        assert all((timed and start<=a<start+12) or 0x67000<=a<0x98000 for a in writes),spans(writes)
        expected=bytes(m.m.mem_read(0x67000,0x31000))
        if timed:expected=bytes(m.m.mem_read(start,12))+before[12:0x67000-start]+expected
        if after!=expected:
            diff=[(hex(start+k),after[k:k+4].hex(),expected[k:k+4].hex())
                  for k in range(0,size,4) if after[k:k+4]!=expected[k:k+4]]
            raise AssertionError((name,len(diff),diff[:8]))
        row={'steps':trace} if timed else {}
        row.update(outputs={'0x'+a:unpack_from('<I',expected,int(a,16)-start)[0] for a in outputs},
                   sha256=hashlib.sha256(expected).hexdigest(),reads=spans(reads),writes=spans(writes),
                   maxBitDifference=0)
        rows[name]=row
    path=Path(f'tests/{suite}.json')
    text='{\n'+',\n'.join(json.dumps(k)+':'+json.dumps(v,separators=(',',':')) for k,v in rows.items())+'\n}\n'
    if '--write' in sys.argv:path.write_bytes(text.encode())
    else:assert path.read_text()==text
    print(len(rows),'Win386',proc,'matches')
    if '--bench' in sys.argv:
        with TemporaryDirectory() as tmp:
            old=Path(tmp)/'old.cjs'
            old.write_bytes(check_output(['git','show',revision+':src/kernel.js']))
            for path in (old,Path('src/kernel.js').resolve()):
                run(['node','--expose-gc',f'tests/{suite}.cjs','bench',str(path)],check=True)
