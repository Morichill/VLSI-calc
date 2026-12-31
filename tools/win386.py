"""Isolated Win386 call boundaries. No Windows, filesystem or printer access."""
from struct import pack, unpack
from unicorn import Uc, UC_ARCH_X86, UC_MODE_32, UC_HOOK_CODE
from unicorn.x86_const import *
from lift import data, sym

R = [UC_X86_REG_EAX, UC_X86_REG_EDX, UC_X86_REG_EBX, UC_X86_REG_ECX]
SP, BP, PC = UC_X86_REG_ESP, UC_X86_REG_EBP, UC_X86_REG_EIP
END = 0xffff0

class Machine:
    def __init__(self):
        m = self.m = Uc(UC_ARCH_X86, UC_MODE_32)
        m.mem_map(0, 1<<20)
        m.mem_write(0, data)
        self.r, self.w = m.reg_read, m.reg_write
        # Flat 32-bit code/data selectors for Watcom far-memory copies.
        m.mem_write(0xf2000,pack('<QQQ',0,0xcf9b000000ffff,0xcf93000000ffff))
        self.w(UC_X86_REG_GDTR,(0,0xf2000,23,0))
        self.w(UC_X86_REG_CS,8)
        for reg in [UC_X86_REG_DS,UC_X86_REG_ES,UC_X86_REG_SS]:self.w(reg,16)
        self.put(0xefffc, END)
        self.w(SP, 0xefffc)
        self.w(UC_X86_REG_FPCW, 0x37f)
        self.w(UC_X86_REG_FPTAG, 0xffff)
        self.heap=0x92000

    def put(self, a, value):
        self.m.mem_write(a,pack('<I',value & 0xffffffff))

    def word(self, a):
        return unpack('<I',self.m.mem_read(a,4))[0]

    def string(self, a, limit=100):
        return bytes(self.m.mem_read(a,limit)).split(b'\0')[0].decode('latin1')

    def hook(self, addr, fn):
        if isinstance(addr,str):addr=sym[addr]
        self.m.hook_add(UC_HOOK_CODE,lambda *unused:fn(),begin=addr,end=addr)

    def ret(self, value=0, count=0):
        sp=self.r(SP)
        self.w(R[0],value)
        self.w(SP,sp+4+4*count)
        self.w(PC,self.word(sp))

    def run(self, start, stop=END, *, timeout=8000000, count=10000000):
        self.m.emu_start(start,stop,timeout=timeout,count=count)
        assert self.r(PC)==stop,hex(self.r(PC))

    def malloc(self):
        addr=self.heap
        self.heap+=self.r(R[0])+16
        assert self.heap<0xdf000
        self.ret(addr)

    def read_file(self, source):
        stream=iter(source.encode('latin1'))
        def read():
            buf=self.word(self.r(SP)+8)
            value=next(stream,None)
            if value is not None:self.m.mem_write(buf,bytes([value]))
            self.ret(int(value is not None),3)
        self.hook('malloc_',self.malloc)
        self.hook('_LOPEN',lambda:self.ret(1,2))
        self.hook('_LCLOSE',lambda:self.ret(0,1))
        self.hook('_LREAD',read)
        self.w(R[1],0)
        self.w(R[2],0x90000)
        self.m.mem_write(0x90000,b'test.ice\0')
        self.run(sym['ReadProcessFile_'])

def parse(text,packed=None):
    m=Machine()
    m.run(sym['combox_'])
    m.w(SP,0xefffc)
    records,errors=[],[]
    def capture():
        n,keys,values,cols=[m.r(x) for x in R]
        lines=m.word(m.r(SP)+16)
        records.append([[m.string(keys+i*9,9),m.string(values+i*100),m.word(lines+4*i),m.word(cols+4*i)] for i in range(n)])
    def message():
        sp=m.r(SP)
        errors.append((m.string(m.word(sp+8)),*[m.word(sp+k) for k in (12,16,20)]))
        m.ret()
    def result():
        bp=m.r(BP)
        n=m.word(bp-0xcc)
        if errors or not n:return
        addr=m.word(bp-0xc8)+12*(n-1)
        cmd,start,count=unpack('<III',m.m.mem_read(addr,12))
        packed.append([cmd,[list(unpack('<ifh',m.m.mem_read(m.word(bp-0xd4)+10*j,10))) for j in range(start,start+count)]])
    if packed is not None:
        m.hook(0x233b,result)
    m.hook('CheckInputLine_',capture)
    m.hook('sprintf_',message)
    m.hook('free_',lambda:m.ret())
    m.read_file(text)
    return m.r(R[0]),records,errors
