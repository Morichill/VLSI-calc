"""Check the three CHASUM outputs including the oxide term lost by SESTRT."""
from itertools import product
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
console.log(JSON.stringify(flow.plots.at(-1).electric.doses));
"""


def original(state, slot):
    uc = Uc(UC_ARCH_X86, UC_MODE_32)
    uc.mem_map(0, 1 << 20)
    uc.mem_write(0, data)
    uc.mem_write(0x67000, state)
    uc.mem_write(0xefffc, pack('<I', 0xffff0))
    uc.mem_write(0x90000, pack('<I', slot))
    for i, reg in enumerate([UC_X86_REG_EAX, UC_X86_REG_EDX, UC_X86_REG_EBX, UC_X86_REG_ECX]):
        uc.reg_write(reg, 0x90000 + 4*i)
    uc.reg_write(UC_X86_REG_ESP, 0xefffc)
    uc.reg_write(UC_X86_REG_FPCW, 0x37f)
    uc.reg_write(UC_X86_REG_FPTAG, 0xffff)
    uc.emu_start(sym['CHASUM'], 0xffff0, timeout=3000000)
    assert uc.reg_read(UC_X86_REG_EIP) == 0xffff0
    return uc.mem_read(0x90004, 12)


def verify(folder):
    count = 0
    for element, step, oxide in product(('B', 'P', 'As'), ('.01', '.02'), ('0', '.05', '.2')):
        implant = 'P' if element == 'B' else 'B'
        recipe = (f'GRID DXSI={step} XMAX=2;SUBSTR ELEM={element} CONC=1e16;'
                  f'IMPLANT ELEM={implant} ENERGY=100 DOSE=1e14')
        if oxide != '0':
            recipe += ';DEPOSIT OXTHI=' + oxide
        calls = subprocess.check_output(['node', 'tests/capture.js', folder, recipe], text=True)
        index = max(i for i, row in enumerate(calls.splitlines()) if json.loads(row)['name'] == 'SESTRT')
        state = (folder / f'{index}.in').read_bytes()
        doses = json.loads(subprocess.check_output(['node', '-e', JS, recipe]))
        assert len(doses) == unpack_from('<i', state, 0x749a8-0x67000)[0] == 2
        for slot, d in enumerate(doses, 1):
            assert d['slot'] == slot
            ref = original(state, slot)
            assert ref == pack('<fff', d['total'], d['oxide'], d['active']), (recipe, d)
            assert (d['total'] > 0) == (d['symbol'] == 'B')
            if oxide == '0' and slot == 1:  # default native surface film
                assert unpack_from('<f', state, 0x74978-0x67000)[0] > 0 and d['oxide'] != 0
            count += 1
    print('CHASUM', count, 'calls,', 3*count, 'REAL outputs matched')


if __name__ == '__main__':
    with tempfile.TemporaryDirectory() as temp:
        verify(Path(temp))
