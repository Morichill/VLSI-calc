// Watcom formatted sequential I/O for the lifted interchange routines.
// Logical units live entirely in memory, never on the host file system.
const io=(()=>{
  let rows,index,col,fields,pos,line,format,internal,reading,ios,listWidth;
  const bad=()=>{throw Error('PROFILE')};
  const at=a=>view.getUint32(a,true);
  const string=(a,n)=>{
    if(n>8192||a+n>B.length)bad();
    return String.fromCharCode(...B.subarray(a,a+n)).replace(/\0/g,' ');
  };
  // Character descriptors are byte strings. Only 0x20 is padding.
  function characters(a){
    const ptr=at(a),n=at(a+4);
    if(n>8192||ptr+n>B.length)bad();
    return B.subarray(ptr,ptr+n);
  }
  // The original checks the start position against n, then compares m bytes
  // even when a match ends beyond n. Keep all accesses in guest memory.
  function xIndex(ptr,pattern,n,m){
    if(![ptr,pattern,n,m].every(v=>Number.isSafeInteger(v)&&v>=0)||
       n>8192||m>8192||ptr+n>B.length||pattern+m>B.length)bad();
    if(!n)return 0;
    if(!m)return 1;
    const available=Math.min(B.length-ptr,n+m-1);
    const bytes=String.fromCharCode(...B.subarray(ptr,ptr+available));
    const query=String.fromCharCode(...B.subarray(pattern,pattern+m));
    return bytes.indexOf(query)+1;
  }
  function charByte(value,descriptor){
    value|=0;
    if(value<-128||value>255){
      const error=io.lastRuntimeError=runtimeError(0x1904);
      if(io.runtimeMessage)io.runtimeMessage(error.line);
      if(!error.resume){
        if(io.runtimeStop)io.runtimeStop(error.line);
        throw RangeError(error.line);
      }
    }
    const ptr=at(descriptor);
    if(ptr>=B.length)bad();
    B[ptr]=value&255;
    return ptr;
  }
  function charIndex(a,b){
    return xIndex(at(a),at(b),at(a+4),at(b+4));
  }
  // Watcom folds only ASCII A..Z. Preserve EDX and EBX at each exit.
  function compareBytes(op,a,b,n){
    const cString=op==='stricmp_'||op==='strcmpi_',memory=op==='memicmp_';
    if(!cString&&(!Number.isInteger(n)||n<0||n>B.length))bad();
    for(let i=0;cString||i<n;i++){
      const left=B[a+i],right=B[b+i];
      if(left===undefined||right===undefined)bad();
      const x=cLower(left),y=cLower(right);
      if(x!==y||(!memory&&y===0))return [x-y,cString||x!==y?y:b+i,cString?n:n-i];
    }
    return [0,b+n,0];
  }
  // The Win386 executable owns a contiguous table of NUL-terminated messages.
  const errorPointers=[];
  let errorPtr=0x6048c;
  for(const message of ["Error 0", "No such file or directory", "Argument list too big", "Exec format error", "Bad file number", "Not enough memory", "Permission denied", "File exists", "Cross-device link", "Invalid argument", "File table overflow", "Too many open files", "No space left on device", "Argument too large", "Result too large", "Resource deadlock would occur", "unknown error"]){
    errorPointers.push(errorPtr);
    for(const c of message)B[errorPtr++]=c.charCodeAt(0);
    B[errorPtr++]=0;
  }
  function cError(code){return errorPointers[code>>>0]??errorPointers[16]}
  function byteOp(op,dst,arg,n){
    const fill=op==='memset_';
    if(!Number.isInteger(n)||n<0||!Number.isInteger(dst)||dst<0||dst+n>B.length||
       !fill&&(!Number.isInteger(arg)||arg<0||arg+n>B.length))bad();
    if(fill){
      B.fill(arg&255,dst,dst+n);
      return [dst,Math.imul(arg&255,0x01010101)];
    }
    if(op==='memcpy_'&&dst>arg&&dst<arg+n){
      // Watcom copies forward by DWORD, then forward by byte, even on overlap.
      let i=0;
      for(;i+4<=n;i+=4)view.setUint32(dst+i,view.getUint32(arg+i,true),true);
      for(;i<n;i++)B[dst+i]=B[arg+i];
    }else B.copyWithin(dst,arg,arg+n);
    return [dst,op==='memmove_'&&arg!==dst?16:arg];
  }
  function stackMath(op,sp){
    // fabs_ clears the sign in the caller's argument slot before loading it.
    if(op==='fabs_')B[sp+7]&=127;
    const x=view.getFloat64(sp,true);
    if(op==='fabs_')return x;
    const result=op==='pow_'?Math.pow(x,view.getFloat64(sp+8,true)):
      ({log_:Math.log,log2_:Math.log2,log10_:Math.log10,exp_:Math.exp})[op](x);
    if(!Number.isFinite(result))bad();
    return result;
  }
  function splitDouble(op,sp){
    const x=view.getFloat64(sp,true);
    if(op==='floor_')return Math.floor(x);
    const dst=at(sp+8);
    if(op==='modf_'){
      const i=Math.trunc(x);
      view.setFloat64(dst,i,true);
      return x-i;
    }
    // Win386 replaces the exponent bits even for nonzero subnormals.
    const temp=new DataView(new ArrayBuffer(8));
    temp.setFloat64(0,x,true);
    const hi=temp.getUint32(4,true);
    view.setInt32(dst,x===0?0:((hi>>>20)&2047)-1022,true);
    if(x===0)return x;
    temp.setUint32(4,(hi&0x800fffff)|0x3fe00000,true);
    return temp.getFloat64(0,true);
  }
  function cItoa(value,dst,radix,signed,long=false){
    if(!Number.isInteger(radix)||radix<2||radix>36||!Number.isInteger(dst)||dst<0)bad();
    const num=signed&&radix===10?value|0:value>>>0;
    const digits=num.toString(radix);
    if(dst+digits.length>=B.length)bad();
    for(let i=0;i<digits.length;i++)B[dst+i]=digits.charCodeAt(i);
    B[dst+digits.length]=0;
    // Last division leaves the most significant digit in EDX.
    return [dst,long?digits.charCodeAt(num<0?1:0):parseInt(digits[num<0?1:0],radix)];
  }
  function cCopy(dst,src,n){
    const bounded=n!==undefined;
    if(!Number.isInteger(dst)||dst<0||!Number.isInteger(src)||src<0||
       bounded&&(!Number.isInteger(n)||n<0||n>B.length-dst))bad();
    let used=0;
    while(!bounded||used<n){
      if(src+used>=B.length||dst+used>=B.length)bad();
      const byte=B[src+used];
      if(!byte){
        if(!bounded){
          B[dst+used]=0;
          // Watcom advances EDX in pairs, including a NUL in the second byte.
          return [dst,src+used+(used&1)];
        }
        B.fill(0,dst+used,dst+n);
        break;
      }
      B[dst+used]=byte;
      used++;
    }
    return [dst,src+used,0];
  }
  function cFind(ptr,arg,set=false){
    // Watcom strchr compares the whole integer with a zero-extended byte.
    let mask;
    if(set){
      mask=new Uint8Array(256);
      while(B[arg]){
        mask[B[arg++]]=1;
      }
      if(B[arg]===undefined)bad();
    }
    for(;ptr<B.length;ptr++){
      const v=B[ptr];
      if(v===undefined)bad();
      if(set?mask[v]:v===arg)return ptr;
      if(!v)return 0;
    }
    bad();
  }
  function cFloat(x,type,precision,alt){
    if(!Number.isFinite(x)||precision>32)bad();
    return watcomMagnitude(x,type,precision,alt);
  }
  // Stack arguments are caller-cleaned.
  function cSprintf(sp){
    const dst=at(sp),ptr=at(sp+4);
    let pos=sp+8,out='';
    const arg=()=>{const v=at(pos);pos+=4;return v};
    const bytes=p=>string(p,cLength(p));
    const fmt=bytes(ptr);
    for(let i=0;i<fmt.length;){
      if(fmt[i]!=='%'){out+=fmt[i++];continue}
      const m=/^%([-+ #0]*)(\*|\d+)?(?:\.(\*|\d*))?([hl]?)([diuoxXpcsneEfgG%])/.exec(fmt.slice(i));
      if(!m)bad();
      i+=m[0].length;
      const [,flags,w,p,size,type]=m;
      const num=s=>s==='*'?arg()|0:Number(s||0);
      const width=num(w),precision=p===undefined?-1:num(p);
      if(Math.abs(width)>8192||precision>8192)bad();
      if(type==='%'){out+='%';continue}
      const left=width<0||flags.includes('-');
      let v=arg(),prefix='',body,zero=false;
      if(type==='n'){
        const short=size==='h';
        if(v+(short?2:4)>B.length)bad();
        if(short)view.setUint16(v,out.length,true);
        else view.setUint32(v,out.length,true);
        continue;
      }
      zero=flags.includes('0')&&!left;
      if('eEfgG'.includes(type)){
        const value=view.getFloat64(pos-4,true);
        pos+=4;
        const finite=Number.isFinite(value);
        body=finite?cFloat(Math.abs(value),type,precision,flags.includes('#')):Number.isNaN(value)?'nan':'inf';
        // A NaN loses its sign in ordinary numeric comparisons.
        const negative=finite?value<0&&/[1-9]/.test(body):view.getInt32(pos-4,true)<0;
        prefix=negative?'-':flags.includes('+')?'+':flags.includes(' ')?' ':'';
        if(body.length+Number(prefix==='-')+Number(type==='f'&&precision===0&&!flags.includes('#'))>39){prefix='';body='*'.repeat(39)}
      }
      else if(type==='s')body=bytes(v).slice(0,precision<0?undefined:precision);
      else if(type==='c')body=String.fromCharCode(v&255);
      else if(type==='p')body=v.toString(16).padStart(Math.max(8,precision),'0');
      else{
        const signed=type==='d'||type==='i',alt=flags.includes('#');
        if(size==='h')v=signed?v<<16>>16:v&65535;
        else if(signed)v|=0;
        const radix=type==='o'?8:type.toLowerCase()==='x'?16:10;
        if(signed)prefix=v<0?'-':flags.includes('+')?'+':flags.includes(' ')?' ':'';
        if(alt&&radix===16&&v)prefix='0'+type;
        body=!v&&precision===0?'':Math.abs(v).toString(radix);
        if(alt&&radix===8&&body)body='0'+body;
        if(type==='X')body=body.toUpperCase();
        body=body.padStart(Math.max(0,precision),'0');
        zero=flags.includes('0')&&precision<0&&!left;
      }
      const pad=(zero?'0':' ').repeat(Math.max(0,Math.abs(width)-body.length-prefix.length));
      out+=left?prefix+body+pad:zero?prefix+pad+body:pad+prefix+body;
      if(out.length>65535)bad();
    }
    if(dst+out.length>=B.length)bad();
    for(let j=0;j<out.length;j++)B[dst+j]=out.charCodeAt(j);
    B[dst+out.length]=0;
    return out.length;
  }
  function cStrtod(ptr,end){
    const len=cLength(ptr);
    let s='';
    for(let i=0;i<len;i+=4096)s+=String.fromCharCode(...B.subarray(ptr+i,ptr+Math.min(i+4096,len)));
    const [value,used]=winDecimal(s);
    if(end)view.setUint32(end,ptr+used,true);
    return value;
  }
  function cAtoi(ptr){
    // 6061C classification table: only HT..CR and ASCII space, then 0..9.
    let c=B[ptr];
    while(c===32||c>=9&&c<=13)c=B[++ptr];
    const negative=c===45;
    if(negative||c===43)c=B[++ptr];
    let value=0;
    while(c>=48&&c<=57){
      value=(Math.imul(value,10)+c-48)|0;
      c=B[++ptr];
    }
    if(c===undefined)bad();
    return negative?(-value)|0:value;
  }
  function cUpper(v){return v>=97&&v<=122?v-32:v}
  function cLower(v){return v>=65&&v<=90?v+32:v}
  function cUpperString(ptr){
    const end=ptr+cLength(ptr);
    for(let i=ptr;i<end;i++)B[i]=cUpper(B[i]);
    return ptr;
  }
  function cLength(ptr){
    if(!Number.isInteger(ptr)||ptr<0)bad();
    const end=B.indexOf(0,ptr);
    if(end<0)bad();
    return end-ptr;
  }
  function cCompare(a,b){
    if(a===b)return [0,b];
    // strcmp_ advances EDX after four matching dwords, including
    // a matching fourth word which contains the terminator.
    for(let i=0;;i++){
      const left=B[a+i],right=B[b+i];
      if(left===undefined||right===undefined)bad();
      if(left!==right)return [left<right?-1:1,b+i-i%16];
      if(!left){
        const off=i-i%16;
        const next=i%16>=12&&a+off+16<=B.length&&b+off+16<=B.length&&
          view.getUint32(a+off+12,true)===view.getUint32(b+off+12,true);
        return [0,b+off+(next?16:0)];
      }
    }
  }
  function lexCmp(a,b){
    const x=characters(a),y=characters(b);
    for(let j=0;j<Math.max(x.length,y.length);j++){
      const diff=(x[j]??32)-(y[j]??32);
      if(diff)return Math.sign(diff);
    }
    return 0;
  }
  // 167BE uses forward MOVSD then MOVSB. TypedArray.set snapshots
  // overlapping data, which differs when a write changes a later read.
  function copyField(dest,src,n){
    const from=src.byteOffset;
    if(dest<=from||dest>=from+n){
      B.set(src.subarray(0,n),dest);
      return;
    }
    let i=0;
    for(;i+4<=n;i+=4)view.setUint32(dest+i,view.getUint32(from+i,true),true);
    for(;i<n;i++)B[dest+i]=src[i];
  }
  function moveString(a,b){
    const x=characters(a),y=characters(b);
    copyField(x.byteOffset,y,Math.min(x.length,y.length));
    if(y.length<x.length)x.fill(32,y.length);
  }
  // Cat writes a fixed field. TCat stores the computed length in a temporary.
  function concatString(dest,args,temp){
    const start=at(dest),limit=temp?Math.min(8192,B.length-start):characters(dest).length;
    if(limit<0)bad();
    let used=0;
    for(const ptr of args){
      if(!temp&&used===limit)break;
      const src=characters(ptr);
      if(temp&&src.length>limit-used)bad();
      const n=Math.min(src.length,limit-used);
      copyField(start+used,src,n);
      used+=n;
    }
    if(temp)view.setUint32(dest+4,used,true);
    else B.fill(32,start+used,start+limit);
  }
  const get=a=>string(at(a),at(a+4));
  function put(a,str){
    const n=at(a+4),ptr=at(a);
    if(n>8192||ptr+n>B.length)bad();
    for(let j=0;j<n;j++)B[ptr+j]=str.charCodeAt(j)||32;
  }
  // GFMT builds one or two 9-character edit descriptors. Decode only
  // the bounded grammar emitted by EXPFMT, never evaluate format text.
  function scanFormat(text){
    const fields=[];
    let scale=0;
    const m=text.trim().match(/^\(T2,(.*)\)$/);
    if(!m)bad();
    let rest=m[1];
    fields.push(' ');
    while(rest){
      const token=rest.match(/^(?:([01])P([EF])(\d+)\.(\d+)|([1-9])X|'(,  )')\s*(?:,|$)/);
      if(!token||fields.length>8)bad();
      if(token[6])fields.push(token[6]);
      else if(token[5])fields.push(' '.repeat(+token[5]));
      else{
        scale=+token[1];
        const w=+token[3],d=+token[4];
        if(w>16||d>9)bad();
        fields.push({op:token[2]==='E'?4:6,w,d,scale});
      }
      rest=rest.slice(token[0].length);
    }
    return fields;
  }
  // Immutable FORMAT tables and bounded dynamic EXPFMT strings.
  const formats=new Map();
  function decode(key){
    if(!key)return null;
    if(formats.has(key))return formats.get(key);
    const descriptors=parseFormat(key);
    if(formats.size>=64)formats.clear();
    formats.set(key,descriptors);
    return descriptors;
  }
  function parseFormat(a){
    if(typeof a==='string')return scanFormat(a);
    if(!a)return null;
    const watcomColumnOrigin=(a>=0x5d432&&a<=0x5d4d4)||(a>=0x5ee6c&&a<=0x5eeca);
    const fields=[];
    let repeat=1,scale=0;
    while(fields.length<2048){
      const op=B[a++];
      if(op===20)continue;
      if(op===21)return fields;
      if(op===26){repeat=at(a);a+=4;continue}
      if(op===22){fields.push('\n');continue}
      if(op===11){scale=view.getInt32(a,true);a+=4;continue}
      if(op===18){fields.push(' '.repeat(at(a)));a+=4;continue}
      if(op===8||op===15){
        const n=at(a);a+=4;
        if(n>4096)bad();
        fields.push(op===8?string(a,n):' '.repeat(watcomColumnOrigin?n-1:n));
        if(op===8)a+=n;
        continue;
      }
      let w,d=0;
      if(op===0){w=at(a);a+=4}
      else if([9,4,6].includes(op)){w=B[a++];d=B[a++];if(op===4)a++}
      else throw Error('FORMAT '+op+' '+a.toString(16));
      if(w>4096||repeat>4096)bad();
      for(let j=0;j<repeat;j++)fields.push({op,w,d,scale});
      repeat=1;
    }
    bad();
  }
  function flush(){
    if(reading){index++;col=0}
    else if(internal)put(internal,line);
    else rows.push(io.plot?line.replace(/^  /,' '):line);
    line='';
  }
  function next(){
    while(typeof fields[pos]==='string'){
      const x=fields[pos++];
      if(x==='\n')flush();else if(reading)col+=x.length;else line+=x;
    }
    return fields[pos];
  }
  function field(){
    if(!next()){flush();pos=0}
    const item=next();pos++;
    if(!item)bad();
    return item;
  }
  function out(value){
    if(!fields){
      const token=' '+value;
      if(listWidth&&line.length+token.length>listWidth)flush();
      line+=token;
      return;
    }
    const {op,w,d,scale}=field();
    let str=String(value);
    if(op===0&&w===0){line+=str;return}
    if(op===6)str=value.toFixed(d);
    if(op===4&&scale===1){
      const [m,e]=value.toExponential(d).split('e');
      str=m+'E'+(Number(e)<0?'-':'+')+String(Math.abs(e)).padStart(2,'0');
    }else if(op===4){
      let [mantissa,e]=Math.abs(value).toExponential(d-1).split('e');
      const exponent=value?Number(e)+1:0;
      str=(value<0?'-':'')+'0.'+mantissa.replace('.','')+'E'+(exponent<0?'-':'+')+String(Math.abs(exponent)).padStart(2,'0');
      if(str.length>w)str=str.replace('0.','.');
    }
    if(str.length>w&&op!==0){if(internal)str='*'.repeat(w);else bad()}
    line+=str.slice(0,w).padStart(w);
  }
  // Watcom list-directed READ. Keep the token, never expand n*value.
  // A slash stops only this statement and null fields leave memory intact.
  let remaining,repeated;
  const listToken=/(?:(\d+)\*)?([^,\s/]*)/y;
  function listField(row,offset){
    while(offset<row.length&&/\s/.test(row[offset]))offset++;
    listToken.lastIndex=offset;
    const [,repeat,token]=listToken.exec(row);
    const count=repeat===undefined?1:Number(repeat);
    if(count<1||count>2147483647)bad();
    let next=listToken.lastIndex;
    if(token)while(next<row.length&&/\s/.test(row[next]))next++;
    if(row[next]===',')next++;
    return {token,count,next};
  }
  // DLMESS reads a single REAL for the oxide, then two per data record.
  // Ignore trailing columns and never expand repetitions into arrays.
  function profileRecord(row,pair){
    const first=listField(row,0);
    if(!first.token)bad();
    const x=Math.fround(listValue(6,first.token));
    if(!pair)return x;
    if(first.count>1)return [x,x];
    const second=listField(row,first.next);
    if(!second.token)bad();
    return [x,Math.fround(listValue(6,second.token))];
  }
  function listInput(type){
    if(remaining>0){
      remaining--;
      if(type===repeated.type)return repeated.value;
      return listValue(type,repeated.token);
    }
    while(index<rows.length){
      const row=rows[index];
      while(col<row.length&&/\s/.test(row[col]))col++;
      if(col===row.length){index++;col=0;continue}
      if(row[col]==='/')return null;
      const {token,count,next}=listField(row,col);
      col=next;
      const value=listValue(type,token);
      if(count>1){
        remaining=count-1;
        repeated={token,type,value};
      }
      return value;
    }
    bad();
  }
  function listValue(type,token){
    if(!token)return null;
    if(type===2){
      if(!/^\.?[tf]/i.test(token))bad();
      return Number(/^\.?t/i.test(token));
    }
    if(type===5){
      if(!/^[+-]?\d+$/.test(token))bad();
      const value=Number(token);
      if(value< -2147483648||value>2147483647)bad();
      return value;
    }
    if(/^0[box]/i.test(token))bad();
    return numericInput(type,token);
  }
  function input(type){
    let str;
    if(fields){
      const {w}=field();
      if(index>=rows.length)bad();
      str=rows[index].slice(col,col+w).padEnd(w);col+=w;
    }else if(type===0){
      if(index>=rows.length)bad();
      str=rows[index].slice(col+1);col=rows[index].length;
    }else return listInput(type);
    if(type===0)return str;
    if(type===2)return Number(/^\.?t|^1/i.test(str.trim()));
    return numericInput(type,str.trim());
  }
  function numericInput(type,str){
    // Watcom accepts an exponent sign without E, including 1.-3 and .25+3.
    const decimal=str.replace(/[Dd]/,'e').replace(/([\d.])([-+]\d+)$/,'$1e$2');
    const v=Number(decimal);
    if(!Number.isFinite(v)||type===5&&!Number.isInteger(v))bad();
    return v;
  }
  function readInto(data,k,type){
    const value=input(type);
    if(value!==null)data[k]=value;
  }
  // The indirect REAL*4 entry points allow non-word-aligned addresses.
  function refReal(address){
    if(!Number.isInteger(address)||address<0||address>B.length-4)bad();
    return view.getFloat32(address,true);
  }
  function xSign(a,b){return realSign(refReal(a),refReal(b))}
  function xNint(a){return nint(refReal(a))}
  function realSign(x,y){
    return (Math.fround(y)<0?-1:1)*Math.abs(Math.fround(x));
  }
  // All lifted FIST(P) stores follow Watcom __CHP. Masked x87 overflow
  // writes integer indefinite, whereas Int32Array alone wraps modulo 2^32.
  function integerStore(v){
    return v>=-2147483648&&v<=2147483647?v|0:-2147483648;
  }
  // FCOM(P) + FNSTSW + SAHF sets CF and ZF together for unordered operands.
  function fpCompare(a,b){return a===b?0:a-b}
  function fpBranch(z,op){
    switch(op){
      case 'je':return z===0||Number.isNaN(z);
      case 'jne':return z!==0&&!Number.isNaN(z);
      case 'jb':return !(z>=0);
      case 'jbe':return !(z>0);
      case 'ja':return z>0;
      case 'jae':return z>=0;
      default:bad();
    }
  }
  function idiv(a,b){
    a|=0;b|=0;
    if(!b||a===-2147483648&&b===-1)bad();
    return [(a/b)|0,(a%b)|0];
  }
  // Keep the power of two normal until the last multiplication.
  function scale87(x,y){
    if(!Number.isFinite(y))return x*2**y;
    let n=Math.trunc(y);
    for(let i=0;i<2&&n>1023;i++){x*=2**1023;n-=1023}
    for(let i=0;i<2&&n< -1022;i++){x*=2**-969;n+=969}
    return x*2**Math.max(-1022,Math.min(1023,n));
  }
  // Watcom IF@DPOW dispatches exceptional operands to 16A58.
  // 16A58 returns +0 on overflow with a negative exponent.
  function runtimeError(code,...args){
    const template=watcomMessages[code];
    if(!Number.isInteger(code)||!template)throw RangeError('RTErr');
    const text=template.replace(/%([si])([12])/g,(_,type,index)=>{
      const value=args[index-1];
      if(type==='i'&&Number.isInteger(value))return String(value>>>0);
      if(type==='s'&&typeof value==='string')return value.split('\0')[0];
      throw RangeError('RTErr argument');
    });
    const flags=I[0x7e6c4>>2]|=0x20;
    return {code,line:'*ERR* '+text,resume:!!(flags&0x80)};
  }
  function intrinsic(fn,x){
    const value=({ABS:Math.abs,EXP:Math.exp,LOG:Math.log,LOG2:Math.log2,LOG10:Math.log10})[fn](x);
    if(Number.isFinite(value))return value;
    if(!Number.isFinite(x))bad();
    const math=fn==='EXP'?0x8104:(x===0?0x1080:0x1040)+({LOG:10,LOG2:9,LOG10:11})[fn];
    const code=fn==='EXP'?0x1801:fn==='LOG2'?0x600:x===0?0x1903:0x1900;
    io.onRuntimeError?.(code,math,x);
    for(const n of code===0x600?[code]:[code,0x600]){
      const diag=io.lastRuntimeError=runtimeError(n);
      io.trace?.push(['RTErr',math,n]);
      io.runtimeMessage?.(diag.line);
      if(!diag.resume){io.runtimeStop?.(diag.line);return value}
    }
    return 0;
  }
  function dpow(x,y){
    const value=Math.pow(x,y);
    const code=x===0?0:x<0&&!Number.isInteger(y)?1:!Number.isFinite(value)?2:null;
    if(code!==null&&io.trace)io.trace.push(['DPOW',code,x,y]);
    if(x===0&&y>0)return 0;
    if(Number.isFinite(x)&&Number.isFinite(y)&&code!==null){
      if(code===2&&y<0)return 0;
      const math=code===0?(y===0?0x4047:0x8047):code===1?0x2047:x<0?0x1107:0x8107;
      const runtime=[0x0f00,0x0f01,0x1801][code];
      if(io.trace)io.trace.push(['RTErr',math,runtime]);
      const diagnostic=runtimeError(runtime);
      io.lastRuntimeError=diagnostic;
      if(io.onRuntimeError)io.onRuntimeError(runtime,math,x,y);
      if(io.runtimeMessage)io.runtimeMessage(diagnostic.line);
      if(diagnostic.resume){
        // __math2err_ falls through to a second RTErr at 19CCF.
        io.lastRuntimeError=runtimeError(0x0600);
        if(io.runtimeMessage)io.runtimeMessage(io.lastRuntimeError.line);
        if(io.trace)io.trace.push(['RTErr',math,0x0600]);
        return 0;
      }
      if(io.runtimeStop)io.runtimeStop(diagnostic.line);
    }
    return value;
  }
  function nint(x){
    const v=Math.fround(x),r=Math.sign(v)*Math.floor(Math.abs(v)+.5);
    return integerStore(r);
  }
  // x87 comparisons preserve the first operand on equality, including ±0.
  function extreme(op,values){
    if(!values.length)bad();
    let result=values[0];
    for(let j=1;j<values.length;j++){
      if(op==='XAMAX1'?!(result>=values[j]):result>values[j])result=values[j];
    }
    return result;
  }
  function call(op){
    if(io.macroEvents){
      if(op==='SetUnit'||op==='SetFmt')io.macroEvents.push([op,eax]);
      if(op==='IOWrite'||op==='IOClose')io.macroEvents.push([op]);
    }
    if(io.trace&&['OutREAL','OutINT4','SetFmt'].includes(op))
      io.trace.push([op,op==='OutREAL'?Math.fround(s[t]):eax]);
    const sp=esp>>2,count=I[sp];
    switch(op){
      case 'XMIN0':eax=extreme(op,I.subarray(sp+1,sp+count+1));break;
      case 'XAMAX1':case 'XAMIN1':s[--t]=extreme(op,F.subarray(sp+1,sp+count+1));break;
      case 'Move':moveString(eax,edx);break;
      case 'TCat':case 'Cat':concatString(I[sp+1],I.subarray(sp+2,sp+count+2),op==='TCat');break;
      case 'LexCmp':eax=lexCmp(eax,edx);break
      case 'IOClose':eax=io.closeUnit?.(io.unit)??0;break;
      case 'SetUnit':io.unit=eax;break;
      case 'SetStat':case 'SetErr':case 'SetEnd':break;
      case 'SetIOS':ios=eax;I[ios>>2]=0;break;
      case 'FmtScan':format=get(eax);if(io.trace)io.trace.push(['format',format]);break;
      case 'SetFmt':format=eax;break;
      case 'SetIntl':internal=eax;break;
      case 'IORew':index=0;col=0;eax=0;break;
      case 'IOWrite':case 'IORead':
        remaining=0;repeated=null;
        pos=0;fields=decode(format);line='';reading=op==='IORead';eax=reading&&index>=rows.length?-1:0;
        if(ios)I[ios>>2]=eax;
        break;
      case 'EndIO':
        if(fields)next();
        flush();internal=format=ios=0;break;
      case 'OutREAL':out(s[t++]);break;
      case 'OutINT4':out(eax);break;
      case 'OutLOG4':out(eax?'T':'F');break;
      case 'OutCHAR':out(get(eax));break;
      case 'InpREAL':readInto(F,eax>>2,6);break;
      case 'InpLOG4':readInto(I,eax>>2,2);break;
      case 'InpINT4':readInto(I,eax>>2,5);break;
      case 'InpCHAR':put(eax,input(0));break;
      case 'PrtArr':case 'InpArr':{
        if(edx>20000||edx<0||eax<0||eax+edx*4>B.length||![2,5,6].includes(ebx))bad();
        const data=ebx===6?F:I;
        for(let j=0;j<edx;j++){
          const k=(eax>>2)+j;
          if(reading)readInto(data,k,ebx);
          else out(ebx===2?(data[k]?'T':'F'):data[k]);
        }
        break;
      }
      default:throw Error(op);
    }
  }
  // MACHIN 20e51..21351. Preserve its year overflow only for legacy exports.
  function stamp(date=new Date(),legacy=true){
    const months='JAN FEB MAR APR MAI JUN JUL AUG SEP OCT NOV DEZ'.split(' ');
    const pair=v=>String(v).padStart(2,'0');
    const y=date.getFullYear()-1900;
    const year=legacy?String.fromCharCode(48+Math.trunc(y/10))+(y%10):pair(date.getFullYear()%100);
    put(0x6364c,String(date.getDate()).padStart(2)+'-'+months[date.getMonth()]+'-'+year);
    put(0x6363c,[date.getHours(),date.getMinutes(),date.getSeconds()].map(pair).join(':'));
  }
  // STEPS 2359b..235c3. The input command MACRO (98) leaves the
  // existing flag untouched. END (99) closes unit 8 only once.
  function macroStep(cmd,{dispatch=invoke}={}){
    const before=I[0x670c0>>2],events=[];
    if(cmd===99&&before){
      io.start();io.macroEvents=events;
      try{
        I[0x90400>>2]=-1;
        dispatch('MACOFF',[0x90400,0x670c0]);
      }finally{delete io.macroEvents}
    }
    return {cmd,before,after:I[0x670c0>>2],events};
  }
  return {call,stamp,put,xIndex,charByte,charIndex,cError,byteOp,stackMath,splitDouble,cItoa,cCopy,cFind,cSprintf,cStrtod,cAtoi,cUpper,cLower,cUpperString,cLength,cCompare,compareBytes,lexCmp,moveString,concatString,extreme,realSign,xSign,xNint,nint,scale87,intrinsic,dpow,runtimeError,integerStore,idiv,fpCompare,fpBranch,macroStep,printLine(ptr){if(io.trace)io.trace.push(["line",ptr]);rows.push(string(ptr,80).replace(/ +$/,''))},start(text,plot=false,recordWidth=0){
    io.plot=plot;
    listWidth=recordWidth;
    rows=text===undefined?[]:text.split(/\r\n?|\n/);
    index=col=format=internal=ios=0;
    B.fill(32,0x69639,0x6964a);
  },profileRecord,text:()=>rows.join('\r\n')+'\r\n'};
})();
