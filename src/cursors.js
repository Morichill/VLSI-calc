'use strict';
Object.assign(strings,{
  meters:'Измерения|Cursors|测量光标',pinReading:'Закрепить|Pin|固定',
  halfMax:'Ширина на полувысоте|FWHM|半高宽',peakSnap:'Максимум|Maximum|最大值',valleySnap:'Минимум|Minimum|最小值',
  outsidePeak:'Нет двух пересечений полувысоты|Half height not bracketed|未找到两个半高点',
  logSample:'Интерполяция log|Log interpolation|对数插值',cursorHint:'Щелчок ставит выбранный курсор. ← и → переходят по узлам Si.|Click to place the selected cursor. Use ← and → to step through Si nodes.|点击放置光标。用 ← 和 → 在硅网格上移动。',
  clearPins:'Убрать метки|Clear pins|清除标记', localSlope:'Наклон в A|Slope at A|A 点斜率'
});
let meter=null;
const profileModes=['total','active','both','net','signedNet','fraction'];
function meterValue(s,x,logarithmic){
  const i=s.x.findIndex(d=>d>=x);
  if(i<0||s.y[i]==null)return null;
  if(!i||x===s.x[i])return s.y[i];
  const a=s.y[i-1],b=s.y[i],f=(x-s.x[i-1])/(s.x[i]-s.x[i-1]);
  if(a==null)return null;
  if(logarithmic&&a>0&&b>0)return a*(b/a)**f;
  return a+(b-a)*f;
}
function peakWidth(s,first){
  const peak=s.y.slice(first).reduce((m,v,k)=>v>s.y[m]?k+first:m,first),half=s.y[peak]/2;
  if(!(half>0))return;
  let a=peak,b=peak;
  while(a>first&&s.y[a]>half)a--;
  while(b<s.y.length-1&&s.y[b]>half)b++;
  if(a===peak||b===peak||s.y[a]==null||s.y[b]==null||s.y[a]>half||s.y[b]>half)return;
  const cross=(i,j)=>s.x[i]+(s.x[j]-s.x[i])*(half-s.y[i])/(s.y[j]-s.y[i]);
  return [cross(a,a+1),cross(b,b-1),half];
}
function beginMeasure(){
  const choices=series(selected()).filter(c=>!hidden.has(c.key));
  const key=choices[0]?.key;
  if(key)meter={owner:result,key,q:$('quantity').value,pins:[],which:0};
}
$('meters').onclick=()=>{if(meter)meter=null;else beginMeasure();draw()};
function updateMeasure(items,frame,Y,offset,factor,xUnit,unit){
  const box=$('reading'),{top,bottom,X,depthAt}=frame;
  if(!meter)return '';
  const m=meter,s=items.find(c=>c.key===m.key)||items[0];
  if(!s)return '';
  const dx=offset(s),r=result.plots[Number(s.key.split('-')[0])],first=r.no;
  const val=x=>meterValue(s,x,m.log);
  const nearest=x=>s.x.reduce((k,v,i)=>i>=first&&Math.abs(v-x)<Math.abs(s.x[k]-x)?i:k,first);
  if(m.key!==s.key||!m.pair){
    m.key=s.key;m.pair=[s.x[first],s.x.at(-1)];m.half=null;m.error='';
  }
  const [a,b]=m.pair,va=val(a),vb=val(b),left=Math.min(a,b),right=Math.max(a,b);
  const k=nearest(a),i=Math.max(first,k-1),j=Math.min(s.x.length-1,k+1);
  const slope=s.y[j]!=null&&s.y[i]!=null?(s.y[j]-s.y[i])/((s.x[j]-s.x[i])*factor):null;
  const nodes=[left,...s.x.filter(x=>x>left&&x<right),right];
  let dose=0;
  for(let u=1;u<nodes.length;u++){
    const x=nodes[u-1],y=nodes[u],v=val(x),w=val(y);
    const mean=m.log&&v>0&&w>0&&v!==w?(w-v)/Math.log(w/v):(v+w)/2;
    dose+=(y-x)*mean*1e-4;
  }
  const num=v=>Number.isFinite(v)?fmt(v,6):'—';
  const caption=(a,b)=>'Δx '+num((b-a)*factor)+' '+xUnit+' · B/A '+num(val(a)&&val(b)!=null?val(b)/val(a):null);
  box.hidden=false;
  box.innerHTML='<div class="measureTools"><select id="meterCurve">'+items.map(c=>opt(c.key,c.name)).join('')+'</select>'+
    '<select id="meterChoice"><option>A</option><option>B</option></select>'+
    ['peakSnap','valleySnap','halfMax','pinReading','clearPins'].map(k=>'<button id="'+k+'">'+tr(k)+'</button>').join('')+
    '<label><input type="checkbox" id="meterLog" '+(m.log?'checked':'')+'>'+tr('logSample')+'</label></div>'+
    '<div id="measuredValues" aria-live="polite">A '+num((a+dx)*factor)+' '+xUnit+' · '+num(va)+' '+unit+' &nbsp; B '+num((b+dx)*factor)+' '+xUnit+' · '+num(vb)+' '+unit+' &nbsp; '+caption(a,b)+
    ' · '+tr('localSlope')+' '+num(slope)+' '+unit+'/'+xUnit+(m.q==='fraction'?'':' · Q '+num(dose)+' cm⁻²')+'</div><small>'+esc(m.error||tr('cursorHint'))+'</small>'+
    m.pins.map(pin=>'<div>● '+esc(pin.s.name)+' · '+num((pin.a+offset(pin.s))*factor)+' → '+num((pin.b+offset(pin.s))*factor)+' '+xUnit+' · Δx '+num((pin.b-pin.a)*factor)+' '+xUnit+'</div>').join('');
  $('meterCurve').value=s.key;$('meterChoice').selectedIndex=m.which;
  $('meterCurve').onchange=e=>{m.key=e.target.value;m.pair=null;draw()};
  $('meterChoice').onchange=e=>m.which=e.target.selectedIndex;
  $('meterLog').onchange=e=>{m.log=e.target.checked;m.half=null;draw()};
  $('pinReading').onclick=()=>{m.pins.push({s,a,b,va,vb});draw()};
  $('clearPins').onclick=()=>{m.pins=[];draw()};
  $('halfMax').disabled=m.q==='fraction';
  $('halfMax').onclick=()=>{
    const width=peakWidth(s,first);
    if(width){m.pair=width.slice(0,2);m.half=width[2];m.log=false;m.error=''}
    else m.error=tr('outsidePeak');
    draw();
  };
  const change=x=>{m.pair[m.which]=x;m.half=null;m.error='';draw();$('canvas').focus({preventScroll:true})};
  for(const key of ['peakSnap','valleySnap'])$(key).onclick=()=>{
    const dir=key==='peakSnap'?1:-1;
    const index=s.y.reduce((best,v,i)=>i>=first&&v!=null&&(best<0||dir*v>dir*s.y[best])?i:best,-1);
    if(index>=0)change(s.x[index]);
  };
  $('canvas').tabIndex=0;
  $('canvas').onclick=e=>{
    const depth=depthAt(e.clientX-$('canvas').getBoundingClientRect().left)-dx;
    change(m.log?Math.min(s.x.at(-1),Math.max(s.x[first],depth)):s.x[nearest(depth)]);
  };
  $('canvas').onkeydown=e=>{
    if(!['ArrowRight','ArrowLeft'].includes(e.key))return;
    e.preventDefault();e.stopPropagation();
    const delta=(e.key==='ArrowRight'?1:-1)*(axes.reverseDepth?-1:1);
    change(s.x[Math.min(s.x.length-1,Math.max(first,nearest(m.pair[m.which])+delta))]);
  };
  const xa=X(a+dx),xb=X(b+dx);
  let svg='<rect class="doseBand" x="'+Math.min(xa,xb)+'" y="'+top+'" width="'+Math.abs(xa-xb)+'" height="'+(bottom-top)+'" fill="#068997" opacity=".09"/>';
  for(const [n,x] of [xa,xb].entries()){
    svg+='<path class="meterLine" stroke="'+(n?'#ca5d26':'#007d83')+'" d="M'+x+' '+top+'V'+bottom+'"/><text x="'+(x+3)+'" y="'+(top+13)+'" font-size="12">'+(n?'B':'A')+'</text>';
  }
  if(m.half)svg+='<path class="halfHeight" stroke="'+s.color+'" stroke-dasharray="6 3" d="M'+xa+' '+Y(m.half)+'H'+xb+'"/>';
  for(const pin of m.pins)if(items.some(c=>c.key===pin.s.key))for(const [x,y] of [[pin.a,pin.va],[pin.b,pin.vb]]){
    if(y!=null)svg+='<circle class="meterPin" cx="'+X(x+offset(pin.s))+'" cy="'+Y(y)+'" r="4" fill="'+pin.s.color+'" stroke="white"/>';
  }
  return svg;
}
function resetMeasure(){
  $('canvas').onkeydown=$('canvas').onclick=null;
  $('canvas').removeAttribute('tabindex');
  const bar=$('profileTools');
  bar.hidden=page!=='profiles'||!current||table;
  $('meters').disabled=!profileModes.includes($('quantity').value);
  if(!current||meter?.owner!==result||meter?.q!==$('quantity').value||bar.hidden)meter=null;
  $('reading').hidden=!meter;
  $('meters').classList.toggle('active',!!meter);
}
