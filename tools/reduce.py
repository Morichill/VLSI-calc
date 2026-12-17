"""Find a one-command-minimal reproducer for a numeric x86/JS mismatch."""
from pathlib import Path
import argparse
import re
import subprocess

def minimize(source, matches):
    blocks=[]
    for line in source.splitlines():
        if not line.strip() or line.lstrip().startswith(('#','!','*')):
            continue
        if blocks and re.match(r'^\s*[\w/-]+\s*=',line):
            blocks[-1]+='\n'+line
        else:
            blocks.append(line)
    if not matches('\n'.join(blocks)):
        raise ValueError('The supplied case does not reproduce the difference')
    while True:
        for i in reversed(range(len(blocks))):
            candidate=blocks[:i]+blocks[i+1:]
            if candidate and matches('\n'.join(candidate)):
                blocks=candidate
                break
        else:
            return '\n'.join(blocks)+'\n'

def main():
    from verify import Difference,check
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument('source',type=Path)
    cli.add_argument('output',type=Path)
    opts=cli.parse_args()
    source=opts.source.read_text(encoding='utf-8-sig')
    def signature(text):
        try:
            check(text)
        except Difference as d:
            return d.fingerprint
        except (subprocess.CalledProcessError,AssertionError):
            return None
    wanted=signature(source)
    if not wanted:
        cli.error('No numerical difference in the supported buffers')
    result=minimize(source,lambda text:signature(text)==wanted)
    with opts.output.open('x',encoding='utf8') as output:
        output.write(result)
    print(wanted,opts.output)
if __name__=='__main__':
    main()
