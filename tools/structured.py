"""Lower reducible loops and forward exits to JS scopes, without a program counter."""
from collections import defaultdict
import re

def edge(i):
    # Error tails leave RESDEP altogether. UMOD's shared -1 return is
    # emitted inline. The RESDEP latch has two copies of min(node,last).
    if not i.mnemonic.startswith('j'):return None
    target=int(i.op_str,16)
    if target in (0x14308,0x44703):return None
    return 0x42c0c if i.address==0x43fc8 else target

def scopes(ins):
    loops,exits={},{}
    for pos,i in enumerate(ins):
        target=edge(i)
        if target is None:continue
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

def structured(name,ins,translate,cleanup=None):
    opens,names=scopes(ins)
    if name=='UMOD':
        yield 'const mobilityI=new Int32Array(43), mobilityF=new Float32Array(mobilityI.buffer);'
    yield f'function {name}(){{return solve{name}(I,F,io)}}'
    yield f'function solve{name}(I,F,io){{'
    # Escaping references stay in ABI storage. Compiler temporaries beyond
    # the last descriptor and before the call scratch area are private.
    if name=='OXID2':
        yield '  const localI=new Int32Array(88), localF=new Float32Array(localI.buffer);'
    elif name=='EPI':
        yield '  const localI=new Int32Array(35), localF=new Float32Array(localI.buffer);'
    # Private REAL/INTEGER aliases. Keep referenced words (including
    # POISSO arguments and Watcom string descriptors) in their ABI frame.
    private={'RESDEP':(0x170,0x1d4),'UTH':(0x18,0x40),'UMOD':(0x18,0xc4)}
    if name in private:
        lo,hi=private[name]
        if name=='UMOD':
            yield '  const localI=mobilityI, localF=mobilityF;'
        else:
            yield f'  const localI=new Int32Array({(hi-lo)//4}), localF=new Float32Array(localI.buffer);'
    if name=='ANPASS':
        yield '  const localI=new Int32Array(32), localF=new Float32Array(localI.buffer);'
    # Watcom passes the lower part of these frames by reference. Keep
    # descriptors and caller-owned values in place, privatize numeric slots.
    output={'PLOTER':(0xb0,0xc0),'EXPFMT':(0x30,0x58),'PRIOUT':(0xd0,0x130)}
    if name in output:
        lo,hi=output[name]
        yield f'  const localI=new Int32Array({(hi-lo)//4}), localF=new Float32Array(localI.buffer);'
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
        if here==0x42e84:
            yield '  if(io.junctionStep)io.junctionStep(ebp,I[0x749a0>>2],F[(esp+0x114)>>2],F[(esp+0xa4)>>2],F[(esp+0xf4)>>2],F[(esp+0x98)>>2],F[(esp+0x16c)>>2]);'
        target=edge(i)
        if i.mnemonic.startswith('j') and target is None:
            line=line.replace('pc=0x44703; continue','s[--t]=-1; esp+=0xc8; return')
            assert 'pc=' not in line
        if target is not None:
            if here==0x43fc8:
                line=line.replace('pc=0x42c07','eax=I[0x749a4/4]; pc=0x42c0c')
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
        elif name in private:
            if i.mnemonic=='lea' and '[esp +' in i.op_str:
                offset=int(i.op_str.split('+ ')[1][:-1],0)+delta
                assert not lo<=offset<hi
            def temporary(m):
                index=int(m[2],0)+delta
                if not lo<=index<hi:return m[0]
                assert index%4==0
                return 'local'+m[1]+'['+str((index-lo)//4)+']'
            line=re.sub(r'([IF])\[\(esp \+ (\w+)\)>>2\]',temporary,line)
            if (name=='RESDEP' and 0x41f16<here<0x44292) or (name=='UTH' and 0x57037<here<0x573f5):
                if i.mnemonic=='push':delta-=4
                if i.mnemonic=='add' and i.op_str.startswith('esp,'):delta+=int(i.op_str[5:],0)
                if line=='esp-=4; POISSO()':delta+=36
                if i.mnemonic.startswith('j'):assert delta==0
        elif name=='ANPASS':
            # EBP points two bytes before the aligned numeric region.
            # String descriptors at negative displacements stay addressable.
            def fit_slot(m):
                offset=int(m[2],0)-2
                assert offset%4==0 and 0<=offset<128
                return 'local'+m[1]+'['+str(offset//4)+']'
            line=re.sub(r'([IF])\[\(ebp \+ (\w+)\)>>2\]',fit_slot,line)
        elif name in output:
            # A PUSH temporarily changes ESP, including inside GFMT/plot
            # argument lists. Resolve offsets against the fixed frame.
            if i.mnemonic=='lea' and '[esp +' in i.op_str:
                address=int(i.op_str.split('+ ')[1][:-1],0)+delta
                assert not lo<=address<hi
            def numeric(m):
                index=int(m[2],0)+delta
                if not lo<=index<hi:return m[0]
                assert index%4==0
                return 'local'+m[1]+'['+str((index-lo)//4)+']'
            line=re.sub(r'([IF])\[\(esp \+ (\w+)\)>>2\]',numeric,line)
            if ins[6].address<here<ins[-8].address:
                if i.mnemonic=='push':delta-=4
                if i.mnemonic=='add' and i.op_str.startswith('esp,'):delta+=int(i.op_str[5:],0)
                if i.mnemonic=='call' and line.startswith('esp-=4; '):delta+=cleanup(line[8:-2])
                if i.mnemonic.startswith('j'):assert delta==0,(hex(here),delta)
        if line:yield '  '+line+';'
    assert not stack and not delta
    yield '}'
