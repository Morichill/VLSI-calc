"""Lower reducible loops and forward exits to JS scopes, without a program counter."""
from collections import defaultdict
import re

def scopes(ins):
    loops,exits={},{}
    for pos,i in enumerate(ins):
        if not i.mnemonic.startswith('j'):continue
        target=int(i.op_str,16)
        if target<=i.address:
            loops[target]=ins[pos+1].address
        else:
            exits[target]=min(exits.get(target,i.address),i.address)
    # Expand a forward block leftwards until it contains all overlapping
    # scopes. A back edge to an interior entry would require splitting.
    intervals=[(a,b,True) for a,b in loops.items()]
    for end,begin in sorted(exits.items()):
        while True:
            start=min([begin]+[a for a,b,_ in intervals if a<begin<b<=end])
            if start==begin:break
            begin=start
        intervals.append((begin,end,False))
    names={}
    opens=defaultdict(list)
    for k,(a,b,loop) in enumerate(sorted(intervals,key=lambda v:(v[0],-v[1],v[2]))):
        key=a if loop else b
        name=('repeat' if loop else 'exit')+str(k)
        opens[a].append((b,loop,name))
        names[loop,key]=name
    return opens,names

def structured(name,ins,translate):
    opens,names=scopes(ins)
    yield f'function {name}(){{return solve{name}(I,F,io)}}'
    yield f'function solve{name}(I,F,io){{'
    # Escaping references stay in ABI storage. Compiler temporaries beyond
    # the last descriptor and before the call scratch area are private.
    if name=='OXID2':
        yield '  const localI=new Int32Array(88), localF=new Float32Array(localI.buffer);'
    elif name=='EPI':
        yield '  const localI=new Int32Array(35), localF=new Float32Array(localI.buffer);'
    stack=[]
    delta=0
    for i in ins:
        here=i.address
        while stack and stack[-1][0]==here:
            _,loop,label=stack.pop()
            if loop:yield '  break '+label+';'
            yield '}'
        for end,loop,label in opens[here]:
            assert not stack or end<=stack[-1][0],(here,end,stack)
            stack.append((end,loop,label))
            yield label+(': for(;;){' if loop else ': {')
            if loop:yield '  if(--budget<0)throw Error("LIMIT");'
        if here==0x51b36:
            yield '  if(io.timeStep)io.timeStep(F[0x69a78/4],F[0x7d79c/4],F[0x74978/4]);'
        line=translate(i)
        if i.mnemonic.startswith('j'):
            target=int(i.op_str,16)
            back=target<=here
            label=names[back,target]
            assert any(s[2]==label for s in stack)
            line=line.replace('pc='+hex(target)+'; continue',('continue ' if back else 'break ')+label)
            assert 'pc=' not in line
        if name=='OXID2':
            if i.mnemonic=='lea' and '[esp +' in i.op_str:
                offset=int(i.op_str.split('+ ')[1][:-1],0)+delta
                assert not 0x1a0<=offset<0x300
            def local(m):
                index=int(m[2],0)+delta
                if not 0x1a0<=index<0x300:return m[0]
                assert index%4==0
                return 'local'+m[1]+'['+str((index-0x1a0)//4)+']'
            line=re.sub(r'([IF])\[\(esp \+ (\w+)\)>>2\]',local,line)
            if here>0x4e735 and here<0x528b8:
                if i.mnemonic=='push':delta-=4
                if i.mnemonic in ('sub','add') and i.op_str.startswith('esp,'):
                    delta+=(1 if i.mnemonic=='add' else -1)*int(i.op_str.split(', ')[1],0)
                if i.mnemonic=='call':
                    delta+={'CLBER':4,'EPIDGL':32,'OXITRI':28}.get(line[8:-2],0)
                if i.mnemonic.startswith('j'):assert delta==0,(hex(here),delta)
        elif name=='EPI':
            # No pointers to the EPI frame are passed to other procedures.
            assert not (i.mnemonic=='lea' and 'esp' in i.op_str)
            def slot(m):
                offset=int(m[2] or '0',0)
                assert offset%4==0 and offset<0x8c
                return 'local'+m[1]+'['+str(offset//4)+']'
            line=re.sub(r'([IF])\[\(esp(?: \+ (\w+))?\)>>2\]',slot,line)
        if line:yield '  '+line+';'
    assert not stack and not delta
    yield '}'
