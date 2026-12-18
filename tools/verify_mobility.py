"""Exercise the legacy UMOD entry point independently of SESTRT."""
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
    for name in ('RT@Move','RT@Cat','MACHIN','DocuOutput_','ShowDocu_'):
        uc.mem_write(sym[name],b'\xc3')
    def call(name,args,scalar):
        for reg,value in zip((UC_X86_REG_EAX,UC_X86_REG_EDX,UC_X86_REG_EBX),args):
            uc.reg_write(reg,value)
        uc.reg_write(UC_X86_REG_ESP,0xefffc)
        uc.mem_write(0xefffc,pack('<I',0xfffea if scalar else 0xffff0))
        uc.reg_write(UC_X86_REG_FPCW,0x37f)
        uc.reg_write(UC_X86_REG_FPTAG,0xffff)
        uc.emu_start(sym[name],0xffff0,timeout=3000000,count=1000000)
        assert uc.reg_read(UC_X86_REG_EIP)==0xffff0
    call('DOINIT',[0x90000,0x90004],False)
    assert unpack('<I',uc.mem_read(0x6340c,4))[0]==0x814f0
    # Store ST(0) at a scratch address after a normal return.
    uc.mem_write(0xfffea,b'\xd9\x1d'+pack('<I',0x90400))
    rows=[]
    for tag in 'BPA':
        addr=0x6d624 if tag=='B' else 0x6d620
        for model in ([1,3,4,6,7] if tag=='B' else [1,2,4,5,6,7]):
            for power in range(12,22):
                uc.mem_write(addr,pack('<I',model))
                uc.mem_write(0x814f0,tag.encode())
                uc.mem_write(0x90200,pack('<f',10**power))
                call('UMOD',[addr,0x90200,0x6340c],True)
                rows.append([tag,model,power,unpack('<f',uc.mem_read(0x90400,4))[0]])
    js="""const k=require('./src/kernel')();
    require('./src/engine')('GRID DXSI=.01 XMAX=2\\nSUBSTR ELEM=B CONC=1e15',{},()=>{},()=>k);
    console.log(JSON.stringify(JSON.parse(process.argv[1]).map(([tag,model,power])=>{
      const a=tag==='B'?0x6d624:0x6d620;
      k.I[a>>2]=model;k.I[0x814f0>>2]=tag.charCodeAt(0);k.F[0x90200>>2]=10**power;
      return Math.fround(k.invoke('UMOD',[a,0x90200,0x6340c]));
    })))"""
    got=json.loads(subprocess.check_output(['node','-e',js,json.dumps(rows)],cwd=Path(__file__).resolve().parents[1]))
    errors=[(r,v) for r,v in zip(rows,got,strict=True) if r[3]!=v]
    assert not errors,(len(errors),errors[:5])
    print(len(rows),'UMOD Float32 values matched')
    Path('src/umod.json').write_text(json.dumps(rows,indent=None)+'\n',encoding='utf8')
if __name__=='__main__':run()
