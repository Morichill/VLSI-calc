"""Verify the shipped profiles in all DLMESS modes and the REFFIL limits."""
import argparse
import hashlib
import json
import re
import subprocess
from pathlib import Path

from verify_experimental_profiles import digest, original


FILES = ('ex6.out', 'ex6.ref', 'ex7.ref', 'ex8.rf1', 'ex8.rf2')
MODES = ('reference', 'load', 'htii')
OPTIONS = {
    'grid': 'GRID DXSI=.05um XMAX=2um',
    'substrate': 'SUBSTR ELEM=B CONC=1e15',
    'routes': ['PARAMS REFFIL=input.ref',
               'DATA FILE=input.ref MODE="Load: Experimental profiles"',
               'DATA FILE=input.ref MODE="Load: Profiles for high-temperature II"'],
}

# Each comparison starts from the same Studio memory immediately before
# PARAMS or DATA. Studio and native results are read by different code.
STUDIO = r"""
const fs=require('node:fs'),run=require('./src/engine'),kernel=require('./src/kernel');
const {text,grid,substrate,routes}=JSON.parse(fs.readFileSync(0,'utf8'));
const output=routes.map((command,mode)=>{
 const k=kernel(),u=new Uint32Array(k.I.buffer);
 const words=[],word=a=>u[a/4],span=(a,n)=>words.push(...u.subarray(a/4,a/4+n));
 const source=[grid,...(mode===1?[]:[substrate]),command,'PLOT'].join('\n');
 let image;
 const capture=(index,count,cmd)=>{
  if(cmd==='DATA'||cmd==='PARAMS')image=Buffer.from(k.I.buffer,0x67000,0x16e00).toString('base64');
 };
 let results;
 try{results=run(source,{'input.ref':text},capture,()=>k)}
 catch(error){
  if(!image)throw error;
  return {image,error:error.message};
 }
 if(mode===0){
  const bits=xs=>new Uint32Array(Float32Array.from(xs).buffer);
  for(const c of results.plots[0].refs)
   words.push(c.active?-c.id:c.id,c.x.length,...bits(c.x),...bits(c.y));
 }else if(mode===1){
  words.push(...[0x74978,0x74994,0x749a0,0x749a4,0x749a8].map(word));
  for(let i=0;i<words[4];i++){
   words.push(word(0x749ac+4*i),word(0x6d5c0+4*i));
   for(const base of [0x6f820,0x71da0])span(base+1600*i,words[3]);
  }
 }else{
  words.push(...[0x6e520,0x6e524,0x6e528,0x6e530,0x6e534,0x6e538,0x6e540].map(word));
  span(0x6dee0,words[5]);
 }
 return {image,words};
});
console.log(JSON.stringify(output));
"""


def boundaries(text):
    rows = text.splitlines()
    # The first 311 data pairs are total phosphorus. The following 300
    # are active phosphorus. Only sample rows and the original sentinel
    # are used to construct the shorter control inputs.
    assert rows[4].strip() == 'PHOSPHORUS' and rows[317].strip() == 'PHOSPHORUS ACTIVE'
    sentinel = rows[316]
    for count in (399, 400, 401):
        yield f'points-{count}', '\n'.join(rows[:7+count]+[sentinel])
    yield 'blank-records', '\n'.join(rows[:318]+['', '  ']+rows[318:408]+[sentinel])
    for count in (9, 10, 11):
        yield f'curves-{count}', '\n'.join(rows[:4]+(rows[4:7]+[sentinel])*count)


def check(name, mode, text, sample):
    native = original(sample['image'], mode, text)
    label = name, MODES[mode]
    if 'words' in native:
        assert native['words'] == sample.get('words'), label
        return dict(words=len(native['words']), wordsSHA256=digest(native['words']))
    message = native['error']
    reason = re.search(r'Maximum number of (total data points|element declarations) \((\d+)\) exceed in line (\d+)', message)
    assert reason, label
    field, limit, line = reason.groups()
    code = {('total data points', '400'): 'REFPOINTS', ('element declarations', '10'): 'REFCURVES'}[field, limit]
    assert sample.get('error') == f'4|{code}|input.ref #{line}', label
    print(name, code, 'record', line)
    return dict(words=0, code=code, limit=int(limit), line=int(line))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--report', type=Path, help='Create a JSON summary without original headers or paths')
    args = parser.parse_args()
    if not __debug__:
        parser.error('Assertions must be enabled')
    if args.report and args.report.exists():
        parser.error('The report already exists')
    cases, inputs = [], {}
    for filename in FILES:
        data = Path('Icecrem', filename).read_bytes()
        inputs[filename] = hashlib.sha256(data).hexdigest()
        text = data.decode('latin1')
        probes = [(filename, text)]
        if filename == 'ex6.out':
            probes.extend(boundaries(text))
        for name, profile in probes:
            # Controls check mode 0 only. The full files exercise modes 0, 1, 2.
            routes = OPTIONS['routes'] if name == filename else OPTIONS['routes'][:1]
            payload = json.dumps({**OPTIONS, 'routes': routes, 'text': profile}).encode()
            samples = json.loads(subprocess.check_output(['node', '-e', STUDIO], input=payload))
            assert len(samples) == len(routes)
            for mode, sample in enumerate(samples):
                result = check(name, mode, profile, sample)
                cases.append(dict(name=name, file=filename, mode=MODES[mode], match=True, **result))
    totals = dict(cases=len(cases), archiveCases=sum(c['name']==c['file'] for c in cases),
                  matchingWords=sum(c['words'] for c in cases), matchingErrors=sum('code' in c for c in cases))
    if args.report:
        package = json.loads(Path('desktop/package.json').read_text('utf8'))
        report = dict(format='VLSI.reference-limits/1', version=package['version'],
                      originalSHA256=hashlib.sha256(Path('Icecrem/icecrem.exe').read_bytes()).hexdigest(),
                      engineSHA256=hashlib.sha256(Path('src/engine.js').read_bytes()).hexdigest(),
                      inputsSHA256=inputs, options=OPTIONS, totals=totals, cases=cases)
        with args.report.open('x', encoding='utf8', newline='\n') as stream:
            json.dump(report, stream, indent=2)
            stream.write('\n')
    print(len(cases), 'DLMESS comparisons,', totals['matchingWords'], 'matching words,',
          totals['matchingErrors'], 'matching limit errors')


if __name__ == '__main__':
    main()
