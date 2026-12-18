"""Compare FNI(T in Celsius) and ARRHEN(prefactor, exponent) to the original x87 results."""
from struct import pack,unpack
import json,subprocess
from pathlib import Path
from unicorn import Uc,UC_ARCH_X86,UC_MODE_32
from unicorn.x86_const import UC_X86_REG_EAX,UC_X86_REG_EDX,UC_X86_REG_EBX,UC_X86_REG_ESP,UC_X86_REG_EIP,UC_X86_REG_FPCW,UC_X86_REG_FPTAG
from lift import data,sym

def run():
    uc=Uc(UC_ARCH_X86,UC_MODE_32)
    uc.mem_map(0,1<<20)
    uc.mem_write(0,data)
    def call(name,args,scalar):
        for reg,value in zip((UC_X86_REG_EAX,UC_X86_REG_EDX,UC_X86_REG_EBX),args):
            uc.reg_write(reg,value)
        uc.reg_write(UC_X86_REG_ESP,0xefffc)
        uc.mem_write(0xefffc,pack('<I',0xfffea if scalar else 0xffff0))
        uc.reg_write(UC_X86_REG_FPCW,0x37f)
        uc.reg_write(UC_X86_REG_FPTAG,0xffff)
        uc.emu_start(sym[name],0xffff0,timeout=3000000,count=1000000)
        assert uc.reg_read(UC_X86_REG_EIP)==0xffff0
    # Store ST(0) at a scratch address after a normal return.
    uc.mem_write(0xfffea,b'\xd9\x1d'+pack('<I',0x90400))
    rows=[]
    def scalar(name,values):
        args=[0x90200+4*i for i in range(len(values))]
        for a,v in zip(args,values):
            uc.mem_write(a,pack('<f',v))
        call(name,args,True)
        rows.append([name,values,unpack('<f',uc.mem_read(0x90400,4))[0]])
    for t in [0,20,25,26.85,*range(100,1401,25)]:
        scalar('FNI',[t])
    for factor in [0,-1,1,1e-15,1e16,1e25]:
        for exponent in [-150,-72,-71,-70,-4,0,4,70,71,72,150]:
            scalar('ARRHEN',[factor,exponent])
    js="""const k=require('./src/kernel')();
    const rows=JSON.parse(require('fs').readFileSync(0,'utf8'));
    console.log(JSON.stringify(rows.map(([name,values])=>{
        const args=values.map((v,i)=>{const addr=0x90200+4*i;k.F[addr>>2]=v;return addr});
        return new Uint32Array(new Float32Array([k.invoke(name,args)]).buffer)[0];
    })))"""
    got=json.loads(subprocess.check_output(['node','-e',js],input=json.dumps(rows).encode()))
    errors=[(r,v) for r,v in zip(rows,got,strict=True) if pack("<f",r[2])!=pack("<I",v)]
    assert not errors,(len(errors),errors[:5])
    print(len(rows),'scalar Float32 results matched')
    Path('src/thermalRef.json').write_bytes((json.dumps(rows)+'\n').encode())
if __name__=='__main__':run()
