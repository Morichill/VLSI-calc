"""Replay the numerical DLMESS(2) -> OXIDI boundary for one-minute HTII routes."""
import base64
from itertools import product
import json
import subprocess
from struct import unpack

from verify_experimental_profiles import original, recorded_words
from verify_fortran import watcom
from win386 import Machine, R, sym


BASE = 0x67000
ARGUMENTS = ((0x670c4, 0x670f0), (0x6982c, 0x69914), (0x69a70, 0x69b00))
NEGATIVE = '* Ten times negative values in succession found in the solution'
CAPTURE = r"""
const kernel=require('./src/kernel');
const run=require('./src/engine');
const {substrate,element,profile,film}=JSON.parse(process.argv[1]);
const flow=[
  'GRID DXSI=.05um XMAX=2um',
  'SUBSTR ELEM='+substrate+' CONC=1e15',
  ...(film?['DEPOSIT OXTHI=.1um']:[]),
  'DATA FILE=in.ref MODE="Load: Profiles for high-temperature II"',
  'OXIDIZE TEMP=1000 TIME=1 MODE="High temperature implantation"',
].join('\n');
const text=['a','b','c',film?'.1':'0',element,profile,'1e30 1e30'].join('\n');
const k=kernel(),result={text,steps:[]};
const snapshot=size=>Buffer.from(k.I.buffer,0x67000,size).toString('base64');
const progress=(i,n,cmd)=>{if(cmd==='DATA')result.beforeLoad=snapshot(0x16e00)};
const u=new Uint32Array(k.I.buffer);
function state(){
  const word=addr=>u[addr/4];
  const words=[0x74978,0x74994,0x749a0,0x749a4,0x749a8].map(word);
  for(let i=0;i<words[4];i++){
    words.push(word(0x749ac+4*i),word(0x6d5c0+4*i));
    for(const start of [0x6f820/4+i*400,0x71da0/4+i*400]){
      words.push(...u.subarray(start,start+words[3]));
    }
  }
  return words;
}
function invoke(name,args){
  if(name!=='OXIDI')return k.invoke(name,args);
  result.args=args;
  result.beforeOxidation=snapshot(0x31000);
  k.io.timeStep=(...values)=>result.steps.push([values,state()]);
  try{return k.invoke(name,args)}
  finally{result.afterOxidation=snapshot(0x31000)}
}
try{run(flow,{'in.ref':text},progress,()=>({...k,invoke}))}
catch(e){
  if(e.message!==flow.split('\n').length+'|MODEL|OXIDI|negativeSolution')throw e;
  result.error=e.message;
}
process.stdout.write(JSON.stringify(result));
"""


def prepare(sample):
    loader = watcom()
    expected = original(sample['beforeLoad'], 2, sample['text'], machine=loader)
    # Keep the original DLMESS COMMON blocks, including the substrate grid.
    # The Studio front end supplies only the arguments of the next command.
    machine = Machine()
    machine.m.mem_write(BASE, base64.b64decode(sample['beforeOxidation']))
    assert list(recorded_words(machine, 1)) == list(recorded_words(loader, 1))
    assert list(recorded_words(machine, 2)) == expected['words']
    image = loader.m.mem_read(BASE, 0x16e00)
    for start, end in ARGUMENTS:
        image[start-BASE:end-BASE] = machine.m.mem_read(start, end-start)
    machine.m.mem_write(BASE, bytes(image))
    for reg, address in zip(R[:2], sample['args'], strict=True):
        machine.w(reg, address)
    return machine


def verify(film, substrate, element, profile):
    scenario = dict(substrate=substrate, element=element, profile=profile, film=film)
    sample = json.loads(subprocess.check_output(['node', '-e', CAPTURE, json.dumps(scenario)]))
    machine = prepare(sample)
    steps = []
    errors = []

    def time_step():
        times = [unpack('<f', machine.m.mem_read(a, 4))[0] for a in (0x69a78, 0x7d79c, 0x74978)]
        steps.append([times, list(recorded_words(machine, 1))])

    def dialog():
        rows = machine.word(0x76db0)
        assert machine.word(0x7e4c0) == 11
        assert 0 < rows < 10
        errors.append(' '.join(machine.string(0x76dc0 + 80*i, 80).strip() for i in range(rows)))
        machine.ret()

    for name in ['SetSensiInfo_', 'SENOUT', 'EndAbortDialog_']:
        machine.hook(name, machine.ret)
    machine.hook('StartErrDialog_', dialog)
    machine.hook(0x51b36, time_step)
    machine.run(sym['OXIDI'], timeout=120000000, count=1000000000)
    label = f"{element} on {substrate}, {len(profile.splitlines())} points, oxide={0.1 if film else 0} um"
    assert len(steps) == len(sample['steps']), label
    for index, (ref, observed) in enumerate(zip(steps, sample['steps'])):
        assert ref[0] == observed[0], (label, index, 'time step')
        assert ref[1] == observed[1], (label, index, 'profile')
    assert machine.word(sample['args'][0]) == len(errors) == int('error' in sample), label
    if errors:
        assert errors == [NEGATIVE], (label, errors)
    else:
        result = Machine()
        result.m.mem_write(BASE, base64.b64decode(sample['afterOxidation']))
        assert list(recorded_words(machine, 1)) == list(recorded_words(result, 1)), label
        for address in (0x69a78, 0x69a7c, 0x6d630):
            assert machine.word(address) == result.word(address), (label, hex(address))
    words = sum(len(state) for times, state in steps)
    print(label, len(steps), 'steps', 'negative solution' if errors else 'ok')
    return len(errors), len(steps), words


if __name__ == '__main__':
    profiles = ['0 1e15\n2 1e15', '0 1e17\n0.1 3e16\n1 2e15\n4 1e14']
    routes = product((False, True), 'BP', 'BP', profiles)
    results = [verify(*args) for args in routes]
    errors, steps, words = map(sum, zip(*results))
    print(len(results), 'routes,', errors, 'matching failures,', steps, 'steps,', words, 'state words')
