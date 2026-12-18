"""AMOIMP returns a dose or a percentage depending on the energy, before IMPLAN."""
from struct import pack, unpack, unpack_from
import json, subprocess
from pathlib import Path
from unicorn import Uc, UC_ARCH_X86, UC_MODE_32
from unicorn.x86_const import UC_X86_REG_EAX, UC_X86_REG_EDX, UC_X86_REG_EBX, UC_X86_REG_ECX, UC_X86_REG_ESP, UC_X86_REG_EIP, UC_X86_REG_FPTAG
from lift import sym, data

def run():
    uc=Uc(UC_ARCH_X86,UC_MODE_32)
    uc.mem_map(0,1<<20)
    uc.mem_write(0,data)
    assert unpack_from('<f',data,0x58708)[0]==1000
    expected={}
    probes=[]
    for ion,name in enumerate(['B','P','Sb','As','Ga','Al','BF2'],1):
        for e in (80,999.999,1000,1001):
            for d in (1e12,1e15,1e17):
                uc.mem_write(0x90000,pack('<Iff',ion,e,d)+bytes(12))
                for j,reg in enumerate((UC_X86_REG_EAX,UC_X86_REG_EDX,UC_X86_REG_EBX,UC_X86_REG_ECX)):
                    uc.reg_write(reg,0x90000+4*j)
                uc.mem_write(0xefff4,pack('<III',0xffff0,0x90010,0x90014))
                uc.reg_write(UC_X86_REG_ESP,0xefff4)
                uc.reg_write(UC_X86_REG_FPTAG,0xffff)
                uc.emu_start(sym['AMOIMP'],0xffff0,count=500)
                assert uc.reg_read(UC_X86_REG_EIP)==0xffff0
                result=list(unpack('<ffI',uc.mem_read(0x9000c,12)))
                if e>=1000:
                    assert result==[1,5,2]
                else:
                    assert result==[expected.setdefault(name,result[0]),0,1]
                probes.append([ion,e,d,result])
    js="""const k=require('./src/kernel')(),assert=require('node:assert/strict');
    for(const [ion,e,d,ref] of JSON.parse(require('fs').readFileSync(0,'utf8'))){
      const a=0x90000,i=a>>2;k.I[i]=ion;k.F[i+1]=e;k.F[i+2]=d;
      k.I.fill(0,i+3,i+6);
      k.invoke('AMOIMP',[a,a+4,a+8,a+12,a+16,a+20]);
      assert.deepEqual([k.F[i+3],k.F[i+4],k.I[i+5]],ref);
    }"""
    subprocess.run(['node','-e',js],input=json.dumps(probes).encode(),check=True)
    print('AMOIMP matched',len(probes),'calls')
    Path('src/amorphous.json').write_bytes((json.dumps(expected)+'\n').encode())
if __name__=='__main__':run()
