'use strict';
Object.assign(strings,{
 extrude:'Выдавить по Z|Extrude in Z|沿 Z 拉伸',revolve:'Вращать вокруг Y при X=0|Revolve about Y at X=0|绕 X=0 的 Y 轴旋转',
 voxels:'Ячеек по оси|Cells per axis|每轴网格数',holeGrid:'Отверстий по X и Y|Holes per X and Y|X、Y 各孔数',
 radiusHole:'Радиус отверстий|Hole radius|孔半径',unionBox:'Присоединить вставку SiO₂|Union with SiO₂ insert|并入 SiO₂ 嵌块',
 pocket:'Вычесть внутреннюю полость|Subtract internal cavity|减去内部空腔',surfaceMark:'Отметить открытые грани|Highlight exposed faces|标记外露表面',
 slicePlane:'Нормаль плоскости|Plane normal|平面法向',sliceOffset:'Смещение от центра|Offset from center|相对中心偏移',
 closedShell:'Замкнутая оболочка|Closed shell|封闭外壳',nonManifold:'Дефекты рёбер|Edge defects|边缺陷',
 enclosedVoids:'Замкнутые пустоты|Enclosed voids|封闭空腔',referencePrism:'Призма по площади сечения|Area × extrusion depth|截面积 × 拉伸深度',
 solidHelp:'Воксельная геометрия в мкм. Вставка заполняет свободное место в верхней половине. Отверстия проходят вдоль Z. Оранжевым отмечены открытые грани, розовым — замкнутые пустоты. Вращение на 360° использует ось Y слева от сечения.|Voxel geometry in μm. Insert fills free space in upper half. Through holes run along Z. Orange marks exposed faces, pink marks enclosed voids. Revolve 360° about the left Y axis.|体素几何单位 μm。嵌块填充上半部空隙。通孔沿 Z 方向。橙色表示外露表面，粉色表示闭合空腔。绕左侧 Y 轴旋转 360°。'
});
function voxelize(model,config){
  const {n,length,revolve,join,holes,radius,cavity}=config;
  if(!Number.isInteger(n)||n<10||n>60||!(length>0&&length<=1e6)||!Number.isInteger(holes)||holes<0||holes>20||!(radius>=0&&radius<=1e6))throw Error('dimensions');
  const {w,h,rings}=model;
  const dims=[revolve?2*w:w,h,revolve?2*w:length],step=dims.map(d=>d/n);
  const stride=n*n,size=n**3,cells=new Uint8Array(size),surface=new Uint8Array(size);
  const idx=(x,y,z)=>x+n*y+stride*z;
  const inside=(x,y)=>rings.reduce((v,p)=>v!==polyIn(p,x,y),false);
  const mask=revolve?null:Array.from({length:n*n},(_,i)=>inside((i%n+.5)*step[0],(Math.floor(i/n)+.5)*step[1]));
  const counts=[0,0,0];
  for(let z=0;z<n;z++)for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const a=(x+.5)/n,b=(y+.5)/n,c=(z+.5)/n;
    const filled=revolve?inside(Math.hypot(a-.5,c-.5)*2*w,b*h):mask[x+y*n];
    let phase=filled?1:join&&b<=.5&&a>.25&&a<.75?2:0;
    if(holes&&Math.hypot(((a*holes)%1-.5)*dims[0]/holes,((b*holes)%1-.5)*dims[1]/holes)<radius)phase=0;
    if(cavity&&Math.hypot(a-.5,b-.75,c-.5)<.105)phase=0;
    cells[idx(x,y,z)]=phase;counts[phase]++;
  }
  const neighbors=(i,visit)=>{
    const x=i%n,y=Math.floor(i/n)%n,z=Math.floor(i/stride);
    visit(x?i-1:-1,0,0);visit(x<n-1?i+1:-1,0,1);
    visit(y?i-n:-1,1,0);visit(y<n-1?i+n:-1,1,1);
    visit(z?i-stride:-1,2,0);visit(z<n-1?i+stride:-1,2,1);
  };
  const voids=new Int32Array(size),queue=new Int32Array(size);
  let sealed=0,regions=0;
  for(let i=0;i<size;i++)if(!cells[i]&&!voids[i]){
    let touches=false,head=0,tail=1;
    queue[0]=i;voids[i]=-1;regions++;
    while(head<tail)neighbors(queue[head++],k=>{
      if(k<0){touches=true;return}
      if(cells[k]||voids[k])return;
      voids[k]=-1;queue[tail++]=k;
    });
    if(!touches){sealed++;for(let t=0;t<tail;t++)voids[queue[t]]=sealed}
  }
  // An edge of a closed two-manifold boundary has exactly two incident faces.
  const edges=new Map(),unit=[1,n+1,(n+1)**2];
  let area=0,faceCount=0;
  const edge=(i,d)=>edges.set(i*3+d,(edges.get(i*3+d)||0)+1);
  for(let i=0;i<size;i++)if(cells[i]){
    const v=i%n+(Math.floor(i/n)%n)*unit[1]+Math.floor(i/stride)*unit[2];
    neighbors(i,(other,d,high)=>{
      if(other>=0&&cells[other])return;
      const u=(d+1)%3,t=(d+2)%3,start=v+high*unit[d];
      edge(start,u);edge(start,t);edge(start+unit[u],t);edge(start+unit[t],u);faceCount++;
      if(other<0||voids[other]<0){area+=step[u]*step[t];surface[i]|=1<<(2*d+high)}
    });
  }
  const defects=[...edges.values()].filter(v=>v!==2).length;
  return {n,dims,step,cells,voids,surface,closed:!!faceCount&&!defects,defects,regions,sealed,area,
    volumes:counts.map(c=>c*step[0]*step[1]*step[2])};
}
function voxelSlice(grid,normal,offset,exposed){
  const {n,dims,step,surface,voids,cells}=grid;
  const normalize=a=>{const l=Math.hypot(...a);if(!Number.isFinite(l)||l<1e-12)throw Error('normal');return a.map(v=>v/l)};
  const cross=(a,b)=>a.map((_,i)=>a[(i+1)%3]*b[(i+2)%3]-a[(i+2)%3]*b[(i+1)%3]);
  if(normal.length!==3||!Number.isFinite(offset))throw Error('plane');
  const z=normalize(normal),u=normalize(cross(Math.abs(z[1])>.9?[0,0,1]:[0,1,0],z)),v=cross(z,u);
  const width=Math.hypot(...dims),res=300,px=new Uint8ClampedArray(4*res*res);
  const colors=[[237,243,250],[53,125,181],[63,193,178],[246,153,65],[213,90,148],[255,255,255]];
  for(let j=0;j<res;j++)for(let i=0;i<res;i++){
    const ijk=dims.map((d,k)=>Math.floor((d/2+offset*z[k]+width*(((i+.5)/res-.5)*u[k]+((j+.5)/res-.5)*v[k]))/step[k]));
    const key=ijk[0]+n*ijk[1]+n*n*ijk[2];
    const color=ijk.some(t=>t<0||t>=n)?5:voids[key]>0?4:exposed&&surface[key]?3:cells[key];
    px.set([...colors[color],255],4*(j*res+i));
  }
  return new ImageData(px,res,res);
}
function solidEditor(model){
  const params={length:4,voxels:30,holeGrid:0,radiusHole:.3,sliceOffset:0};
  dialog(tr('geometry3'),'<div id="solidLab" class="scienceLab"><div class="measureTools"><select id="bodyType">'+opt('prism',tr('extrude'))+opt('rotate',tr('revolve'))+'</select>'+
    Object.keys(params).map(k=>'<label>'+(k==='length'?'Z':tr(k))+'<input type="number" step="any" id="solid_'+k+'" value="'+params[k]+'"></label>').join('')+
    ['unionBox','pocket','surfaceMark'].map(k=>checkBox(k,tr(k),false)).join('')+'<label>'+tr('slicePlane')+'<input id="planeN" value="0 0 1"></label></div>'+
    '<div class="waferGrid"><canvas id="sliceImage" width="300" height="300" style="width:100%"></canvas><div id="solidStats"></div></div><small>'+tr('solidHelp')+'</small><button id="solidJSON">JSON ↓</button></div>');
  const val=k=>$('solid_'+k).valueAsNumber;
  let grid,cache='',config;
  function render(){
    try{
      config={length:val('length'),n:val('voxels'),holes:val('holeGrid'),radius:val('radiusHole'),revolve:$('bodyType').value==='rotate',join:$('unionBox').checked,cavity:$('pocket').checked};
      $('solid_length').disabled=config.revolve;
      const id=JSON.stringify(config);
      if(cache!==id){grid=voxelize(model,config);cache=id}
      const img=voxelSlice(grid,$('planeN').value.trim().split(/[, ]+/).map(Number),val('sliceOffset'),$('surfaceMark').checked);
      $('sliceImage').getContext('2d').putImageData(img,0,0);
      $('solidStats').innerHTML='<b>'+grid.dims.map(v=>fmt(v,5)).join(' × ')+' µm</b>'+
        grid.volumes.map((v,i)=>'<p>'+[tr('voidSpace'),'Si','SiO₂'][i]+' · '+fmt(v,7)+' µm³</p>').join('')+
        (config.revolve?'':'<p>'+tr('referencePrism')+' · '+fmt(model.area*config.length,8)+' µm³</p>')+
        '<p>'+tr('surfaceMark')+' · '+fmt(grid.area,6)+' µm²</p><p>'+tr('enclosedVoids')+' · '+grid.sealed+' / '+grid.regions+'</p>'+
        '<p>'+tr('closedShell')+' '+(grid.closed?'✓':'×')+' · '+tr('nonManifold')+' '+grid.defects+'</p>';
      $('solidJSON').disabled=false;
    }catch{
      $('solidStats').textContent=tr('contourInvalid');$('solidJSON').disabled=true;
      $('sliceImage').getContext('2d').clearRect(0,0,300,300);
    }
  }
  $('solidLab').onchange=render;
  $('solidJSON').onclick=()=>download('volume.json',JSON.stringify({config,model,unit:'um',order:'x+n*y+n*n*z',...grid,cells:[...grid.cells],voids:[...grid.voids],surface:[...grid.surface]}),'application/json');
  render();
}
