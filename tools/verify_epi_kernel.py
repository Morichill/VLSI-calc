"""Run EPI directly against the Win386 image, including its nested calls."""
import hashlib,json,sys
from pathlib import Path
from struct import unpack_from
from subprocess import check_output,run
from tempfile import TemporaryDirectory
from unicorn import UC_HOOK_MEM_READ,UC_HOOK_MEM_WRITE,UC_MEM_READ
from win386 import Machine,sym,R
from verify_init import spans

start,size=0x63840,0x347c0
addresses='69a78 69a88 74978 749a0 749a4 7af70 7af74 7af78 7af8c 7af90 7afb8 7afbc 7afc0 7aff0 7d694 7d698 7d69c 7d748 7d74c 7d750 7d754 7d770 7d774 7d778 7d77c 7d7e8 7d808 90000'.split()

def compare(name,before,after,steps):
    m=Machine()
    m.m.mem_write(0x67000,before[0x67000-start:])
    m.m.mem_write(start,before[:12])
    reads,writes=set(),set()
    def access(uc,kind,a,n,value,user):
        if a<0xe0000:
            (reads if kind==UC_MEM_READ else writes).update(range(a,a+n))
    m.m.hook_add(UC_HOOK_MEM_READ|UC_HOOK_MEM_WRITE,access)
    m.w(R[0],0x90000)
    m.w(R[1],0x90004)
    trace=[]
    m.hook(0x51b36,lambda:trace.append([unpack_from('<f',m.m.mem_read(a,4))[0] for a in (0x69a78,0x7d79c,0x74978)]))
    m.run(sym['EPI'])
    assert trace==steps,(name,trace[:2],steps[:2])
    expected=bytes(m.m.mem_read(start,12))+before[12:0x67000-start]+bytes(m.m.mem_read(0x67000,0x31000))
    assert all(0x63840<=a<0x6384c or 0x67000<=a<start+size for a in writes),spans(writes)
    if after!=expected:
        diff=[(hex(start+j),*map(lambda b:unpack_from('<f',b,j)[0],(after,expected)))
              for j in range(0,size,4) if after[j:j+4]!=expected[j:j+4]]
        raise AssertionError((name,len(diff),diff[:8]))
    return dict(steps=trace,outputs={'0x'+a:unpack_from('<I',expected,int(a,16)-start)[0] for a in addresses},
                sha256=hashlib.sha256(expected).hexdigest(),reads=spans(reads),writes=spans(writes),
                maxBitDifference=0)

if __name__=='__main__':
    data=check_output(['node','tests/epi_kernel.cjs','capture'])
    rows={}
    pos=0
    while pos<len(data):
        name=data[pos:pos+24].decode().rstrip('\0')
        count=unpack_from('<I',data,pos+24)[0]
        j=pos+28
        pos=j+2*size+12*count
        steps=[list(unpack_from('<fff',data,k)) for k in range(j+2*size,pos,12)]
        rows[name]=compare(name,data[j:j+size],data[j+size:j+2*size],steps)
    path=Path('tests/epi_kernel.json')
    text='{\n'+',\n'.join(json.dumps(k)+':'+json.dumps(v,separators=(',',':')) for k,v in rows.items())+'\n}\n'
    if '--write' in sys.argv:path.write_bytes(text.encode())
    else:assert path.read_text()==text
    print(len(rows),'Win386 EPI matches')
    if '--bench' in sys.argv:
        with TemporaryDirectory() as tmp:
            old=Path(tmp)/'old.cjs'
            old.write_bytes(check_output(['git','show','c34c0ee:src/kernel.js']))
            for path in (old,Path('src/kernel.js').resolve()):
                run(['node','--expose-gc','tests/epi_kernel.cjs','bench',str(path)],check=True)
