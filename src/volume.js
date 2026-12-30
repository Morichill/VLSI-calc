'use strict';
Object.assign(strings,{
  volumeView:'Объём 3D|3D volume|三维视图',cameraSave:'Сохранить ракурс|Save view|保存视角',cameraRestore:'Вернуть ракурс|Recall view|恢复视角',
  volumeModel:'Учебный контакт, аналитический профиль|Illustrative contact, analytic profile|教学接触，解析分布',
  uniform3:'Профиль Si из расчёта без боковой вариации|Computed Si profile without lateral variation|硅计算结果，无横向变化',
  azimuth:'Азимут|Azimuth|方位角',elevation:'Наклон|Elevation|仰角',explode:'Раздвинуть|Explode|分层距离',
  edgeLines:'Скрытые рёбра|Hidden edges|隐藏边线',isoSurface:'Изоповерхность|Isosurface|等值面',opacity3:'Прозрачность|Transparency|透明度',
  normalTrace:'Профиль по нормали|Normal profile|法向剖面',faceDistance:'Расстояние между плоскостями граней|Distance between face planes|面间距',
  clip3:'Сечение|Clip|剖切',volumeNote:'Координаты в мкм. Сечения оставляют часть ниже заданной координаты. Профиль и расстояние считаются до визуального раздвижения. В учебной модели оси X, Y, Z соответствуют [100], [010], [001].|Coordinates in μm. Slices retain smaller coordinates. Distances and profiles ignore visual layer offsets. X, Y, Z correspond to [100], [010], [001] in the example.|坐标单位 μm。保留小于切面坐标的部分。测距和剖面忽略显示偏移。示例 X、Y、Z 对应 [100]、[010]、[001]。',
  volumeNoIso:'Уровень вне сетки|Level outside mesh|等值面超出网格'
});
// Linear isosurfaces in a consistent six-tetrahedra subdivision of each voxel.
function tetraSurface(axis,value,level){
  const [x,y,z]=axis,n=x.length,m=y.length,plane=n*m,triangles=[];
  const points=z.flatMap(c=>y.flatMap(b=>x.map(a=>[a,b,c])));
  const values=points.map(p=>value(...p));
  const tets=[[0,1,3,7],[0,3,2,7],[0,2,6,7],[0,6,4,7],[0,4,5,7],[0,5,1,7]];
  const cross=(i,j)=>{
    const u=(level-values[i])/(values[j]-values[i]);
    return points[i].map((a,d)=>a+u*(points[j][d]-a));
  };
  for(let k=0;k<z.length-1;k++)for(let j=0;j<m-1;j++)for(let i=0;i<n-1;i++){
    const low=i+n*j+plane*k;
    const box=[0,1,n,n+1,plane,plane+1,plane+n,plane+n+1].map(a=>a+low);
    if(box.every(v=>values[v]<level)||box.every(v=>values[v]>=level))continue;
    for(const tet of tets){
      const ids=tet.map(q=>box[q]),a=ids.filter(q=>values[q]<level),b=ids.filter(q=>values[q]>=level);
      if(!a.length||!b.length)continue;
      if(a.length===2){
        const A=cross(a[0],b[0]),B=cross(a[0],b[1]),C=cross(a[1],b[0]),D=cross(a[1],b[1]);
        triangles.push([A,B,C],[C,B,D]);
      }else{
        const [one,other]=a.length===1?[a,b]:[b,a];
        triangles.push(other.map(v=>cross(one[0],v)));
      }
    }
  }
  return triangles;
}
function clipPolygon(poly,dim,limit){
  const out=[];
  for(let i=0;i<poly.length;i++){
    const a=poly[i],b=poly[(i+1)%poly.length],inside=a[dim]<=limit;
    if(inside)out.push(a);
    if(inside!==(b[dim]<=limit)){
      const t=(limit-a[dim])/(b[dim]-a[dim]);
      out.push(a.map((v,j)=>v+t*(b[j]-v)));
    }
  }
  return out;
}
$('volumeView').onclick=()=>{
  const volume=[
    ['Si-01','Si',[0,0,.2],[4,3,2],'#3483bb'],
    ['OX-L','SiO₂',[0,0,.1],[1.5,3,.2],'#39c6bd'],
    ['OX-R','SiO₂',[2.5,0,.1],[4,3,.2],'#39c6bd'],
    ['OX-F','SiO₂',[1.5,0,.1],[2.5,1,.2],'#39c6bd'],
    ['OX-B','SiO₂',[1.5,2,.1],[2.5,3,.2],'#39c6bd'],
    ['Al-01','Al',[1.5,1,0],[2.5,2,.2],'#b59b64']
  ];
  const extent=[4,3,2],names=['X','Y','Z'],axis=(a,b,n)=>Array.from({length:n+1},(_,i)=>a+(b-a)*i/n);
  const demo=(x,y,z)=>1e20*Math.exp(-((x-2)**2+(y-1.5)**2)/.48-((z-.2)/.39)**2)-1e16;
  const net=current?{x:current.x.slice(current.no),y:netDoping(current).slice(current.no)}:null;
  const range=(id,label,min,max,v,step=1)=>'<label>'+label+'<input type="range" id="'+id+'" min="'+min+'" max="'+max+'" step="'+step+'" value="'+v+'"><output></output></label>';
  const select=(id,items)=>'<select id="'+id+'">'+items.map((s,i)=>opt(i,s)).join('')+'</select>';
  const clips=names.map((s,d)=>range('cut'+s,s,0,extent[d],extent[d],.01)).join('');
  dialog(tr('volumeView'),'<div class="scienceLab" id="volumeLab"><select id="volumeData">'+opt('demo',tr('volumeModel'))+(net?opt('ice',tr('uniform3')):'')+'</select><div class="measureTools">'+
    range('az3',tr('azimuth'),-180,180,33)+range('el3',tr('elevation'),-89,89,29)+range('zoom3','×',.4,1.4,1,.05)+
    '<button id="save3">'+tr('cameraSave')+'</button><button id="restore3">'+tr('cameraRestore')+'</button></div>'+
    '<div class="measureTools">'+select('volumeId',volume.map(v=>v[0]))+range('gap3',tr('explode'),0,.45,0,.01)+
    '<label><input id="hidden3" type="checkbox" checked>'+tr('edgeLines')+'</label><label>'+tr('isoSurface')+' cm⁻³ <input id="level3" type="number" step="any" value="1e18"></label></div>'+
    '<div id="box3"></div><div id="caption3"></div><div class="measureTools">'+tr('opacity3')+['Si','SiO₂','Al'].map((s,i)=>range('opacity3'+i,s,0,100,i===0?72:34)).join('')+'</div>'+
    '<div class="measureTools">'+tr('clip3')+clips+'</div><div class="measureTools">'+tr('faceDistance')+select('dim3',names)+select('from3',[])+select('to3',[])+'<b id="distance3"></b></div>'+
    '<div class="measureTools">'+tr('normalTrace')+select('normal3',names)+'<button id="saveTrace3">CSV ↓</button></div><div id="profile3"></div><small>'+tr('volumeNote')+'</small></div>');
  $('normal3').value=$('dim3').value='2';
  const read=id=>Number($(id).value);
  const faces=()=>{
    const d=read('dim3'),options=volume.map(([name,,a,b])=>[a,b].map((p,i)=>opt(p[d],name+' '+names[d]+(i?'+':'−')+' · '+fmt(p[d]))).join('')).join('');
    $('from3').innerHTML=$('to3').innerHTML=options;$('to3').selectedIndex=1;
  };
  faces();$('dim3').onchange=faces;
  let triangles,prior,profile,camera;
  const key='vlsi.camera.1';
  try{camera=JSON.parse(classroomStore.getItem(key))}catch{}
  $('restore3').disabled=!Array.isArray(camera);
  const keys=['az3','el3','zoom3'];
  $('save3').onclick=()=>{camera=keys.map(read);try{classroomStore.setItem(key,JSON.stringify(camera))}catch{}$('restore3').disabled=false};
  $('restore3').onclick=()=>{keys.forEach((k,i)=>$(k).value=camera[i]);render()};
  function render(){
    for(const el of $('volumeLab').querySelectorAll('input[type="range"]'))el.nextElementSibling.value=el.value;
    const az=read('az3')*Math.PI/180,el=read('el3')*Math.PI/180,scale=77*read('zoom3');
    const ca=Math.cos(az),sa=Math.sin(az),ce=Math.cos(el),se=Math.sin(el);
    const project=([x,y,z])=>[x*ca-y*sa,(x*sa+y*ca)*se+z*ce,(x*sa+y*ca)*ce-z*se];
    const position=p=>project(p.map((v,i)=>v-extent[i]/2));
    const xy=p=>[(325+scale*p[0]).toFixed(2),(205+scale*p[1]).toFixed(2)];
    const cuts=names.map(k=>read('cut'+k)),level=read('level3'),gap=read('gap3');
    const uniform=$('volumeData').value==='ice';
    const value=uniform?(x,y,z)=>meterValue(net,Math.min(net.x.at(-1),Math.max(net.x[0],z-.2+current.ox)),false):demo;
    const maxDepth=uniform?Math.min(2,.2+net.x.at(-1)-current.ox):2;
    volume[0][3][2]=maxDepth;
    const surfaces=[],outline=[];
    function poly(vertices,fill,alpha,edge,attr,shift=0){
      const pts=vertices.map(([x,y,z])=>position([x,y,z-shift]));
      const path='<polygon '+attr+' points="'+pts.map(p=>xy(p).join(',')).join(' ')+'" ';
      surfaces.push([pts.reduce((s,v)=>s+v[2],0)/pts.length,path+'fill="'+fill+'" fill-opacity="'+alpha+'" stroke="'+edge+'" stroke-width=".65"/>']);
      if(shift>=0&&edge!=='none')outline.push(path+'stroke="#30486a" stroke-dasharray="4 4" stroke-opacity=".58" fill="none" pointer-events="none"/>');
    }
    for(const [idx,[id,mat,a,b,col]] of volume.entries()){
      const end=b.map((v,k)=>Math.min(v,cuts[k]));
      if(end.some((v,k)=>v<=a[k]))continue;
      const points=Array.from({length:8},(_,i)=>a.map((v,k)=>i&(1<<k)?end[k]:v));
      const group=['Si','SiO₂','Al'].indexOf(mat),opacity=1-read('opacity3'+group)/100;
      for(const ids of [[0,2,3,1],[4,5,7,6],[0,1,5,4],[2,3,7,6],[0,4,6,2],[1,3,7,5]]){
        poly(ids.map(i=>points[i]),col,opacity,idx===read('volumeId')?'#ff7324':'#264c69','data-volume="'+idx+'"',group*gap);
      }
    }
    if(prior!==level+':'+uniform){
      const compact=(navigator.deviceMemory||8)<=2||uniform&&net.x.length>180;
      triangles=tetraSurface([axis(0,4,compact?10:21),axis(0,3,compact?8:17),uniform?[...new Set(net.x.map(x=>Math.min(maxDepth,x-current.ox+.2)))]:axis(.2,2,compact?8:14)],value,level);
      prior=level+':'+uniform;
    }
    let count=0;
    for(const tri of triangles){
      const clipped=cuts.reduce((p,v,k)=>clipPolygon(p,k,v),tri);
      if(clipped.length<3)continue;
      count++;
      const shade=Math.round(55+clipped[0][2]*15);
      poly(clipped,'hsl(18 88% '+shade+'%)',.96,'none','class="iso3"');
    }
    let corner='<g transform="translate(65 66)">';
    names.forEach((s,k)=>{
      const [a,b]=project(names.map((_,j)=>k===j?40:0));
      corner+='<path d="M0 0L'+a+' '+b+'" stroke="'+['#c13d45','#28875b','#235fbd'][k]+'" stroke-width="2"/><text x="'+a*1.25+'" y="'+b*1.25+'" font-size="14">'+s+'</text>';
    });
    $('box3').innerHTML='<svg viewBox="0 0 650 410" width="100%">'+surfaces.sort((a,b)=>a[0]-b[0]).map(a=>a[1]).join('')+($('hidden3').checked?outline.join(''):'')+corner+'</g></svg>';
    const [id,material,a,b]=volume[read('volumeId')];
    $('caption3').textContent=id+' · '+material+' · '+b.map((t,k)=>fmt(t-a[k],4)).join(' × ')+' '+tr('um')+' · '+(count?'△ '+count:tr('volumeNoIso'));
    $('distance3').textContent=fmt(Math.abs(read('from3')-read('to3')),6)+' '+tr('um');
    const dim=read('normal3'),center=cuts.map((v,d)=>Math.min(v,d===2?(.2+maxDepth)/2:extent[d]/2));
    profile=axis(dim===2?.2:0,dim===2?maxDepth:extent[dim],120).map(t=>{
      const p=center.map((v,k)=>dim===k?t:v);
      return [...p,p[2]>=.2&&p[2]<=maxDepth?value(...p):null];
    });
    const ceiling=Math.max(1,...profile.map(p=>Math.abs(p[3])));
    const line=profile.map(([,,,v],i)=>v==null?'':(i?'L':'M')+(40+i*5)+' '+(55-38*v/ceiling)).join('');
    $('profile3').innerHTML='<svg viewBox="0 0 680 123" width="100%"><path stroke="#97acbe" fill="none" d="M40 10V91 M40 55H640"/><path stroke="#cc5820" stroke-width="2" fill="none" d="'+line+'"/><text x="45" y="14">±'+exp(ceiling)+' cm⁻³</text><text x="45" y="113">'+names[dim]+' · '+profile[0][dim]+' … '+profile.at(-1)[dim]+' '+tr('um')+' · '+names.map((s,k)=>k===dim?'':s+'='+fmt(center[k])).join(' ')+'</text></svg>';
  }
  $('saveTrace3').onclick=()=>download('normal.csv','x_um,y_um,z_um,Nnet_cm-3\n'+profile.map(row=>row.join(',')).join('\n'),'text/csv');
  $('volumeData').onchange=()=>{
    const ice=$('volumeData').value==='ice';
    volume[0][3][2]=ice?Math.min(2,.2+net.x.at(-1)-current.ox):2;
    $('level3').value=ice?(Math.max(...net.y)+Math.min(...net.y))/2:1e18;
    faces();
  };
  $('box3').onclick=e=>{if(e.target.dataset.volume){$('volumeId').value=e.target.dataset.volume;render()}};
  $('volumeLab').oninput=e=>{if(e.target.type==='range')render()};
  $('volumeLab').onchange=render;
  render();
};
