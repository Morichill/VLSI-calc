'use strict';
Object.assign(strings,{
 mesh3:'Сетка 2D/3D|2D/3D mesh|二维/三维网格',wallPrism:'Призмы у поверхности|Surface prisms|表面棱柱',
 curveMesh:'Сгущать по кривизне|Refine by curvature|曲率加密',
 amplitude:'Амплитуда границы, нм|Boundary amplitude, nm|界面振幅，nm',
 minMeshAngle:'Мин. угол грани|Min. face angle|最小面角',badCells:'Вырожденные или инвертированные|Degenerate or inverted|退化或反转',
 topContact:'Верхний контакт|Top contact|顶部接触',
 gridHelp:'Два блока с общей границей SiO₂/Si. Для проверки сгущения задайте синусоидальное отклонение границы. Поперечник проходит при Y = 0. Файл MSH 2.2 использует мкм. Метки 101 и 102 задают верхний и нижний контакты, 103 — интерфейс.|Two blocks share a SiO₂/Si boundary. A sinusoidal deviation tests refinement. The section is at Y = 0. MSH 2.2 coordinates are in μm. Tags 101 and 102 are contacts, 103 is the interface.|两个分块共享 SiO₂/Si 界面。可设置正弦起伏测试加密。截面取 Y = 0。MSH 2.2 单位为 μm。标记 101、102 为接触，103 为界面。'
});
function structuredMesh({width,length,oxide,depth,nx,ny,nz,amplitude,prisms,refine}){
  if(![width,length,oxide,depth,amplitude].every(Number.isFinite)||Math.min(width,length,oxide,depth)<1e-7||
     Math.max(width,length,oxide,depth)>1e5||Math.abs(amplitude)>=Math.min(oxide,depth)||
     ![nx,ny,nz].every(n=>Number.isInteger(n)&&n>=1&&n<=80)||nx*ny*(nz+1)>8000)throw Error('contourInvalid');
  const xs=[0],nodes=[],elements=[],section=[];
  const wave=x=>Math.sin(Math.PI*2*x/width);
  for(let i=0;i<nx;i++){
    const x=(i+.5)*width/nx, slope=2*Math.PI*amplitude/width*Math.cos(2*Math.PI*x/width);
    // Curvature |z″|/(1+z′²)^1.5 scaled by (width/2π)^2.
    const bend=Math.abs(wave(x)*amplitude)/(1+slope*slope)**1.5;
    const parts=refine&&bend>0?1+Math.floor(3*bend/Math.min(oxide,depth)):1;
    for(let u=1;u<=parts;u++)xs.push(width*(i+u/parts)/nx);
  }
  const row=xs.length,plane=row*(ny+1),index=(i,j,k)=>1+i+row*j+plane*k;
  for(let k=0;k<=nz+1;k++)for(let j=0;j<=ny;j++)for(const x of xs){
    const surface=oxide+amplitude*wave(x);
    nodes.push([x,length*j/ny,k?surface+(depth+oxide-surface)*(k-1)/nz:0]);
  }
  let invalid=0,minAngle=180;
  const delta=(a,b)=>nodes[b-1].map((v,j)=>v-nodes[a-1][j]);
  const cross=(a,b)=>a.map((_,i)=>a[(i+1)%3]*b[(i+2)%3]-a[(i+2)%3]*b[(i+1)%3]);
  const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  function face(a,b,c){
    const u=delta(a,b),v=delta(a,c),w=delta(b,c);
    const shortest=Math.min(dot(u,u),dot(v,v),dot(w,w));
    const cosine=shortest===dot(u,u)?dot(v,w):shortest===dot(v,v)?-dot(u,w):dot(u,v);
    minAngle=Math.min(minAngle,Math.atan2(Math.hypot(...cross(u,v)),cosine)*180/Math.PI);
  }
  function tet(id,tag){
    const [a,b,c,d]=id,det=dot(cross(delta(a,b),delta(a,c)),delta(a,d));
    if(det<=0)invalid++;
    face(a,b,c);face(a,b,d);face(b,c,d);face(a,c,d);
    elements.push({type:4,tag,id});
  }
  // Allocate the eight offsets once, without building a corner array for every cell.
  const offsets=[0,1,row,row+1,plane,plane+1,plane+row,plane+row+1];
  const diagonal=[[0,1,3,7],[0,3,2,7],[0,2,6,7],[0,6,4,7],[0,4,5,7],[0,5,1,7]];
  for(let k=0;k<=nz;k++)for(let j=0;j<ny;j++)for(let i=0;i<row-1;i++){
    const a=index(i,j,k);
    const at=idx=>idx.map(t=>a+offsets[t]);
    if(!j){
      const triangles=k===0&&prisms?[[0,1,5,4]]:[[0,1,5],[0,5,4]];
      for(const part of triangles)section.push({id:at(part),tag:k===0?1:2});
    }
    if(k===0&&prisms){
      for(const p of [[0,1,3,4,5,7],[0,3,2,4,7,6]]){
        const id=at(p),[a,b,c,d,e,f]=id;
        face(a,b,c);face(d,e,f);
        for(const [u,v,l] of [[a,b,d],[b,c,e],[c,a,f],[d,e,a],[e,f,b],[f,d,c]]){
          const edge=delta(u,v),height=delta(u,l);
          const angle=Math.atan2(Math.hypot(...cross(edge,height)),Math.abs(dot(edge,height)))*180/Math.PI;
          minAngle=Math.min(minAngle,angle);
        }
        if([[a,d],[b,e],[c,f]].some(([l,r])=>nodes[r-1][2]<=nodes[l-1][2]))invalid++;
        elements.push({type:6,tag:1,id});
      }
    }else for(const t of diagonal)tet(at(t),k?2:1);
    if(k===0)for(const t of [[0,3,1],[0,2,3]])elements.push({type:2,tag:101,id:at(t)});
    if(k===0||k===nz)for(const t of [[4,5,7],[4,7,6]])elements.push({type:2,tag:k?102:103,id:at(t)});
  }
  return {nodes,elements,section,invalid,minAngle,xs};
}
function gmshText(g){
  const rows=['$MeshFormat','2.2 0 8','$EndMeshFormat','$PhysicalNames','5','3 1 "SiO2"','3 2 "Si"','2 101 "Top"','2 102 "Back"','2 103 "SiO2-Si"','$EndPhysicalNames','$Nodes',g.nodes.length];
  g.nodes.forEach((p,i)=>rows.push([i+1,...p].join(' ')));
  rows.push('$EndNodes','$Elements',g.elements.length);
  // Stable Gmsh ordering for the six element groups produced above.
  let n=0;
  for(const [type,tag] of [[2,101],[2,102],[2,103],[4,1],[4,2],[6,1]]){
    for(const e of g.elements)if(e.type===type&&e.tag===tag)rows.push([++n,type,2,tag,tag,...e.id].join(' '));
  }
  if(n!==g.elements.length)throw Error('contourInvalid');
  rows.push('$EndElements','');
  return rows.join('\n');
}
$('mesh3').onclick=()=>{
  const settings={width:3,length:1,oxide:current?.ox>0?fmt(current.ox*1000,6):100,depth:3,nx:12,ny:4,nz:8,amplitude:0};
  const labels={width:'X µm',length:'Y µm',oxide:'SiO₂ nm',depth:'Si µm',amplitude:tr('amplitude')};
  dialog(tr('mesh3'),'<div id="meshBlocks" class="scienceLab"><small>'+tr('gridHelp')+'</small><div class="measureTools">'+
    Object.entries(settings).map(([k,v])=>'<label>'+esc(labels[k]||k)+'<input type="number" step="any" value="'+v+'" id="block_'+k+'"></label>').join('')+
    checkBox('wallPrism',tr('wallPrism'),true)+checkBox('curveMesh',tr('curveMesh'),true)+'</div><div id="blockView"></div><div id="blockInfo"></div><button id="writeMSH">Gmsh ↓</button></div>');
  let mesh;
  function drawMesh(){
    try{
      const opt=Object.fromEntries(Object.keys(settings).map(k=>[k,$('block_'+k).valueAsNumber]));
      opt.oxide/=1000;opt.amplitude/=1000;
      mesh=null;
      mesh=structuredMesh({...opt,prisms:$('wallPrism').checked,refine:$('curveMesh').checked});
      const point=i=>{const [x,,z]=mesh.nodes[i-1];return (18+715*x/opt.width)+','+(15+280*z/(opt.depth+opt.oxide))};
      $('blockView').innerHTML='<svg viewBox="0 0 755 315" width="100%">'+mesh.section.map(s=>'<polygon points="'+s.id.map(point).join(' ')+'" fill="'+(s.tag===1?'#89ded7':'#b8dafa')+'" stroke="#345a86" stroke-width=".7"/>').join('')+'<path d="M18 15H733 M18 295H733" stroke="#de6b20" stroke-width="3"/></svg>';
      $('blockInfo').textContent='N = '+mesh.nodes.length+' · '+tr('minMeshAngle')+' '+fmt(mesh.minAngle,5)+'° · '+tr('badCells')+' '+mesh.invalid;
      $('writeMSH').disabled=!!mesh.invalid;
    }catch{$('blockView').textContent=tr('contourInvalid');$('blockInfo').textContent='';$('writeMSH').disabled=true}
  }
  $('meshBlocks').onchange=drawMesh;
  $('writeMSH').onclick=()=>download('mesh.msh',gmshText(mesh));drawMesh();
};
