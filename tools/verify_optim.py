"""Compare the exported search state with the 4.3 Win386 OPTIM workspace."""
import json
from pathlib import Path
from struct import pack, unpack_from
import subprocess
import tempfile

from unicorn import Uc, UC_ARCH_X86, UC_MODE_32
from unicorn.x86_const import (UC_X86_REG_EAX, UC_X86_REG_EDX, UC_X86_REG_EBX,
    UC_X86_REG_ECX, UC_X86_REG_EIP, UC_X86_REG_ESP, UC_X86_REG_FPCW, UC_X86_REG_FPTAG)
from lift import data, sym

JS = """
const simulate=require('./src/engine');
const flow=simulate(process.argv[1].replaceAll(';','\\n'),{},()=>{},require('./src/kernel'));
console.log(JSON.stringify(flow.studies.at(-1).history));
"""


def original(state):
    uc = Uc(UC_ARCH_X86, UC_MODE_32)
    uc.mem_map(0, 1 << 20)
    uc.mem_write(0, data)
    uc.mem_write(0x67000, state)
    uc.mem_write(0xefffc, pack('<I', 0xffff0))
    for i, reg in enumerate([UC_X86_REG_EAX, UC_X86_REG_EDX, UC_X86_REG_EBX, UC_X86_REG_ECX]):
        uc.reg_write(reg, 0x90000 + 4*i)
    uc.reg_write(UC_X86_REG_ESP, 0xefffc)
    uc.reg_write(UC_X86_REG_FPCW, 0x37f)
    uc.reg_write(UC_X86_REG_FPTAG, 0xffff)
    uc.emu_start(sym['OPTIM'], 0xffff0, timeout=3000000)
    assert uc.reg_read(UC_X86_REG_EIP) == 0xffff0
    return uc.mem_read(0x67000, 0x31000)


def verify(folder):
    count = 0
    for dim in (1, 2, 3):
        for goal, budget in (('.03', 20), ('.08', 20), ('.08', 4)):
            recipe = ('GRID DXSI=.02 XMAX=3;SUBSTR ELEM=B CONC=1e15' + '[S]' * (dim >= 2)
                      + ';DEPOSIT OXTHI=.05um[S]' + ';ETCH OXTHI=.02um[S]' * (dim == 3)
                      + f';OPTIMIZE OXTHI={goal}um MXSTEP={budget}')
            calls = subprocess.check_output(['node', 'tests/capture.js', folder, recipe], text=True)
            entries = json.loads(subprocess.check_output(['node', '-e', JS, recipe]))
            ids = [i for i, line in enumerate(calls.splitlines()) if json.loads(line)['name'] == 'OPTIM']
            assert len(ids) == len(entries) > 1
            for j, entry in zip(ids, entries):
                ref = original((folder / f'{j}.in').read_bytes())
                out = (folder / f'{j}.out').read_bytes()
                for a, b in [(0x7e500, 0x7e5b4), (0x85330, 0x85330 + 4*(21*dim+1)),
                             (0x769c0, 0x76a10), (0x90000, 0x90008)]:
                    assert out[a-0x67000:b-0x67000] == ref[a-0x67000:b-0x67000], (dim, j, hex(a))
                def word(a, fmt='f'):
                    return unpack_from('<'+fmt, ref, a-0x67000)[0]
                u = entry['optim']
                d = word(0x7e5b0, 'i')
                assert u == dict(direction=d, counter=word(0x7e5ac,'i'), storedError=word(0x7e500),
                    scale=[word(0x7e508+4*k) for k in range(dim)],
                    delta=[word(0x7e55c+4*k) for k in range(dim)],
                    step=[word(0x85330+4*(20*(k+1)+d)) for k in range(dim)],
                    stop=word(0x90000,'i'), bounds=word(0x90004,'i'))
                count += 1
    print('OPTIM workspace and exported directions match:', count)


if __name__ == '__main__':
    with tempfile.TemporaryDirectory() as root:
        verify(Path(root))
