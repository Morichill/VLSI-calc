"""Probe IMPPAR directly in the supplied Win386 image, including the BF2 energy conversion."""
from pathlib import Path
from struct import pack,unpack,unpack_from
import json,subprocess
from unicorn import Uc,UC_ARCH_X86,UC_MODE_32
from unicorn.x86_const import (UC_X86_REG_EAX,UC_X86_REG_EDX,UC_X86_REG_EBX,UC_X86_REG_ECX,
                               UC_X86_REG_ESP,UC_X86_REG_FPCW,UC_X86_REG_FPTAG,UC_X86_REG_EIP)
from lift import data,sym

def probe():
    uc=Uc(UC_ARCH_X86,UC_MODE_32)
    uc.mem_map(0,1<<20)
    uc.mem_write(0,data)
    args=[0x69a70,0x698dc,*range(0x69a78,0x69aa8,4)]
    sp=0xf0000-44
    def evaluate(ion,energy):
        uc.mem_write(args[0],pack('<f',energy))
        uc.mem_write(args[1],pack('<i',ion))
        uc.mem_write(args[2],bytes(48))
        for reg,ptr in zip((UC_X86_REG_EAX,UC_X86_REG_EDX,UC_X86_REG_EBX,UC_X86_REG_ECX),args):
            uc.reg_write(reg,ptr)
        uc.mem_write(sp,pack('<11I',0xffff0,*args[4:]))
        uc.reg_write(UC_X86_REG_ESP,sp)
        uc.reg_write(UC_X86_REG_FPCW,0x37f)
        uc.reg_write(UC_X86_REG_FPTAG,0xffff)
        uc.emu_start(sym['IMPPAR'],0xffff0,timeout=3000000,count=3000000)
        assert uc.reg_read(UC_X86_REG_EIP)==0xffff0 and uc.reg_read(UC_X86_REG_ESP)==0xf0000,(ion,energy,hex(uc.reg_read(UC_X86_REG_EIP)),hex(uc.reg_read(UC_X86_REG_ESP)))
        return unpack('<12f',uc.mem_read(args[2],48))

    knots=unpack_from('<26f',data,0x61b0c)
    scale=unpack_from('<f',data,0x585c8)[0]
    out={}
    tests=[]
    for ion,symbol in enumerate(['B','P','Sb','As','Ga','Al','BF2'],1):
        grid=list(knots)
        if ion==1:grid.extend([1500,2000,3000,4000,5000])
        if ion==7:grid=sorted(set([5,80,7100,*[round(x*scale,3) for x in knots[1:]]]))
        out[symbol]=[[e,*evaluate(ion,e)] for e in grid]
        for energy in grid+[(x+y)/2 for x,y in zip(grid,grid[1:])]:
            tests.append([ion,energy,*evaluate(ion,energy)])
    js="""const k=require('./src/kernel')();
const rows=JSON.parse(require('fs').readFileSync(0,'utf8'));
console.log(JSON.stringify(rows.map(([ion,E])=>{
  k.I[0x698dc>>2]=ion;k.F[0x69a70>>2]=E;
  k.F.fill(0,0x69a78>>2,0x69aa8>>2);
  k.invoke('IMPPAR',[0x69a70,0x698dc,...Array.from({length:12},(_,j)=>0x69a78+4*j)]);
  return Array.from(k.F.slice(0x69a78>>2,0x69aa8>>2));
})))"""
    got=json.loads(subprocess.check_output(['node','-e',js],input=json.dumps(tests).encode()))
    delta=[(row[:2],i,x,y) for row,result in zip(tests,got,strict=True)
           for i,(x,y) in enumerate(zip(row[2:],result,strict=True)) if x!=y]
    print(len(tests),'samples,',len(tests)*12,'values,',len(delta),'differences',delta[:5])
    assert not delta
    Path('src/ranges.json').write_bytes((json.dumps(out,separators=(',',':'))+'\n').encode())
if __name__=='__main__':probe()
