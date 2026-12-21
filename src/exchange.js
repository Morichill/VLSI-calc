'use strict';
// Reference fixtures are embedded at build time. Strict profiles deliberately
// reject extensions rather than handing untrusted data to general file readers.
const exFiles=/*EXCHANGE_FILES*/;
const exNames=Object.keys(exFiles);
const exSample=i=>Uint8Array.from(atob(exFiles[exNames[i]]),c=>c.charCodeAt(0));
const exDecode=b=>new TextDecoder('utf-8',{fatal:true}).decode(b).replace(/\r\n/g,'\n');
const exEncode=s=>new TextEncoder().encode(s);
const exMax=524288;
const exCheck=v=>{if(!v)throw new RangeError('Unsupported exchange profile')};
const exEqual=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
const exSeq=(n,fn)=>Array.from({length:n},(_,i)=>fn(i));
function exNum(s){
 exCheck(typeof s==='string'&&/^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/.test(s)&&Number.isFinite(+s));
 return +s;
}
function exKeys(obj,names){
 exCheck(obj&&typeof obj==='object'&&!Array.isArray(obj)&&exEqual(Object.keys(obj).sort(),names?names.split(' ').sort():[]));
}
function exBox(points){
 const x=[...new Set(points.map(v=>v[0]))].sort((a,b)=>a-b);
 const y=[...new Set(points.map(v=>v[1]))].sort((a,b)=>a-b);
 exCheck(points.length===4&&x.length===2&&y.length===2&&new Set(points.map(String)).size===4);
 points.forEach(([a,b],i)=>{const [u,v]=points[(i+1)%4];exCheck(a===u||b===v)});
 return [x[0],y[0],x[1]-x[0],y[1]-y[0]];
}
function exValidate(i,v){
 const matrix=(a,n,max)=>exCheck(Array.isArray(a)&&a.length>0&&a.length<=max&&a.every(row=>
  Array.isArray(row)&&row.length===n&&row.every(x=>Number.isFinite(x)&&Math.abs(x)<=1e60)));
 if(i<=4){
  matrix(v,4,1024);
  for(const [x,y,w,h] of v){
   exCheck(w>0&&h>0&&[x,y,w,h].every(z=>Number.isInteger(z)&&Math.abs(z)<=1e7));
   if(i===2)exCheck(w%2===0&&h%2===0);
   if(i===4)exCheck(x>=0&&y>=0&&x+w<=10000&&y+h<=6000);
  }
 }else if(i<=9){
  exKeys(v,'points faces');matrix(v.points,3,8192);matrix(v.faces,3,8192);
  for(const face of v.faces){
   exCheck(face.every(j=>Number.isInteger(j)&&j>=0&&j<v.points.length));
   exNormal(...face.map(j=>v.points[j]));
  }
 }else if(i<=14||i===17||i===18){
  matrix(v,i===17?3:2,8192);
  if(i===10||i===11)exCheck(v.length===16);
  if(i===17||i===18)exCheck(v.every(([f,y],j)=>f>0&&(!j||f>v[j-1][0])&&(i!==18||y>=0)));
 }else if(i===15){
  exKeys(v,'format version name active routes');
  exCheck(v.format==='VLSI-Studio'&&v.version===1&&typeof v.name==='string'&&Array.isArray(v.routes)&&v.routes.length===1&&v.active===0);
  const r=v.routes[0];exKeys(r,'name source files');exKeys(r.files,'');
  exCheck(typeof r.name==='string'&&r.name.length>0&&typeof r.source==='string'&&r.source.length<=65536);
 }else if(i===16){
  exCheck(Array.isArray(v)&&v.length>0&&v.length<=1024);
  const names=new Set();
  for(const row of v){
   exCheck(Array.isArray(row)&&row.length===4&&typeof row[0]==='string'&&/^[RCL]\d{1,6}$/.test(row[0])&&!names.has(row[0]));
   names.add(row[0]);exCheck(row.slice(1,3).every(x=>Number.isInteger(x)&&x>=0&&x<1e6)&&row[1]!==row[2]&&Number.isFinite(row[3])&&row[3]>0);
  }
 }else{
  exCheck(i===19);exKeys(v,'cells metadata nbformat nbformat_minor');exKeys(v.metadata,'');
  exCheck(v.nbformat===4&&v.nbformat_minor===5&&Array.isArray(v.cells)&&v.cells.length>0&&v.cells.length<=256);
  const ids=new Set();
  for(const c of v.cells){
   exKeys(c,'cell_type id metadata source');exKeys(c.metadata,'');
   exCheck(c.cell_type==='markdown'&&typeof c.id==='string'&&/^[\w-]{1,64}$/.test(c.id)&&!ids.has(c.id)&&
    (typeof c.source==='string'||Array.isArray(c.source)&&c.source.every(s=>typeof s==='string')));
   ids.add(c.id);
  }
 }
 return v;
}
// Strict KLayout GDSII library, TOP, 1 nm database unit, BOUNDARY layer 1/0.
function exGds(b,boxes){
 const ref=exSample(0),start=98,step=64;
 if(boxes){
  const out=new Uint8Array(start+step*boxes.length+8),dv=new DataView(out.buffer);
  out.set(ref.slice(0,start));out.set(ref.slice(-8),out.length-8);
  boxes.forEach(([x,y,w,h],j)=>{
   const p=start+step*j;
   out.set(ref.slice(start,start+step),p);
   [x,y,x,y+h,x+w,y+h,x+w,y,x,y].forEach((z,k)=>dv.setInt32(p+20+4*k,z));
  });
  return out;
 }
 const n=(b.length-start-8)/step;
 exCheck(Number.isInteger(n)&&n>=1&&n<=1024);
 const dv=new DataView(b.buffer,b.byteOffset,b.byteLength);
 const result=exSeq(n,j=>{
  const xy=exSeq(10,k=>dv.getInt32(start+j*step+20+4*k));
  exCheck(xy[0]===xy[8]&&xy[1]===xy[9]);
  return exBox(exSeq(4,k=>xy.slice(2*k,2*k+2)));
 });
 const expected=exGds(null,result);
 exCheck(b.every((v,k)=>(k>=10&&k<34)||(k>=66&&k<90)||v===expected[k]));
 return result;
}
function exOas(b,boxes){
 const ref=exSample(1);
 if(boxes){
  const out=Array.from(ref.slice(0,55));
  function put(v){while(v>=128){out.push(128+(v%128));v=Math.floor(v/128)}out.push(v)}
  const signed=x=>put(2*Math.abs(x)+(x<0?1:0));
  for(const [x,y,w,h] of boxes){
   out.push(20,0x7b,1,0);put(w);put(h);signed(x);signed(y);
  }
  const pos=out.length;
  out.push(3,3,84,79,80);
  const end=out.length+256;
  out.push(2,1);put(pos);out.push(1,0,1,22,1,0,1,0,1,0);
  while(out.length<end-2)out.push(128);
  out.push(0,0);return Uint8Array.from(out);
 }
 exCheck(b.length>=320&&exEqual(b.slice(0,55),ref.slice(0,55)));
 let p=55;
 function get(){
  let result=0;
  for(let k=0;k<5;k++){
   exCheck(p<b.length);
   const v=b[p++];result+=(v&127)*128**k;if(v<128)return result;
  }
  throw RangeError();
 }
 function signed(){const v=get();return v%2?-(v-1)/2:v/2}
 const out=[];let x=0,y=0,w,h,layer,type;
 while(b[p]===20){
  exCheck(out.length<1024);p++;
  const flags=b[p++];exCheck(!(flags&4));
  if(flags&1)layer=get();if(flags&2)type=get();
  exCheck(layer===1&&type===0);
  if(flags&64)w=get();
  if(flags&128){exCheck(!(flags&32));h=w}else if(flags&32)h=get();
  if(flags&16)x=signed();if(flags&8)y=signed();
  out.push([x,y,w,h]);
 }
 const pos=p;
 exCheck(b.length===p+261&&exEqual(b.slice(p,p+7),[3,3,84,79,80,2,1]));p+=7;
 exCheck(get()===pos&&exEqual(b.slice(p,p+10),[1,0,1,22,1,0,1,0,1,0]));p+=10;
 exCheck(b.slice(p,-2).every(v=>v===128)&&!b.at(-1)&&!b.at(-2));
 return out;
}
function exLayout(i,text,boxes){
 if(i===2){
  if(boxes)return ['DS 1 1 10;','9 TOP;','L L1D0;',...boxes.map(([x,y,w,h])=>'B '+w+' '+h+' '+(x+w/2)+','+(y+h/2)+';'),'DF;','E'].join('\n')+'\n';
  const lines=text.trim().replace(/^\(CIF file written [^()]*\);\s*/,'').split(/\s*;\s*/);
  exCheck(lines.splice(0,3).join('|')==='DS 1 1 10|9 TOP|L L1D0'&&lines.splice(-2).join('|')==='DF|E');
  return lines.map(line=>{
   const m=line.match(/^B (\d+) (\d+) (-?\d+),(-?\d+)$/);exCheck(m);
   return [+m[3]-m[1]/2,+m[4]-m[2]/2,+m[1],+m[2]];
  });
 }
 if(i===3){
  const prefix=exDecode(exSample(3)).split('0\nPOLYLINE\n')[0],end='0\nENDSEC\n0\nEOF\n';
  const header='0\nPOLYLINE\n8\nL1D0\n70\n1\n40\n0\n41\n0\n66\n1\n';
  if(boxes)return prefix+boxes.map(([x,y,w,h])=>header+[[x,y],[x,y+h],[x+w,y+h],[x+w,y]].map(([u,v])=>
   '0\nVERTEX\n8\nL1D0\n10\n'+u/1000+'\n20\n'+v/1000+'\n').join('')+'0\nSEQEND\n').join('')+end;
  exCheck(text.startsWith(prefix)&&text.endsWith(end));
  const body=text.slice(prefix.length,-end.length).split('0\nSEQEND\n');exCheck(body.pop()==='');
  return body.map(block=>{
   exCheck(block.startsWith(header));
   const parts=block.slice(header.length).split('0\nVERTEX\n8\nL1D0\n10\n');exCheck(parts.shift()==='');
   return exBox(parts.map(v=>{const a=v.trim().split('\n20\n');exCheck(a.length===2);return a.map(exNm)}));
  });
 }
 const start='<svg xmlns="http://www.w3.org/2000/svg" width="0.01mm" height="0.006mm" viewBox="0 0 10 6">';
 if(boxes)return start+boxes.map(([x,y,w,h])=>'<rect x="'+x/1000+'" y="'+(6000-y-h)/1000+'" width="'+w/1000+'" height="'+h/1000+'" />').join('')+'</svg>';
 exCheck(text.startsWith(start)&&text.endsWith('</svg>'));
 const parts=text.slice(start.length,-6).trim().split('/>');exCheck(parts.pop()==='');
 return parts.map(part=>{
  const m=part.trim().match(/^<rect x="([^"]+)" y="([^"]+)" width="([^"]+)" height="([^"]+)"$/);exCheck(m);
  const [x,y,w,h]=m.slice(1).map(exNm);return [x,6000-y-h,w,h];
 });
}
function exNm(s){
 const x=exNum(s)*1000;exCheck(Math.abs(Math.round(x)-x)<1e-6);return Math.round(x);
}

function exNormal(a,b,c){
 const [x,y,z]=b.map((v,i)=>v-a[i]),[u,v,w]=c.map((s,i)=>s-a[i]);
 const normal=[y*w-z*v,z*u-x*w,x*v-y*u],length=Math.hypot(...normal);
 exCheck(length>0&&Number.isFinite(length));return normal.map(n=>n/length);
}
function exMesh(i,text,mesh){
 const points=mesh?.points||[],faces=mesh?.faces||[];
 const nums=s=>s.trim().split(/\s+/).map(exNum);
 const list=a=>a.map(v=>v.join(' ')).join('\n');
 const indexed=(a,kind)=>a.map((v,j)=>[j+1,...(kind?[2,2,0,0]:[]),...v.map(x=>kind?x+1:x)]);
 if(i===5){
  if(mesh)return 'solid\n'+faces.map(f=>{
   const tri=f.map(j=>points[j]);
   return 'facet normal '+exNormal(...tri).join(' ')+'\n outer loop\n'+tri.map(v=>'  vertex '+v.join(' ')).join('\n')+'\n endloop\nendfacet\n';
  }).join('')+'endsolid\n';
  const lines=text.trim().split('\n').map(l=>l.trim());
  exCheck(lines.shift()==='solid'&&lines.pop()==='endsolid'&&lines.length%7===0&&lines.length<=8192*7);
  for(let j=0;j<lines.length;j+=7){
   exCheck(lines[j].startsWith('facet normal ')&&lines[j+1]==='outer loop'&&lines[j+5]==='endloop'&&lines[j+6]==='endfacet');
   const normal=nums(lines[j].slice(13)),tri=lines.slice(j+2,j+5).map(l=>{
    exCheck(l.startsWith('vertex '));const v=nums(l.slice(7));exCheck(v.length===3);return v;
   });
   const expected=exNormal(...tri);
   exCheck(normal.length===3&&normal.every((x,k)=>Math.abs(x-expected[k])<1e-6));
   faces.push([points.length,points.length+1,points.length+2]);points.push(...tri);
  }
 }else if(i===6){
  if(mesh)return points.map(p=>'v '+p.join(' ')).concat(faces.map(f=>'f '+f.map(j=>j+1).join(' '))).join('\n')+'\n';
  for(const l of text.split('\n')){
   if(!l.trim()||l.startsWith('#'))continue;
   exCheck(l.startsWith('v ')||l.startsWith('f '));
   const a=nums(l.slice(2));if(l[0]==='v')points.push(a);else faces.push(a.map(j=>j-1));
  }
 }else if(i===9){
  const prefix='$MeshFormat\n2.2 0 8\n$EndMeshFormat\n$Nodes\n';
  if(mesh)return prefix+points.length+'\n'+list(indexed(points,false))+'\n$EndNodes\n$Elements\n'+faces.length+'\n'+list(indexed(faces,true))+'\n$EndElements\n';
  exCheck(text.startsWith(prefix));
  const lines=text.slice(prefix.length).trim().split('\n');let pos=0;
  for(const block of [points,faces]){
   const n=exNum(lines[pos++]);exCheck(Number.isInteger(n)&&n>=1&&n<=8192);
   for(let j=0;j<n;j++){
    const [id,...v]=nums(lines[pos++]);exCheck(id===j+1);
    if(block===points)points.push(v);
    else{exCheck(exEqual(v.slice(0,4),[2,2,0,0]));faces.push(v.slice(4).map(q=>q-1))}
   }
   exCheck(lines[pos++]===(block===points?'$EndNodes':'$EndElements'));
   if(block===points)exCheck(lines[pos++]==='$Elements');
  }
  exCheck(pos===lines.length);
 }else{
  // Closed ASCII schema. Regenerate tags and verify every attribute,
  // count, connectivity offset and VTK type before accepting a file.
  const xml=(p,f)=>{
   if(i===8)return '<Xdmf Version="3.0"><Domain><Grid Name="Grid"><Geometry GeometryType="XYZ"><DataItem DataType="Float" Dimensions="'+p.length+' 3" Format="XML" Precision="8">\n'+list(p)+'\n</DataItem></Geometry><Topology TopologyType="Triangle" NumberOfElements="'+f.length+'" NodesPerElement="3"><DataItem DataType="Int" Dimensions="'+f.length+' 3" Format="XML" Precision="4">\n'+list(f)+'\n</DataItem></Topology></Grid></Domain></Xdmf>';
   const array=(name,data)=>'<DataArray type="Int32" Name="'+name+'" format="ascii">\n'+data.join(' ')+'\n</DataArray>';
   return '<?xml version="1.0"?>\n<VTKFile type="UnstructuredGrid" version="0.1" byte_order="LittleEndian"><UnstructuredGrid><Piece NumberOfPoints="'+p.length+'" NumberOfCells="'+f.length+'"><Points><DataArray type="Float64" Name="Points" NumberOfComponents="3" format="ascii">\n'+list(p)+'\n</DataArray></Points><Cells>'+
    array('connectivity',f.flat())+array('offsets',f.map((_,j)=>3*(j+1)))+array('types',f.map(()=>5))+'</Cells></Piece></UnstructuredGrid></VTKFile>';
  };
  if(mesh)return xml(points,faces);
  const arrays=[],clean=s=>s.replace(/<!--This file was created by meshio v5\.3\.5-->/g,'').trim().replace(/>\s+</g,'><');
  const skeleton=(s,collect)=>clean(s).replace(/(<Data(?:Item|Array) [^<>]*>)([^<>]+)</g,(_,tag,data)=>{
   if(collect){exCheck(arrays.length<4);arrays.push(nums(data))}
   return tag+'@<';
  });
  const input=skeleton(text,true);
  exCheck(arrays.length===(i===7?4:2));
  for(const [j,out] of [points,faces].entries()){
   const a=arrays[j];exCheck(a.length%3===0&&a.length<=3*8192);
   for(let k=0;k<a.length;k+=3)out.push(a.slice(k,k+3));
  }
  exCheck(input===skeleton(xml(points,faces),false));
  if(i===7)exCheck(exEqual(arrays[2],faces.map((_,k)=>3*(k+1)))&&exEqual(arrays[3],faces.map(()=>5)));
 }
 return {points,faces};
}
function exBinary(i,b,rows){
 const le=i!==11;
 if(rows){
  let header=exSample(i).slice(0,-256);
  if(i===12){
   const desc="{'descr': '<f8', 'fortran_order': False, 'shape': ("+rows.length+", 2), }";
   header.set(exEncode(desc.padEnd(117,' ')+'\n'),10);
  }
  const bytes=new Uint8Array(header.length+rows.length*16),dv=new DataView(bytes.buffer);
  bytes.set(header);
  rows.forEach((v,j)=>v.forEach((x,k)=>dv.setFloat64(header.length+16*j+8*k,x,le)));
  return bytes;
 }
 const dv=new DataView(b.buffer,b.byteOffset,b.byteLength);
 let offset=0,n=16;
 if(i===12){
  exCheck(b.length>=10&&exEqual(b.slice(0,8),[147,78,85,77,80,89,1,0]));
  offset=10+dv.getUint16(8,true);exCheck(offset<=4096&&offset%16===0&&offset<=b.length);
  const match=exDecode(b.slice(10,offset)).trim().match(/^\{'descr': '<f8', 'fortran_order': False, 'shape': \((\d+), 2\), \}$/);
  exCheck(match);n=+match[1];
 }else{
  const header=exSample(i).slice(0,-256);offset=header.length;
  exCheck(exEqual(header,b.slice(0,offset)));
 }
 exCheck(n>0&&n<=8192&&offset+16*n===b.length);
 return exSeq(n,j=>[dv.getFloat64(offset+16*j,le),dv.getFloat64(offset+16*j+8,le)]);
}
function exSeries(i,text,rows){
 if(i===15||i===19)return rows?JSON.stringify(rows,null,2):JSON.parse(text);
 if(i===16){
  if(rows)return '.title VLSI\n'+rows.map(v=>v.join(' ')).join('\n')+'\n.end\n';
  const lines=text.trim().split('\n');exCheck(lines.shift()==='.title VLSI'&&lines.pop()==='.end');
  return lines.map(l=>{const [key,...v]=l.trim().split(/\s+/);return [key,...v.map(exNum)]});
 }
 const sep=i===13?',':i===14?'\t':i===18?';':' ';
 const header=i===17?'# GHz S RI R 50.0':i===18?'frequency_Hz;S21_power':'x_um'+sep+'T_K';
 if(rows)return header+'\n'+rows.map(v=>v.join(sep)).join('\n')+'\n';
 const lines=text.trim().split('\n').filter(l=>i!==17||!l.startsWith('!'));
 const first=lines.shift().trim();
 exCheck(first===header||i===17&&first==='# GHz S RI R 50');
 return lines.map(l=>l.trim().split(i===17?/\s+/:sep).map(exNum));
}
function exRead(i,b){
 exCheck(b.length>0&&b.length<=exMax);
 const s=i>1&&(i<10||i>12)?exDecode(b):'';
 return exValidate(i,i===0?exGds(b):i===1?exOas(b):i<=4?exLayout(i,s):i<=9?exMesh(i,s):i<=12?exBinary(i,b):exSeries(i,s));
}
function exWrite(i,v){
 exValidate(i,v);
 const b=i===0?exGds(null,v):i===1?exOas(null,v):i<=4?exEncode(exLayout(i,null,v)):i<=9?exEncode(exMesh(i,null,v)):i<=12?exBinary(i,null,v):exEncode(exSeries(i,null,v));
 // STL stores coordinates per facet and has no shared vertex IDs.
 const content=m=>JSON.stringify(i===5?m.faces.map(f=>f.map(k=>m.points[k])):m);
 exCheck(b.length<=exMax&&content(exRead(i,b))===content(v));
 return b;
}

// The preview is read-only. Only explicit acceptance populates the converter.
const exLabels=['GDSII','OASIS','CIF','DXF','SVG','STL','OBJ','VTK XML','XDMF','Gmsh MSH','HDF5','NetCDF','NumPy NPY','CSV','TSV','VLSI JSON','SPICE','Touchstone','RFEStudio','Jupyter'];
const exRules=[
 'GDSII 600 · LIB/TOP · 1/0 · BOUNDARY · 1 nm',
 'OASIS 1.0 · TOP · 1/0 · RECTANGLE · 1 nm · KLayout, no CBLOCK',
 'CIF · DS 1 1 10 · TOP · L1D0 · B · 1 nm',
 'DXF AC1006 · L1D0 · POLYLINE · µm',
 'SVG · rect · 10 × 6 µm · viewBox 0 0 10 6',
 'ASCII STL · solid · µm',
 'OBJ · v, f · µm',
 'VTU 0.1 · UnstructuredGrid · Float64 / Int32 · ASCII · µm',
 'XDMF 3.0 · Grid · XYZ / Triangle · XML · µm',
 'Gmsh 2.2 · ASCII · type 2 · tags 0 0 · µm',
 'HDF5 · /x_um_T_K · 16 × 2 Float64 LE · offset 2048',
 'NetCDF CDF-1 · x_um_T_K · 16 × 2 Float64 BE',
 'NPY 1.0 · <f8 · N × 2 · C · µm, K',
 'CSV · x_um,T_K','TSV · x_um / T_K',
 'VLSI-Studio v1 · 1 route · files {}',
 '.title VLSI · R, C, L · Ω, F, H · .end',
 'S1P · GHz S RI R 50 · GHz, Re S11, Im S11',
 'CSV · frequency_Hz;S21_power · Hz, 1',
 'nbformat 4.5 · Markdown · metadata {}'
];
function exGroup(i){return i<5?0:i<10?5:i<15?10:i}
function exPreview(i,v){
 const t=labText;
 const limits=i<=4?t('До 1024 прямоугольников, без иерархии. В редакторе x, y, ширина и высота в нм.|Up to 1024 flat rectangles. Editor uses x, y, width and height in nm.|最多 1024 个矩形，无层次。编辑器使用纳米为单位的坐标、宽度和高度。'):
 i<10?t('До 8192 вершин и 8192 треугольников без атрибутов. Индексы в редакторе с нуля.|Up to 8192 vertices and 8192 triangles without attributes. Zero-based editor indices.|最多 8192 顶点和 8192 三角形，无属性。索引从零开始。'):
 i<12?t('Только двоичная структура образца. Изменять можно значения таблицы.|Exact sample binary layout. Only table values may change.|仅支持示例的二进制布局，可更改表值。'):
 i<=14||i===17||i===18?t('До 8192 строк в единицах образца.|Up to 8192 rows in sample units.|最多 8192 行，单位同示例。'):
 t('Только структура образца. Содержимое не исполняется.|Sample structure only. Content is never executed.|仅示例结构。不执行内容。');
 let chart='';
 if(i<=4){
  const paths=v.map(([x,y,w,h])=>maskBox(x/1000,y/1000,(x+w)/1000,(y+h)/1000));
  chart=maskDrawing([[paths,'#42b9a2']],maskBounds(paths),null);
 }else if(i<=9){
  const rows=v.points.map(([x,y,z],id)=>({id,x,y,z}));
  chart=labMetrics({XYZ:rows.length,'△':v.faces.length})+rsTable(rows,8);
 }else if(i===15||i===19){
  chart='<pre style="max-height:220px;overflow:auto;white-space:pre-wrap">'+esc((i===15?v.routes[0].source:JSON.stringify(v.cells,null,2)).slice(0,2000))+'</pre>';
 }else{
  const keys=i===16?['ID','+','−','SI']:i===17?['GHz','Re','Im']:i===18?['Hz','S21²']:['µm','K'];
  const rows=v.map(row=>Object.fromEntries(keys.map((k,j)=>[k,row[j]])));
  chart=labMetrics({N:v.length})+rsTable(rows,8);
 }
 return '<h4>'+esc(exRules[i])+'</h4><small>'+esc(limits)+'</small>'+chart;
}
function exSave(name,bytes){
 const a=document.createElement('a');a.download=name;
 a.href=URL.createObjectURL(new Blob([bytes],{type:'application/octet-stream'}));
 a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000);
}
function exMount(r){
 const i=+r.input.mode,t=labText,root=$('sheetResult');
 const targets=exLabels.map((s,j)=>exGroup(i)===exGroup(j)?opt(String(j),s):'').join('');
 root.innerHTML='<div class="measureTools"><input id="exFile" type="file"><button id="exSample">'+t('Пример ↓|Example ↓|示例 ↓')+'</button><button id="exAccept" disabled>'+t('Импортировать в редактор|Import into editor|导入编辑器')+'</button></div>'+
 '<div id="exPreview"></div><div id="exEditor" hidden><textarea id="exData" aria-label="JSON" rows="8" style="width:100%;font-family:monospace" maxlength="1600000"></textarea>'+
 '<div class="measureTools"><select id="exTarget" aria-label="Format">'+targets+'</select><button id="exSave">'+t('Проверить и выгрузить|Verify and export|校验并导出')+'</button><span id="exState" role="status"></span></div></div>';
 const preview=$('exPreview'),accept=$('exAccept'),editor=$('exEditor'),input=$('exData'),file=$('exFile'),state=$('exState');
 const error=t('Файл не соответствует подмножеству. Проверьте структуру и размер по примеру.|Unsupported structure or size. Compare with the example.|不支持的结构或大小，请对照示例。');
 let pending;
 function show(bytes){
  editor.hidden=true;state.textContent='';
  try{
   pending=exRead(i,bytes);preview.innerHTML=exPreview(i,pending);accept.disabled=false;
  }catch{
   pending=null;accept.disabled=true;preview.textContent=error+' '+exRules[i];
  }
 }
 file.onchange=async()=>{
  const f=file.files[0];if(!f)return;
  accept.disabled=true;
  if(f.size>exMax)return show(new Uint8Array());
  try{const b=new Uint8Array(await f.arrayBuffer());if(file.isConnected&&file.files[0]===f)show(b)}
  catch{show(new Uint8Array())}
 };
 $('exSample').onclick=()=>exSave(exNames[i],exSample(i));
 $('exTarget').value=String(i);
 accept.onclick=()=>{
  if(!pending)return;
  input.value=JSON.stringify(pending);editor.hidden=false;state.textContent='';
 };
 $('exSave').onclick=()=>{
  try{
   const target=+$('exTarget').value;
   exCheck(exGroup(target)===exGroup(i));
   const bytes=exWrite(target,JSON.parse(input.value));
   exSave(exNames[target],bytes);
   state.textContent=t('Повторное чтение совпало|Round trip verified|往返校验通过');
  }catch{state.textContent=error}
 };
 root.oninput=e=>{e.stopPropagation();state.textContent=''};
 show(exSample(i));
}
researchLab({
 name:'exchange',title:'Обмен файлами|File exchange|文件交换',
 hint:'До 512 КиБ. Выберите формат для просмотра примера или загрузите свой файл. После импорта проверьте JSON и выберите формат экспорта. Смена формата входа сбрасывает редактор.|Up to 512 KiB. Choose an example or load a file. After import review the JSON and select output format. Changing input format resets the editor.|上限 512 KiB。选择格式查看示例或加载文件，导入后检查 JSON 并选择输出格式。切换输入格式将重置编辑器。',
 fields:[['mode','Формат|Format|格式',exLabels.map((s,i)=>[String(i),s])]],
 run:()=>({}),view:()=>'',mount:exMount,
 setup({id,calculate}){
  for(const key of ['sheetRun','sheetJSON','sheetCSV'])$(key).hidden=true;
  $(id('mode')).onchange=calculate;
 }
});
