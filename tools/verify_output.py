"""Run the original output routines up to the Watcom/Windows I/O boundary."""
import json,sys
from pathlib import Path
from struct import unpack_from,pack
from subprocess import check_output,run
from tempfile import TemporaryDirectory
from unicorn import UC_HOOK_MEM_READ,UC_HOOK_MEM_WRITE,UC_MEM_READ
from win386 import Machine,sym,R
from verify_init import spans

BASE,SIZE=0x67000,0x31000

def compare(record,before,actual):
    proc=record['proc']
    m=Machine()
    m.m.mem_write(BASE,before)
    trace=[]
    for ext in ('RT@Move','RT@Cat','RT@TCat','RT@SetFmt','RT@EndIO','RT@SetIntl','RT@OutINT4',
                'RT@SetUnit','RT@SetStat','RT@SetErr','RT@SetIOS','RT@OutCHAR','RT@FmtScan',
                'InitPrintWnd_','PrintWndLine_','OpenPrintWnd_','MACHIN','GFMT'):
        m.m.mem_write(sym[ext],b'\xc3')
    for ext in ('RT@IOClose','RT@IOWrite'):m.m.mem_write(sym[ext],b'\x31\xc0\xc3')
    m.m.mem_write(sym['OPPLOF'],b'\xc7\x02\x00\x00\x00\x00\xc3')
    m.m.mem_write(sym['FLUSHUNIT'],b'\xd9\xee\xc3')
    m.m.mem_write(sym['RT@OutREAL'],b'\xd9\x1d'+pack('<I',0xd0000)+b'\xc3')
    m.hook(sym['RT@OutREAL']+6,lambda:trace.append(['OutREAL',unpack_from('<f',m.m.mem_read(0xd0000,4))[0]]))
    for ext,op in [('RT@OutINT4','OutINT4'),('RT@SetFmt','SetFmt'),('PrintWndLine_','line')]:
        m.hook(ext,lambda op=op:trace.append([op,m.r(R[0])]))
    for reg,arg in zip(R,record['args']):m.w(reg,arg)
    reads,writes=set(),set()
    def access(uc,kind,a,n,value,user):
        if a<0xd0000:(reads if kind==UC_MEM_READ else writes).add((a,n))
    m.m.hook_add(UC_HOOK_MEM_READ|UC_HOOK_MEM_WRITE,access)
    m.run(sym[proc])
    events=record.pop('events')
    events=[[op,float(v)] for op,v in events]
    assert events==trace,(proc,record['i'],len(events),len(trace),next(((x,y) for x,y in zip(events,trace) if x!=y),None))
    def addresses(pairs):return {i for a,n in pairs for i in range(a,a+n)}
    written=addresses(writes)
    touched=sorted({a&~3 for a in written if BASE<=a<BASE+SIZE})
    words={}
    for a in touched:
        # AXIS initializes '10' at 4a491, then the host formatter writes
        # the exponent. With RT@EndIO stubbed these bytes are not a label.
        if proc=='PLOTER' and 0x816d0<=a<0x816e4:continue
        x=unpack_from('<i',actual,a-BASE)[0]
        # Mask adjacent bytes not written by this call (Fortran CHAR fields).
        original=m.m.mem_read(a,4)
        for j in range(4):
            if a+j not in written:original[j]=actual[a+j-BASE]
        y=unpack_from('<i',original)[0]
        assert x==y,(proc,record['i'],hex(a),x,y)
        words[hex(a)]=y
    return dict(record,words=words,eventsCompared=len(trace),reads=spans(addresses(reads)),
                writes=spans(written),maxWordDifference=0)

if __name__=='__main__':
    test='tests/output_kernel.cjs'
    data=check_output(['node',test,'capture'])
    rows={}
    pos=0
    while pos<len(data):
        length=unpack_from('<I',data,pos)[0]
        start=pos+4+length
        record=json.loads(data[pos+4:start])
        pos=start+2*SIZE
        rows.setdefault(record['proc'],[]).append(compare(record,data[start:start+SIZE],data[start+SIZE:pos]))
    path=Path('tests/output_kernel.json')
    text='{\n'+',\n'.join(json.dumps(k)+':[\n'+',\n'.join(json.dumps(x,separators=(',',':')) for x in v)+'\n]' for k,v in rows.items())+'\n}\n'
    if '--write' in sys.argv:path.write_bytes(text.encode())
    else:assert path.read_text()==text
    for name,v in rows.items():print(name,len(v),sum(x['eventsCompared'] for x in v))
    if '--bench' in sys.argv:
        with TemporaryDirectory() as tmp:
            old=Path(tmp)/'old.cjs'
            old.write_bytes(check_output(['git','show','337d47e:src/kernel.js']))
            run(['node',test,'previous',str(old)],check=True)
            for version in (old,Path('src/kernel.js').resolve()):
                run(['node','--expose-gc',test,'bench',str(version)],check=True)
