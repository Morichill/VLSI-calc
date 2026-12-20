"""Compare the six electrical procedures directly at the Watcom call boundary."""
import hashlib,json,sys
from pathlib import Path
from struct import pack,unpack_from
from subprocess import check_output,run
from tempfile import TemporaryDirectory
from unicorn import UC_HOOK_MEM_READ,UC_HOOK_MEM_WRITE,UC_MEM_READ
from win386 import Machine,sym,R
from verify_init import spans

BASE,SIZE=0x67000,0x31000

def compare(header,before,actual,descriptor):
    name,index,row,args,scalar=header
    m=Machine()
    m.m.mem_write(BASE,before)
    for ext in ['RT@Move','SetSensiInfo_','SENOUT','EndAbortDialog_','StartErrDialog_']:
        m.m.mem_write(sym[ext],b'\xc3')
    for r,v in zip(R,args):m.w(r,v)
    if scalar:
        m.put(0xefffc,0xfffea)
        m.m.mem_write(0xfffea,b'\xd9\x1d'+pack('<I',0x90400))
    reads,writes=set(),set()
    def access(uc,kind,a,n,value,user):
        if a<0xe0000:(reads if kind==UC_MEM_READ else writes).add((a,n))
    m.m.hook_add(UC_HOOK_MEM_READ|UC_HOOK_MEM_WRITE,access)
    m.run(sym[name])
    expected=bytes(m.m.mem_read(BASE,SIZE))
    # POISSO keeps two work vectors beyond the physical outputs. Compare
    # every word, retaining each one-ULP discrepancy instead of hiding it.
    scratch={}
    if actual!=expected:
        diff=[(hex(BASE+k),actual[k:k+4].hex(),expected[k:k+4].hex()) for k in range(0,SIZE,4)
              if actual[k:k+4]!=expected[k:k+4]]
        for a,x,y in diff:
            bits=lambda v:int.from_bytes(bytes.fromhex(v),'little')
            delta=bits(x)-bits(y)
            assert 0x7a2e0<=int(a,16)<0x7af60 and abs(delta)==1,(header,len(diff),a,x,y)
            scratch[a]=delta
        print(name,index,len(diff),'workspace differences')
    for a,n in writes:
        if BASE<=a and a+n<=BASE+SIZE:continue
        assert a==0x635bc and descriptor==m.m.mem_read(a,n),(name,hex(a),n)
    def regions(events):
        return spans({i for a,n in events for i in range(a,a+n)})
    addresses=[0x90400] if scalar else [0x90204,0x90208,0x9020c] if name=='CHASUM' else [
        0x75410,0x75414,0x75418,0x7546c,0x76ca4,0x76a10,0x755b4,*range(0x75610,0x756b0,4)]
    if name=='ANPASS':addresses=[0x90000,0x90004]
    if name=='SENSIT':
        addresses.extend([0x755b0,0x76d50,0x90000])
        addresses.extend(0x75700+80*i+4*j for i in range(40) for j in range(2))
    if name in ('RESDEP','SESTRT','UTH'):
        node=m.word(0x749a0)
        addresses.extend(a+4*node for a in (0x770e0,0x77720,0x783a0,0x789e0,0x79020))
    return dict(input=row,outputs={hex(a):unpack_from('<i',expected,a-BASE)[0] for a in addresses},
                digest=hashlib.sha256(actual).hexdigest(),nativeDigest=hashlib.sha256(expected).hexdigest(),reads=regions(reads),writes=regions(writes),
                workspaceULP=scratch,maxOutputULP=0)

if __name__=='__main__':
    test='tests/electrical_kernel.cjs'
    data=check_output(['node',test,'capture'])
    size=128+2*SIZE+4
    rows={}
    for pos in range(0,len(data),size):
        start=pos+128
        header=json.loads(data[pos:start].rstrip(b'\0'))
        group=rows.setdefault(header[0],[])
        assert len(group)==header[1]
        group.append(compare(header,data[start:start+SIZE],data[start+SIZE:start+2*SIZE],data[start+2*SIZE:pos+size]))
    text='{\n'+',\n'.join(json.dumps(k)+':[\n'+',\n'.join(json.dumps(x,separators=(',',':')) for x in v)+'\n]' for k,v in rows.items())+'\n}\n'
    path=Path('tests/electrical_kernel.json')
    if '--write' in sys.argv:path.write_bytes(text.encode())
    else:assert path.read_text()==text
    print({k:len(v) for k,v in rows.items()})
    if '--bench' in sys.argv:
        with TemporaryDirectory() as tmp:
            old=Path(tmp)/'old.cjs'
            old.write_bytes(check_output(['git','show','e6da54e:src/kernel.js']))
            for version in (old,Path('src/kernel.js').resolve()):
                for name in rows:
                    run(['node','--expose-gc',test,'bench',str(version),name],check=True)
