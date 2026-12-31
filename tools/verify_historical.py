"""Rerun supplied ICE recipes plus the archived profile with a missing recipe."""
import json
from pathlib import Path
import re
import subprocess
from struct import pack, unpack
from verify import check


def reference_curves(filename):
    rows=Path('Icecrem',filename).read_text(encoding='utf8').splitlines()
    curves=[]
    current=None
    for row in rows[4:]:
        value=row.strip()
        if not value:
            continue
        if value in ('p','aluminium'):
            current=dict(symbol={'p':'P','aluminium':'Al'}[value],x=[],y=[])
            curves.append(current)
            continue
        x,y=map(float,re.split(r'[,\s]+',value))
        if x>=1e29 and y>=1e29:
            current=None
            continue
        assert current is not None
        current['x'].append(unpack('<f',pack('<f',x))[0])
        current['y'].append(unpack('<f',pack('<f',y))[0])
    return curves


def main():
    for index in (7,8,9):
        print(f'ICECREM deck {index}',flush=True)
        check(str(index))
    filename='ex6.ref'
    print(f'Archived profile {filename} through DLMESS',flush=True)
    check(f'DATA FILE={filename} MODE="Load: Experimental profiles";PLOT',experimental_profile=filename)
    js=r"""const fs=require('node:fs'),run=require('./src/engine'),kernel=require('./src/kernel');
    const files=Object.fromEntries(fs.readdirSync('Icecrem').filter(n=>n.startsWith('ex'))
      .map(n=>[n,fs.readFileSync('Icecrem/'+n,'utf8')]));
    const all=[7,8].map(n=>run(files['ex'+n+'.ice'],files,undefined,kernel).plots.map(p=>
      p.refs.map(({symbol,x,y})=>({symbol,x,y}))));
    console.log(JSON.stringify(all));"""
    actual=json.loads(subprocess.check_output(['node','-e',js]),parse_int=float)
    for filename,decks in zip(('ex7.ref','ex8.rf2'),actual,strict=True):
        expected=reference_curves(filename)
        assert decks and all(deck==expected for deck in decks)
        print(filename,len(expected),'curves;',sum(len(c['x']) for c in expected),'points per plot')


if __name__=='__main__':
    main()
