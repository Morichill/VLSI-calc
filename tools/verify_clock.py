"""Test the date/time formatter of MACHIN with deterministic local clock samples."""
from pathlib import Path
from struct import pack, unpack
import subprocess
import json
from unicorn import Uc, UC_ARCH_X86, UC_MODE_32, UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_EAX, UC_X86_REG_EDX, UC_X86_REG_EBX, UC_X86_REG_ESP, UC_X86_REG_EIP
from lift import data, sym

def native(sample):
    uc=Uc(UC_ARCH_X86,UC_MODE_32)
    uc.mem_map(0,1<<20)
    uc.mem_write(0,data)
    uc.reg_write(UC_X86_REG_ESP,0xef000)
    def clock(emu,addr,size,unused):
        start=0 if addr==sym['GETDAT'] else 3
        for reg,val in zip((UC_X86_REG_EAX,UC_X86_REG_EDX,UC_X86_REG_EBX),sample[start:start+3]):
            emu.mem_write(emu.reg_read(reg),pack('<H',val))
    def move(emu,addr,size,unused):
        def pair(reg):
            return unpack('<II',emu.mem_read(emu.reg_read(reg),8))
        dst,n=pair(UC_X86_REG_EAX)
        src,m=pair(UC_X86_REG_EDX)
        assert n<=9 and m<=9
        emu.mem_write(dst,bytes(emu.mem_read(src,m))[:n].ljust(n,b' '))
    for name,func in [('GETDAT',clock),('GETTIM',clock),('RT@Move',move)]:
        addr=sym[name]
        uc.mem_write(addr,bytes([195]))
        uc.hook_add(UC_HOOK_CODE,func,begin=addr,end=addr)
    uc.emu_start(0x20e51,0x21351,timeout=2000000,count=2000)
    assert uc.reg_read(UC_X86_REG_EIP)==0x21351
    return bytes(uc.mem_read(0x69639,17)).decode('ascii')

if __name__=='__main__':
    samples=[[1996,i,2*i,i,2*i,4*i] for i in range(1,13)]+[[2010,9,8,10,34,8],[2026,12,17,0,0,0],[2000,1,1,23,59,59]]
    expected=[native(d) for d in samples]
    print(expected)
    js="""const kernel=require('./src/kernel')(),rows=JSON.parse(process.argv[1]);
    console.log(JSON.stringify(rows.map(([y,m,d,h,i,s])=>{
      kernel.io.stamp(new Date(y,m-1,d,h,i,s));
      return Buffer.from(kernel.I.buffer,0x69639,17).toString('ascii');
    })))"""
    actual=json.loads(subprocess.check_output(['node','-e',js,json.dumps(samples)],cwd=Path(__file__).resolve().parents[1]))
    assert actual==expected,(actual,expected)
    print('MACHIN clock cases:',len(samples))
