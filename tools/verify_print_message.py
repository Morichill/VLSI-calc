"""Verify the Win386 printer callback's message loop and return flag."""
from itertools import product

from win386 import Machine, R, SP, sym


def original(dialog, abort, queue):
    machine = Machine()
    machine.put(0x7de10, dialog)
    machine.put(0x7de14, abort)
    trace = []
    current = ''
    messages = iter(queue)

    def peek():
        nonlocal current
        args = [machine.word(machine.r(SP)+4*j) for j in range(5, 0, -1)]
        assert args[1:] == [0, 0, 0, 1]
        current = next(messages, '')
        trace.append(('peek', current))
        machine.ret(int(bool(current)), 5)

    def test_dialog():
        assert machine.word(machine.r(SP)+8) == dialog
        trace.append(('dialog', current))
        handled = current in 'DC'
        if current == 'C':
            machine.put(0x7de14, 1)
        machine.ret(int(handled), 2)

    def translate():
        trace.append(('translate', current))
        machine.ret(1, 1)

    def dispatch():
        trace.append(('dispatch', current))
        if current == 'C':
            machine.put(0x7de14, 1)
        machine.ret(1, 1)

    for symbol, callback in [('PEEKMESSAGE', peek), ('ISDIALOGMESSAGE', test_dialog),
                             ('TRANSLATEMESSAGE', translate), ('DISPATCHMESSAGE', dispatch)]:
        machine.hook(symbol, callback)
    stack = machine.r(SP)
    # Stop at the far return. The callback has already restored its frame.
    machine.run(sym['PRINTMSGPROC'], 0x10b86)
    assert machine.r(SP) == stack
    return trace, machine.r(R[0]) & 0xffff, machine.word(0x7de14)


def expected(dialog, abort, queue):
    trace = []
    for item in queue:
        trace.append(('peek', item))
        if dialog:
            trace.append(('dialog', item))
        if not (dialog and item in 'DC'):
            trace.extend([('translate', item), ('dispatch', item)])
    trace.append(('peek', ''))
    pending = int(abort or 'C' in queue)
    return trace, 1-pending, pending


if __name__ == '__main__':
    cases = list(product((0,42),(0,1),('','D','C','W','DW','DWC','CWD','CDCC')))
    for args in cases:
        actual = original(*args)
        assert actual == expected(*args), (args, actual)
    print(len(cases), 'PRINTMSGPROC loops matched, including queues drained after cancellation')
