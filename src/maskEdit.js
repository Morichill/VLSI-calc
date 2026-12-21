'use strict';
function maskOffset(paths,d){
  if(!d)return paths;
  const c=new ClipperLib.ClipperOffset(2),out=[];
  c.AddPaths(paths,ClipperLib.JoinType.jtMiter,ClipperLib.EndType.etClosedPolygon);
  c.Execute(out,Math.round(d*maskUnit));return out;
}
function maskMove(paths,dx,dy){
  const {X,Y}=maskXY(dx,dy);
  return paths.map(p=>p.map(q=>({X:q.X+X,Y:q.Y+Y})));
}
// Partition rings into non-overlapping trapezoids so a GDS BOUNDARY never fills a hole.
function maskStrips(paths){
  const ys=[...new Set(paths.flat().map(q=>q.Y))].sort((a,b)=>a-b),out=[];
  labCheck(ys.length*paths.reduce((n,p)=>n+p.length,0)<2e7);
  for(let j=1;j<ys.length;j++){
    const y=ys[j-1],t=ys[j],edges=[];
    for(const p of paths)for(let i=0;i<p.length;i++){
      const a=p[i],b=p[(i+1)%p.length];
      if(Math.min(a.Y,b.Y)>y||Math.max(a.Y,b.Y)<t)continue;
      const at=h=>Math.round(a.X+(b.X-a.X)*(h-a.Y)/(b.Y-a.Y));
      edges.push([at(y),at(t)]);
    }
    edges.sort((a,b)=>a[0]+a[1]-b[0]-b[1]);
    for(let i=0;i<edges.length;i+=2){
      const [a,d]=edges[i],[b,c]=edges[i+1],p=[[a,y],[b,y],[c,t],[d,t]];
      if(b!==a||c!==d)out.push(p.filter(([x,y],k)=>!k||x!==p[k-1][0]||y!==p[k-1][1]));
    }
  }
  return out;
}
function maskGds(paths,layer,type){
  const bytes=[];
  const int=n=>[n>>>8&255,n&255],long=n=>[n>>>24,n>>>16&255,...int(n)];
  function real(x){
    let e=64;
    while(x<1/16){x*=16;e--}
    return [e,...trGrid(7,()=>{x*=256;const b=Math.floor(x);x-=b;return b})];
  }
  function rec(id,t,data=[]){bytes.push(...int(data.length+4),id,t,...data)}
  const date=[2026,1,1,0,0,0,2026,1,1,0,0,0].flatMap(int);
  rec(0,2,int(600));rec(1,2,date);rec(2,6,[86,76,83,73]);
  rec(3,5,[...real(1/maskUnit),...real(1e-6/maskUnit)]);
  rec(5,2,date);rec(6,6,[77,65,83,75]);
  for(const p of maskStrips(paths)){
    rec(8,0);rec(13,2,int(layer));rec(14,2,int(type));
    rec(16,3,[...p,p[0]].flatMap(([x,y])=>{
      labCheck(Math.max(Math.abs(x),Math.abs(y))<2147483648);return [...long(x),...long(y)];
    }));rec(17,0);
  }
  rec(7,0);rec(4,0);return new Uint8Array(bytes);
}
function maskEditor(){
  const m=maskState,L=labText;
  maskPanel('maskEdit','<small>'+L('Щёлкайте по рисунку. Для прямоугольника укажите два угла, для полигона завершите ввод кнопкой ✓. Период задаётся по X. u,v — число полей. Все размеры в мкм. Сохранённый слой доступен в топологии и DRC до загрузки нового файла.|Click two corners or click polygon vertices and finish with ✓. Pitch along X. u,v are field counts. All sizes in µm. Saved layers remain in Layout and DRC until a new file is loaded.|点击两角或多边形顶点，按 ✓ 完成。周期沿 X。u,v 为场数。单位 µm。保存后可在版图和规则检查使用，直到加载新文件。')+'</small>'+
   '<div class="measureTools"><select id="editBase"><option>A</option><option>A ∪ B</option><option>A ⊕ B</option><option>∅</option></select>'+
   '<select id="editTool">'+opt('rect',L('Прямоугольник|Rectangle|矩形'))+opt('poly',L('Полигон|Polygon|多边形'))+'</select><button id="editDone">✓</button><button id="editUndo">↶</button>'+
   maskField('editRepeat','N Δx','1 1')+maskField('editShift','ΔBx ΔBy','0 0')+maskField('editBias','± µm','0')+maskField('editArray','u v','1 1')+
   '<label><input id="editInv" type="checkbox">'+L('Инверсия|Invert|反相')+'</label></div>'+
   '<div class="measureTools">'+maskField('editLayer','L / DT','20 0')+'<button id="editKeep">'+L('Добавить слой|Add layer|添加层')+'</button><button id="editGds">GDSII ↓</button></div><div id="maskError" role="alert"></div><div id="editView"></div>');
  let drawn=[],points=[],output=[],field=m.box;
  $('editView').reviewShapes=()=>({drawn,points,output});
  const [x0,y0,x1,y1]=field,w=x1-x0,h=y1-y0;
  function finish(){
    if(points.length<3||!ClipperLib.Clipper.Area(points))return;
    if(!ClipperLib.Clipper.Orientation(points))points.reverse();
    drawn.push(points);points=[];render();
  }
  function render(){
    $('editKeep').disabled=$('editGds').disabled=true;$('maskError').textContent='';
    try{
      const [n,p]=maskNumbers('editRepeat',2),[u,v]=maskNumbers('editArray',2),[dx,dy]=maskNumbers('editShift',2),[d]=maskNumbers('editBias',1);
      labCheck([n,u,v].every(x=>x>=1&&Number.isInteger(x))&&n*u*v<=500&&p>0);
      const a=m.layers.get(m.layer),b=maskMove(m.layers.get(m.second),dx,dy),op=$('editBase').selectedIndex;
      const base=op===0?a:op===3?[]:maskBoolean(a,b,op===1?1:3);
      labCheck((base.length+drawn.length)*n*u*v<50000);
      const pattern=maskBoolean(base,drawn);
      let unit=maskBoolean(maskOffset(maskBoolean(trGrid(n,i=>maskMove(pattern,i*p,0)).flat(),[]),d),maskRect(field),0);
      if($('editInv').checked)unit=maskBoolean(maskRect(field),unit,2);
      output=maskBoolean(trGrid(u*v,i=>maskMove(unit,(i%u)*w,Math.floor(i/u)*h)).flat(),[]);
      const area=maskArea(output);
      const guide=points.map(q=>'<circle cx="'+q.X/maskUnit+'" cy="'+(-q.Y/maskUnit)+'" r="'+Math.max(w*u,h*v)/140+'" fill="#fff"/>').join('');
      $('editView').innerHTML=labMetrics({'µm²':area,'N':output.length,'x₀':x0,'y₀':y0,'Δx':w*u,'Δy':h*v})+maskDrawing([[output,'#38e0b3']],[x0,y0,x0+w*u,y0+h*v],null,guide);
      const svg=$('maskDrawing');
      svg.onclick=e=>{
        const q=new DOMPoint(e.clientX,e.clientY).matrixTransform(svg.getScreenCTM().inverse());
        if(q.x<x0||q.x>x0+w*u||-q.y<y0||-q.y>y0+h*v)return;
        points.push(maskXY(x0+(q.x-x0)%w,y0+(-q.y-y0)%h));
        if($('editTool').value==='rect'&&points.length===2){
          const [a,b]=points;points=maskBox(a.X/maskUnit,a.Y/maskUnit,b.X/maskUnit,b.Y/maskUnit);
          if(!ClipperLib.Clipper.Area(points))points=[];else return finish();
        }
        render();
      };
      $('editKeep').disabled=$('editGds').disabled=!area;
    }catch(e){maskError(e)}
  }
  $('editUndo').onclick=()=>{if(points.length)points.pop();else drawn.pop();render()};
  $('editDone').onclick=finish;
  $('sheetRoot').oninput=e=>{if(e.target.id==='editTool')points=[];render()};
  function save(gds){
    try{
      const codes=maskNumbers('editLayer',2);
      labCheck(codes.every(x=>Number.isInteger(x)&&x>=0&&x<=65535));
      if(gds)return download('mask.gds',maskGds(output,...codes),'application/octet-stream');
      const key=codes.join('/');
      labCheck(!m.layers.has(key),'Слой занят|Layer exists|图层已存在');
      m.layers.set(key,output);m.layer=key;m.box=maskBounds(output);m.y=(m.box[1]+m.box[3])/2;layoutWindow();
    }catch(e){maskError(e)}
  }
  $('editKeep').onclick=()=>save(false);$('editGds').onclick=()=>save(true);render();
}
lithoLab({name:'maskEdit',title:'Редактор масок|Mask editor|掩模编辑',open:maskEditor});
