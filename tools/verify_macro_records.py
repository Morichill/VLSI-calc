"""Verify MACOFF through the original Watcom sequential output runtime."""
import json
from pathlib import Path
import sys
from verify_fortran import sequential_unit, watcom
from win386 import R, sym


def trace(read_error,close_error):
    machine=watcom()
    lines=sequential_unit(machine,6)
    closed=[]
    def close():
        closed.append(machine.word(0x91000+0x68))
        machine.ret(close_error)
    # SetUnit stores unit 8 in the IOCB. Substitute only the close result.
    machine.hook('RT@IOClose',close)
    status,flag=0x9a000,0x9a004
    machine.put(status,read_error)
    machine.put(flag,1)
    machine.w(R[0],status)
    machine.w(R[1],flag)
    machine.run(sym['MACOFF'])
    assert closed==[8] and machine.word(flag)==0
    return dict(readError=read_error,closeError=close_error,lines=lines,closed=closed,flag=machine.word(flag))


def main():
    rows=[trace(read,close) for read in (-1,0,1,7) for close in (0,1)]
    fixture=Path('tests/macro_records.json')
    if '--write' in sys.argv:
        fixture.write_bytes((json.dumps(rows,indent=2)+'\n').encode())
    else:
        assert json.loads(fixture.read_bytes())==rows
    print(len(rows),'native MACOFF cases;',sum(len(r['lines']) for r in rows),'Watcom text records')


if __name__=='__main__':
    main()
