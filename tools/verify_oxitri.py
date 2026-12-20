"""Run OXITRI directly against the Win386 image, including its nested calls."""
import hashlib,json,sys
from pathlib import Path
from struct import unpack_from
from subprocess import check_output,run
from tempfile import TemporaryDirectory
from unicorn import UC_HOOK_MEM_READ,UC_HOOK_MEM_WRITE,UC_MEM_READ
from win386 import Machine,sym,R,SP,END
from verify_init import spans

start,size=0x67000,0x31000
addresses='7a920 770e0 77720 783a0 84bf0'.split()

def compare(name,before,after):
    m=Machine()
    m.m.mem_write(start,before)
    reads,writes=set(),set()
    def access(uc,kind,a,n,value,user):
        if a<0xe0000:
            (reads if kind==UC_MEM_READ else writes).update(range(a,a+n))
    m.m.hook_add(UC_HOOK_MEM_READ|UC_HOOK_MEM_WRITE,access)
    args=[0x90000,0x90004,0x6f820,0x7a920,0x770e0,0x77720,0x90008,0x9000c,0x6dee0,0x90010,0x783a0]
    for r,a in zip(R,args):m.w(r,a)
    m.w(SP,0xeffe0)
    for j,a in enumerate([END]+args[4:]):m.put(0xeffe0+4*j,a)
    m.run(sym['OXITRI'])
    expected=bytes(m.m.mem_read(start,size))
    assert all(start<=a<start+size for a in writes),spans(writes)
    if after!=expected:
        diff=[(hex(start+j),*map(lambda b:unpack_from('<f',b,j)[0],(after,expected)))
              for j in range(0,size,4) if after[j:j+4]!=expected[j:j+4]]
        raise AssertionError((name,len(diff),diff[:8]))
    return dict(outputs={'0x'+a:unpack_from('<I',expected,int(a,16)-start)[0] for a in addresses},
                sha256=hashlib.sha256(expected).hexdigest(),reads=spans(reads),writes=spans(writes),
                maxBitDifference=0)

if __name__=='__main__':
    data=check_output(['node','tests/oxitri.cjs','capture'])
    rows={}
    for pos in range(0,len(data),24+2*size):
        name=data[pos:pos+24].decode().strip()
        j=pos+24
        rows[name]=compare(name,data[j:j+size],data[j+size:j+2*size])
    path=Path('tests/oxitri.json')
    text='{\n'+',\n'.join(json.dumps(k)+':'+json.dumps(v,separators=(',',':')) for k,v in rows.items())+'\n}\n'
    if '--write' in sys.argv:path.write_bytes(text.encode())
    else:assert path.read_text()==text
    print(len(rows),'Win386 OXITRI matches')
    if '--bench' in sys.argv:
        with TemporaryDirectory() as tmp:
            old=Path(tmp)/'old.cjs'
            old.write_bytes(check_output(['git','show','700e3c9:src/kernel.js']))
            for path in (old,Path('src/kernel.js').resolve()):
                run(['node','--expose-gc','tests/oxitri.cjs','bench',str(path)],check=True)
