"""Replay all three DLMESS paths with real Watcom READ and in-memory records."""
import base64
import hashlib
import json
import re
from pathlib import Path
from struct import unpack
import subprocess
import sys
from verify_fortran import sequential_unit, watcom
from win386 import R, sym


FIXTURE=Path('tests/experimental_profiles.json')
KIT=['node','tests/experimental_profiles.cjs']
MODE=0x99000
STATUS=MODE+4


def recorded_words(machine,mode):
    word=machine.word
    def array(addr,n):
        assert 0<n<=401, n
        return unpack(f'<{n}I',machine.m.mem_read(addr,4*n))
    if mode==0:
        start=0
        for i in range(word(0x6d438)):
            end=word(0x6d408+4*i)
            species=word(0x6d3e0+4*i)
            yield species-2**32 if species>=2**31 else species
            yield end-start
            for base in (0x69b14,0x6a168):
                yield from array(base+4*start,end-start)
            start=end
    elif mode==2:
        yield from map(word,(0x6e520,0x6e524,0x6e528,0x6e530,0x6e534,0x6e538,0x6e540))
        yield from array(0x6dee0,word(0x6e538))
    else:
        yield from map(word,(0x74978,0x74994,0x749a0,0x749a4,0x749a8))
        for i in range(word(0x749a8)):
            yield word(0x749ac+4*i)
            yield word(0x6d5c0+4*i)
            for base in (0x6f820,0x71da0):
                yield from array(base+1600*i,word(0x749a4))


def original(image,mode,text,*,machine=None):
    m=machine if machine is not None else watcom()
    m.m.mem_write(0x67000,base64.b64decode(image))
    m.put(0x69654,4)
    m.put(MODE,mode)
    m.put(STATUS,0)
    records=text.splitlines()
    sequential_unit(m,4)
    count=0
    errors=[]
    def read():
        nonlocal count
        handle,buffer,width,_=map(m.r,R)
        assert handle==0xa0080
        if count==len(records):
            # FSetEof_ (1b950) sets these status fields in the file handle
            # and process. Let Watcom handle EOF, including blank trailing rows.
            m.put(handle+6,5)
            m.m.mem_write(0x64eec,b'\x05')
            m.ret(0)
            return
        data=records[count].encode('latin1')
        assert len(data)<=width
        m.m.mem_write(buffer,data)
        count+=1
        m.ret(len(data))
    def rewind():
        nonlocal count
        assert count==len(records)
        count=0
        m.put(0xa0086,0)
        m.m.mem_write(0x64eec,b'\0')
        m.put(0xa0014,1)
        m.put(0xa0018,0)
        m.put(0xa0024,0)
        m.m.mem_write(0xa0040,b'\0')
        m.ret(0)
    def error():
        rows=m.word(0x76db0)
        errors.append(' '.join(m.string(0x76dc0+80*i,80).strip() for i in range(rows)))
        m.ret()
    m.hook('FGetRec_',read)
    m.hook('RT@IORew',rewind)
    m.hook('StartErrDialog_',error)
    m.w(R[0],MODE)
    m.w(R[1],STATUS)
    m.run(sym['DLMESS'],timeout=180000000,count=150000000)
    assert m.word(STATUS)==len(errors)<=1
    if errors:
        return {'error':errors[0]}
    return {'words':list(recorded_words(m,mode))}


def digest(words):
    return hashlib.sha256(json.dumps(words,separators=(',',':')).encode()).hexdigest()


def main():
    cases=json.loads(subprocess.check_output([*KIT,'--inputs']))
    observed=json.loads(subprocess.check_output([*KIT,'--read']))
    reference=[]
    mismatches=[]
    for (name,kind,text),actual in zip(cases['samples'],observed,strict=True):
        assert name==actual['name']
        mode={'reference':0,'load':1,'htii':2,'film':2}[kind]
        try:
            expected=original(cases['images'][kind],mode,text)
        except AssertionError as error:
            raise AssertionError(name,error) from error
        if 'error' in expected:
            reference.append(dict(name=name,**expected))
            line=re.search(r'line (\d+)',expected['error'])[1]
            if not actual.get('error','').endswith('input.ref #'+line):
                mismatches.append((name,expected['error'],actual.get('error')))
            continue
        words=expected['words']
        reference.append(dict(name=name,count=len(words),digest=digest(words)))
        if 'error' in actual:
            mismatches.append((name,actual['error']))
        elif words!=actual['words']:
            diff=[(i,x,y) for i,(x,y) in enumerate(zip(words,actual['words'])) if x!=y]
            mismatches.append((name,len(words),len(actual['words']),len(diff),diff[:3]))
    for row in mismatches:
        print(row)
    print(len(reference),'cases,',sum(r.get('count',0) for r in reference),
          'state words,',sum('error' in r for r in reference),'errors,',len(mismatches),'differences')
    assert not mismatches
    if '--write' in sys.argv:
        FIXTURE.write_bytes((json.dumps(reference,indent=2)+'\n').encode())
    else:
        assert reference==json.loads(FIXTURE.read_bytes())


if __name__=='__main__':
    main()
