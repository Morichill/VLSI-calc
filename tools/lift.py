"""Rebuild the numerical routines from the supplied ICECREM 4.3 Win386 image.
Run from project root with Python 3.10+ and capstone 5.0.9.
Only reachable instructions of listed procedures, no Windows or DOS runtime.
"""
import hashlib
import re
import struct
from pathlib import Path
from capstone import Cs, CS_ARCH_X86, CS_MODE_32

binary = Path('Icecrem/icecrem.exe').read_bytes()
assert hashlib.sha256(binary).hexdigest() == '40712351daa5246acd656a69aa6e28fa4da280dde9f7aa61fee9db0612bf18ae'
base = 0x45d98
data = binary[base:base+0x697d4]
sym = {}
for pos in range(0xb4000, len(binary)-12):
    addr, seg, module, kind, size = struct.unpack_from('<IHHBB', binary, pos)
    name = binary[pos+10:pos+10+size]
    if seg == 1 and kind == 4 and re.fullmatch(b'[A-Za-z_@$0-9]+', name):
        sym[name.decode()] = addr
sym['PENPATH'] = 0x49c40  # local procedure called by UDPLOT and USTYLE
rev = {addr:name for name,addr in sym.items()}
md = Cs(CS_ARCH_X86, CS_MODE_32)
names = """RESTTL DOINIT FNI ARRHEN IMPPAR CUMIN AMOIMP AKID GRID SUBSTR OXIDI OXID1 OXID2
EPI EPIDGL NEWVER NEWDIS OXDIFT PDCON1 PDCON2 PDPAR1 PDPAR2 NCARR CLBER CLBER1
OED IMPLAN PEARSN IMPINT SETDOC ETCH DEPOS ELPOS DIVIDE OXITRI SENINP
UMOD CNIEFF POISSO UTH RESDEP CHASUM SESTRT SENSIT OPTIM ORTHO PLOTER AXIS FRAME MARKS PLCUR PLOMAX PLSCUR PUTMRK STOCUR UDPLOT USTYLE PENPATH
BESCHX BESCHY PLCUR1 UTIKY UNTERT UPLOT USHEET USYMBL UNWPEN UPLEND PDRAW PMOVE PSHEET PSYMBL PNWPEN PPLEND
ISTRT GFMT EXPFMT PRIOUT NBLEN INPPLO INPPRI MACOFF ANPASS DSSTAT DLSTAT CMPWRT CMPRD DEVINT CMPCON CMPEXT""".split()
stops = {0x340ce,0x396e4,0x4391f,0x43b7c,0x43d10,0x440fd}

# OXID2 call sites, identified by Watcom's message descriptors. Their
# severity codes overlap, so the shared StartErrDialog_ cannot infer a cause.
oxidation_errors = {
    0x4f039: 'oxideNoGrowth',       # 0x63b8c
    0x4f629: 'oxideNoGrowth',       # 0x63b8c
    0x510fd: 'siliconConsumed',     # 0x63b84 and 0x63b7c
    0x5155c: 'negativeSolution',    # 0x63b74
    0x51f12: 'oxidationTemperature' # 0x63b44 or 0x63b3c
}

portable={'CUMIN','IMPPAR','AMOIMP','DOINIT','RESTTL','ISTRT','NBLEN','ARRHEN','FNI','GFMT','OXID1','OXITRI','SESTRT','CHASUM','CNIEFF','SENSIT'}

def scan(n):
    seen, todo = {}, [sym[n]]
    while todo:
        p = todo.pop()
        for i in md.disasm(data[p:p+700], p):
            if i.address in seen:
                break
            seen[i.address] = i
            if i.mnemonic.startswith('j') and i.address not in stops:
                todo.append(int(i.op_str, 16))
            if i.mnemonic in ('ret','jmp'):
                break
            if i.address-p > 550:
                todo.append(i.address+i.size)
                break
    return [seen[k] for k in sorted(seen)]

# FPU stack grows down. Math operations use JS numbers and round to binary32 on store.
def operand(x, fp):
    if '[' in x:
        addr = x[x.index('[')+1:-1]
        if x.startswith('byte ptr'):
            return 'B['+addr+']'
        if '0x7eaa' in addr:
            # CMPWRT's unaligned temporary vector has no external aliases.
            addr=addr.replace('0x7eaaa','0x7eaa8')
        if re.fullmatch(r'0x[0-9a-f]+', addr):
            num = int(addr,16)
            if num%4:
                assert fp
                return 'view.getFloat32('+addr+',true)'
        return ('F' if fp else 'I')+'[('+addr+')>>2]'
    if x.startswith('st('):
        return 's[t+'+x[3]+']'
    return x

runtime = {
    'sprintf_':'eax=io.cSprintf(esp)',
    'strtod_':'s[--t]=io.cStrtod(eax,edx)',
    **{op:f's[--t]=io.stackMath("{op}",esp); esp+={16 if op=="pow_" else 8}' for op in ('fabs_','log_','log2_','log10_','exp_','pow_')},
    **{op:f's[--t]=io.splitDouble("{op}",esp); esp+={8 if op=="floor_" else 12}' for op in ('floor_','modf_','frexp_')},
    'ltoa_':'[eax,edx]=io.cItoa(eax,edx,ebx,true,true)', 'ultoa_':'[eax,edx]=io.cItoa(eax,edx,ebx,false,true)',
    'strerror_':'eax=io.cError(eax)',
    **{op:f'[eax,edx]=io.byteOp("{op}",eax,edx,ebx)' for op in ('memcpy_','memmove_','memset_')},
    **{op:f'[eax,edx,ebx]=io.compareBytes("{op}",eax,edx,ebx)'
       for op in ('stricmp_','strcmpi_','strnicmp_','memicmp_')},
    'itoa_':'[eax,edx]=io.cItoa(eax,edx,ebx,true)', 'utoa_':'[eax,edx]=io.cItoa(eax,edx,ebx,false)',
    'strcpy_':'[eax,edx]=io.cCopy(eax,edx)', 'strncpy_':'[eax,edx,ebx]=io.cCopy(eax,edx,ebx)',
    'strchr_':'eax=io.cFind(eax,edx)', 'strpbrk_':'eax=io.cFind(eax,edx,true)',
    'atoi_':'eax=io.cAtoi(eax)', 'strupr_':'eax=io.cUpperString(eax)',
    'toupper_':'eax=io.cUpper(eax)', 'tolower_':'eax=io.cLower(eax)',
    'strcmp_':'[eax,edx]=io.cCompare(eax,edx)', 'strlen_':'eax=io.cLength(eax)',
    'IF@CHAR':'edx=io.charByte(eax,edx)',
    'IF@INDEX':'eax=io.charIndex(eax,edx)', 'IF@XINDEX':'eax=io.xIndex(eax,edx,ebx,ecx)',
    'IF@XNINT':'eax=io.xNint(eax)', 'IF@XSIGN':'s[--t]=io.xSign(eax,edx)',
    'IF@NINT':'eax=io.nint(s[t++])',
    'FLUSHUNIT':'s[--t]=0', 'OPPLOF':'I[edx>>2]=0',
    '__CHP':'s[t]=Math.trunc(s[t])',
    **{prefix+fn:f's[t]=io.intrinsic("{fn}",s[t])'
       for prefix in ('IF@','IF@D') for fn in ('ABS','LOG','LOG2','LOG10','EXP')},
    'IF@POW':'s[t+1]=io.dpow(s[t],s[t+1]); t++',
    'IF@DPOW':'s[t+1]=io.dpow(s[t],s[t+1]); t++',
    'IF@SIGN':'s[t+1]=io.realSign(s[t],s[t+1]); t++',
    'IF@XAMIN1':'io.call("XAMIN1")',
    'PrintWndLine_':'io.printLine(eax)', 'OpenPrintWnd_':'io.openPrintWnd()', 'InitPrintWnd_':'io.initPrintWnd(eax)',
    'CancelTest_':'eax=io.cancelTest(eax)',
    'StartDialog_':'if(io.dialogHost)io.startDialog(eax,io.dialogHost)',
    'EndAbortDialog_':'if(io.dialogHost)io.endAbortDialog(eax,io.dialogHost)',
    'SetTimeLine_':'io.timeLine(eax,edx)',
    'DocuOutput_':'io.docuOutput(eax)', 'ShowDocu_':'io.showDocu()',
    'SetProcent_':'io.setPercent(eax)',
    'StartErrDialog_':'io.startErrDialog(eax)',
    'RT@OutREAL':'t++',
    'RT@OutINT4':'', 'ISTRT':'', 'NBLEN':'throw Error("PROFILE")', 'SetSensiInfo_':'io.setSensiInfo(eax,edx)', 'SENOUT':'',
    # Win386 screen device. TSHEET selects and moves before creating either
    # metafile. Only subsequent calls belong to the new sheet. TSYMBL alone
    # takes a stack argument (the address of its status word).
    'TSHEET':'I[eax>>2]=0',
    'TMOVE':'I[ebx>>2]=0; io.screen?.("M",F[eax>>2],F[edx>>2])',
    'TDRAW':'I[ebx>>2]=0; io.screen?.("L",F[eax>>2],F[edx>>2])',
    'TNWPEN':'io.screen?.("P",I[eax>>2]); I[edx>>2]=0',
    'TSYMBL':('I[I[esp>>2]>>2]=0; esp+=4; '
              'io.screen?.(I[ecx>>2]?"V":"T",F[eax>>2],F[edx>>2],I[ebx>>2],I[(ebx+4)>>2])'),
    'TPLEND':'I[eax>>2]=0; io.screen?.("P",7)',
}
for n in 'MACHIN RT@Move RT@Cat RT@IOWrite RT@EndIO RT@FmtScan RT@SetIntl RT@SetFmt GFMT'.split():
    runtime[n] = ''

def translate(i):
    m = i.mnemonic
    fp = m.startswith('f') and m not in ('fild','fistp','fist')
    a,b,c = ([operand(x,fp) for x in i.op_str.split(', ')]+['',''])[:3]
    if 'qword ptr' in i.op_str:
        assert m in ('fld','fstp') and i.op_str.startswith('qword ptr [esp + ')
        addr=i.op_str.split('[')[1][:-1]
        if m=='fld':return 's[--t]=view.getFloat64('+addr+',true)'
        return 'view.setFloat64('+addr+',s[t++],true)'
    if i.address==0x5024b:
        return ('s[t]=extendedDifference(I[(edx+0x81ea0)>>2],I[(ebx+0x71760)>>2],'
                'I[(edx+0x81e9c)>>2],I[(ebx+0x7175c)>>2])??(s[t]+'+a+')')
    if i.address in stops:
        return 'throw Error("MODEL")'
    if i.address in (0x42590,0x42771):
        return 'I[0x90100>>2]|='+('1' if i.address==0x42590 else '2')
    if m == 'call':
        name = rev[int(a,16)]
        if name=='StartErrDialog_' and i.address in oxidation_errors:
            reason = oxidation_errors[i.address]
            return f'if(!io.dialogHost)throw Object.assign(Error("MODEL"),{{reason:"{reason}"}}); io.startErrDialog(eax)'
        if i.address in (0x46d10,0x38db1) and name=='MACHIN':
            return 'io.stamp(io.now,!!io.legacyDate)'
        # Other callers build unported progress/diagnostic strings.
        if name=='GFMT' and not 0x38da0<=i.address<=0x39434:
            return ''
        if name in names:
            return 'esp-=4; '+name+'()'
        if (0x2b2b0<=i.address<0x2bb40 or 0x46120<=i.address<0x4ada0 or 0x53fd0<=i.address<=0x546ef or 0x3cb50<=i.address<0x3e1b0 or 0x48370<=i.address<=0x483fd or 0x30bb0<=i.address<=0x39434 or 0x39e70<=i.address<=0x3a14d or 0x39750<=i.address<=0x39d17) and (name.startswith('RT@') or name.startswith('IF@X')):
            return 'io.call("'+name[3:]+'")'
        return runtime[name]
    if m=='sar':
        return a+'>>='+b
    if m=='idiv':
        return '[eax,edx]=io.idiv(eax,'+a+')'
    if m.startswith('j'):
        if m == 'jmp':
            return 'pc='+a+'; continue'
        cond = dict(je='==',jne='!=',jg='>',jge='>=',jl='<',jle='<=',ja='>',jae='>=',jb='<',jbe='<=')[m]
        test='z'+cond+'0'
        if data[i.address-3:i.address]==bytes.fromhex('dfe09e') or i.address in (0x22ec1,0x230a2,0x45fa0):
            test='io.fpBranch(z,"'+m+'")'
        return f'if(io.cover)io.cover[{i.address}]|=({test}?1:2); if('+test+'){pc='+a+'; continue}'
    if m == 'ret':
        return 'esp+='+str(4+int(a or '0',0))+'; return'
    if m == 'lea':
        return a+'=('+b[3:-5]+')|0'
    if m == 'mov':
        return a+'='+b+'|0'
    if m == 'movzx':
        return a+'='+('eax' if b=='al' else b)+'&255'
    if m == 'setne':
        return 'eax=(eax&~255)|Number(z!=0)'
    if m == 'sete':
        return 'eax=(eax&~255)|Number(z==0)'
    if m == 'test':
        return 'z='+a+'&'+b
    if m == 'cmp':
        return 'z='+a+'-('+b+'|0)'
    if m == 'push':
        return 'v='+a+'; esp-=4; I[esp>>2]=v'
    if m == 'pop':
        return a+'=I[esp>>2]; esp+=4'
    if m in ('inc','dec','add','sub','xor','shl','or'):
        op = dict(inc='+',dec='-',add='+',sub='-',xor='^',shl='<<',**{'or':'|'})[m]
        return 'z='+a+'=('+a+op+'('+(b or '1')+'))|0'
    if m in ('neg','not'):
        return a+'='+('-' if m=='neg' else '~')+a
    if m == 'imul':
        return a+'=Math.imul('+(b+','+c if c else a+','+b)+')'
    if m in ('nop','sahf','fnstsw'):
        return ''
    if m in ('fld','fild','fld1','fldz','fldl2e','fldln2','fldlg2'):
        source = dict(fld1='1',fldz='0',fldl2e='Math.LOG2E',fldln2='Math.LN2',fldlg2='Math.LOG10E*Math.LN2').get(m,a)
        return 's[t-1]='+source+'; t--'
    if m in ('fistp','fist'):
        assert i.op_str.startswith('dword ptr')
        return a+'=io.integerStore(s[t])'+('; t++' if m.endswith('p') else '')
    if m in ('fst','fstp'):
        return a+'=s[t]'+('; t++' if m.endswith('p') else '')
    if m == 'fxch':
        return 'v=s[t]; s[t]='+a+'; '+a+'=v'
    if m in ('fcomp','fcompp'):
        return 'z=io.fpCompare(s[t],'+(a+'); t++' if a else 's[t+1]); t+=2')
    if m[:4] in ('fadd','fsub','fmul','fdiv'):
        left,right = (a,b or 's[t]') if b or m.endswith('p') else ('s[t]',a)
        op = dict(fadd='+',fsub='-',fmul='*',fdiv='/')[m[:4]]
        expr = right+op+left if 'r' in m else left+op+right
        return left+'='+expr+('; t++' if m.endswith('p') else '')
    return dict(fabs='s[t]=Math.abs(s[t])',fchs='s[t]=-s[t]',fsqrt='s[t]=Math.sqrt(s[t])',
                fprem='s[t]%=s[t+1]',fscale='s[t]=io.scale87(s[t],s[t+1])',
                f2xm1='s[t]=Math.expm1(Math.LN2*s[t])',fyl2x='s[t+1]*=Math.log2(s[t]); t++',
                fpatan='s[t+1]=Math.atan2(s[t+1],s[t]); t++')[m]

def emit(name):
    ins = scan(name)
    labels = {sym[name]} | {int(i.op_str,16) for i in ins if i.mnemonic.startswith('j')}
    yield 'function '+name+'(){let pc='+hex(sym[name])+'; for(;;){'
    yield 'if(--budget<0)throw Error("LIMIT"); switch(pc){'
    for i in ins:
        if i.address in labels:
            yield 'case '+hex(i.address)+':'
        if i.address == 0x51b36:  # OXID2, accepted step before time accumulation
            yield '  if(io.timeStep)io.timeStep(F[0x69a78/4],F[0x7d79c/4],F[0x74978/4]);'
        if i.address == 0x4bd20:  # SESTRT, all three REAL outputs still live after CHASUM
            yield '  if(io.dose)io.dose(I[(esp+4)>>2],F[(esp+12)>>2],F[esp>>2],F[(esp+8)>>2]);'
        if i.address == 0x42e84:  # RESDEP, interval test after a logarithmic interpolation
            yield '  if(io.junctionStep)io.junctionStep(ebp,I[0x749a0>>2],F[(esp+0x114)>>2],F[(esp+0xa4)>>2],F[(esp+0xf4)>>2],F[(esp+0x98)>>2],F[(esp+0x16c)>>2]);'
        line = translate(i)
        if line:
            yield '  '+line+';'
    yield 'default: throw Error("BRANCH")}}}'

def build():
    yield '// Generated by tools/lift.py from ICECREM 4.3. Changes belong in the generator.'
    yield 'function iceKernel(){'
    yield '''const view=new DataView(new ArrayBuffer(1<<20)), F=new Float32Array(view.buffer), I=new Int32Array(view.buffer);
const s=new Float64Array(32), B=new Uint8Array(view.buffer);
let t=24, eax,ebx,ecx,edx,esi,edi,esp,ebp,z,v,budget;
function invoke(name,args=[]){
    budget=250000000;
    t=24;
    [eax,edx,ebx,ecx]=args;
    // EPI -> OXITRI 52a06 reads a local before its first write. Never let
    // a prior SESTRT or other top-level operation seed an unrelated solve.
    if(name==='EPI')I.fill(0,0xee000>>2,0xf0000>>2);
    esp=0xf0000;
    for(let i=args.length-1;i>=4;i--){esp-=4;I[esp>>2]=args[i]}
    esp-=4;
    procedures[name]();
    if(esp!==0xf0000 || t!==(['CUMIN','FNI','UMOD','UTH','CNIEFF','ARRHEN'].includes(name)?23:24))throw Error("STACK "+name+" "+esp+" "+t);
    return name==="ISTRT"||name==="NBLEN"?eax:s[t];
}
'''
    yield Path("tools/extended.js").read_text(encoding="utf-8-sig")
    import json
    from watcom_errors import messages
    yield 'const watcomMessages='+json.dumps(messages(data),separators=(',',':'))+';'
    yield Path("src/winReader.js").read_text(encoding="utf-8-sig").split("// BEGIN Watcom decimal")[1].split("// END Watcom decimal")[0]
    yield Path("src/watcomFloat.js").read_text(encoding="utf-8-sig").split("// BEGIN Watcom EFG")[1].split("// END Watcom EFG")[0]
    yield Path("tools/records.js").read_text(encoding="utf-8-sig")
    # Only the constant pools and model tables, no executable instructions.
    yield '''function loadCommon(offset,encoded){
    const target=B.subarray(offset,offset+encoded.length/4*3);
    if(target.setFromBase64)target.setFromBase64(encoded);
    else{
        const bytes=atob(encoded);
        for(let j=0;j<bytes.length;j++)target[j]=bytes.charCodeAt(j);
    }
}'''
    for start,end in [(0x689f0,0x68a70),(0x62324,0x62384),(0x5b168,0x5b2d0),(0x6363c,0x637f0),(0x63d0c,0x63de0),(0x5d778,0x5dc00),(0x62cbc,0x62d4c),(0x5ee6c,0x5ef10),(0x5c010,0x5d638),(0x62600,0x62c0c),(0x58218,0x58380),(0x615dc,0x615e0),(0x58540,0x58724),(0x5d638,0x5d7a0),(0x5eaf0,0x60068),(0x62c0c,0x62c98),(0x61b08,0x61ba0),(0x65294,0x670c4),(0x68a70,0x697d4)]:
        import base64
        yield f"loadCommon({start},'{base64.b64encode(data[start:end]).decode()}')"
    for start,end in [(0x5e788,0x5e794),(0x5e92d,0x5e92e),(0x600d8,0x60110),(0x6340c,0x635d4),(0x63e6c,0x63ea0)]:
        yield f"loadCommon({start},'{base64.b64encode(data[start:end]).decode()}')"
    yield 'F[0x68a70>>2]=Math.fround(1e-4)/Math.fround(1e-30); F[0x68a78>>2]=1e-6; F[0x68a80>>2]=22; F[0x68a84>>2]=30; F[0x68a88>>2]=26; F[0x68a8c>>2]=1e-22;'
    yield Path("src/cumin.js").read_text(encoding="utf-8-sig")
    yield Path("tools/portable.js").read_text(encoding="utf-8-sig")
    yield Path("tools/oxidation.js").read_text(encoding="utf-8-sig")
    yield Path("tools/tridiagonal.js").read_text(encoding="utf-8-sig")
    yield Path("tools/electrical.js").read_text(encoding="utf-8-sig")
    from structured import structured
    from functools import lru_cache
    @lru_cache(None)
    def cleanup(proc):
        sizes={int(i.op_str or '0',0) for i in scan(proc) if i.mnemonic=='ret'}
        assert len(sizes)==1,proc
        return sizes.pop()
    for n in names:
        if n in ('OXID2','EPI','RESDEP','UTH','UMOD','ANPASS','PLOTER','EXPFMT','PRIOUT'):
            yield from structured(n,scan(n),translate,cleanup)
        elif n not in portable:yield from emit(n)
    yield 'const procedures={'+','.join(names)+'}; return {invoke,F,I,io}}'
    yield 'if(typeof module!=="undefined")module.exports=iceKernel;'

if __name__ == '__main__':
    Path('src/kernel.js').write_text('\n'.join(build())+'\n',encoding='utf8')





