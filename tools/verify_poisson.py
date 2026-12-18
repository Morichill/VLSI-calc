"""Verify RESDEP's two temporary Poisson states before arrays are reused."""
from collections import Counter
from struct import unpack_from
from unicorn import UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_ESP
from verify import check

counts=Counter()

def trace(uc,path):
    frames=path.read_bytes() if path.exists() else b''
    pos=0

    def compare(em,addr,size,unused):
        nonlocal pos
        status=unpack_from('<i',em.mem_read(em.reg_read(UC_X86_REG_ESP)+0x12c,4))[0]
        assert unpack_from('<Ii',frames,pos)==(addr,status)
        pos+=8
        for base in (0x770e0,0x77720,0x783a0):
            expected=em.mem_read(base,1600)
            actual=frames[pos:pos+1600]
            assert actual==expected,(hex(addr),hex(base),pos)
            pos+=1600
        counts[hex(addr),status]+=1

    for site in (0x42320,0x426dc):
        uc.hook_add(UC_HOOK_CODE,compare,begin=site,end=site)

    def finish():
        assert pos==len(frames),(pos,len(frames),frames[:8],counts)
    return finish

if __name__=='__main__':
    for element in ('B','P','As'):
        for concentration in ('1e14','1e16','1e18'):
            recipe=f'GRID DXSI=.01 XMAX=2;SUBSTR ELEM={element} CONC={concentration}'
            check(recipe+';DEPOSIT OXTHI=.05',poisson=trace)
            implant='P' if element=='B' else 'B'
            check(recipe+f';IMPLANT ELEM={implant} ENERGY=100 DOSE=1e14;DEPOSIT OXTHI=.03',poisson=trace)
    print('POISSO',counts,'words',sum(counts.values())*1200)
    assert all(any(a==site and code<=0 for a,code in counts) for site in ('0x42320','0x426dc'))
