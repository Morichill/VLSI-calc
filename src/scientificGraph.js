'use strict';

const scientificGraphFormat='VLSI.scientific-graph/1';
const scientificGraphReport='VLSI.scientific-graph-report/1';
const scientificGraphLimit=512000;
const scientificDashes={solid:'none',dashed:'9 5',dotted:'2 5',dashDot:'10 4 2 4'};
const scientificMarkers=['none','circle','square','triangle'];
const scientificRoles=['reference','model','measurement'];

function graphContrast(hex){
 const linear=channel=>channel<=0.04045?channel/12.92:((channel+0.055)/1.055)**2.4;
 const [r,g,b]=hex.slice(1).match(/../g).map(pair=>linear(parseInt(pair,16)/255));
 return 1.05/(0.2126*r+0.7152*g+0.0722*b+0.05);
}

function readScientificGraph(raw){
 const schema=typeof module==='undefined'?reliabilityInput:require('./reliabilityInput');
 const {check,list,number,uniqueId,source,read}=schema;
 const p=read(raw,scientificGraphFormat,scientificGraphReport,'conditions',scientificGraphLimit);
 function text(value,path,limit){
  check(typeof value==='string'&&value.trim().length>0&&value.length<=limit&&!/[\x00-\x1f]/.test(value),path);
  return value.trim();
 }
 function axis(key){
  return {label:text(p.axes?.[key]?.label,'axes.'+key+'.label',40),unit:text(p.axes[key].unit,'axes.'+key+'.unit',20)};
 }
 const axes={x:axis('x'),y:axis('y')};
 const ids=new Set(),labels=new Set();
 const series=list(p.series,1,6,'series').map((item,i)=>{
  const field='series['+i+']',id=uniqueId(item?.id,ids,field+'.id');
  const label=text(item.label,field+'.label',48);
  check(!labels.has(label),field+'.label');labels.add(label);
  check(scientificRoles.includes(item.role),field+'.role');
  const style=item.style;
  check(typeof style?.color==='string'&&/^#[a-f0-9]{6}$/i.test(style.color),field+'.style.color');
  check(Object.hasOwn(scientificDashes,style.line),field+'.style.line');
  check(scientificMarkers.includes(style.marker),field+'.style.marker');
  let previous=-Infinity;
  const points=list(item.points,2,512,field+'.points').map((pair,j)=>{
   const path=field+'.points['+j+']';
   list(pair,2,2,path);
   const x=number(pair[0],-1e24,1e24,path+'[0]');
   const y=number(pair[1],-1e24,1e24,path+'[1]');
   check(x>previous,path+'[0]');previous=x;
   return [x,y];
  });
  return {id,label,role:item.role,style:{color:style.color.toLowerCase(),line:style.line,marker:style.marker},points};
 });
 check(typeof p.monochrome==='boolean','monochrome');
 const conditions={format:scientificGraphFormat,source:source(p.source),
  title:text(p.title,'title',70),axes,series,monochrome:p.monochrome};
 const issues=[];
 for(const [i,item] of series.entries()){
  if(graphContrast(item.style.color)<3)issues.push({code:'contrast',series:[item.id]});
  for(const other of series.slice(0,i)){
   if(item.style.line===other.style.line&&item.style.marker===other.style.marker){
    issues.push({code:'samePattern',series:[other.id,item.id]});
   }
  }
 }
 const rows=series.flatMap(item=>item.points.map(([x,y])=>({series:item.id,x,y,
  xUnit:axes.x.unit,yUnit:axes.y.unit})));
 return {format:scientificGraphReport,conditions,issues,rows};
}

function graphXML(value){
 return String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
}

function scientificGraphSVG(result,monochrome=result.conditions.monochrome){
 const {title,axes,series,source}=result.conditions,xml=graphXML;
 const xLabel=axes.x.label+' ['+axes.x.unit+']',yLabel=axes.y.label+' ['+axes.y.unit+']';
 const xValues=result.rows.map(row=>row.x),yValues=result.rows.map(row=>row.y);
 const x0=Math.min(...xValues),x1=Math.max(...xValues);
 let y0=Math.min(...yValues),y1=Math.max(...yValues);
 if(y0===y1){const padding=Math.max(1,Math.abs(y0)*0.05);y0-=padding;y1+=padding}
 const width=880,height=344+series.length*22;
 const gx=x=>86+744*(x-x0)/(x1-x0),gy=y=>274-216*(y-y0)/(y1-y0);
 const marker=(style,x,y,color)=>{
  if(style==='circle')return '<circle cx="'+x+'" cy="'+y+'" r="4" fill="white" stroke="'+color+'"/>';
  if(style==='square')return '<rect x="'+(x-4)+'" y="'+(y-4)+'" width="8" height="8" fill="white" stroke="'+color+'"/>';
  if(style==='triangle')return '<path d="M'+x+' '+(y-5)+' l5 9h-10z" fill="white" stroke="'+color+'"/>';
  return '';
 };
 let content='';
 for(let i=0;i<=5;i++){
  const u=i/5,x=gx(x0+(x1-x0)*u),y=gy(y0+(y1-y0)*u);
  const tick=value=>Number(value.toPrecision(4));
  content+='<path d="M'+x+' 58v216 M86 '+y+'h744" stroke="#d4dce4"/>'+
   '<text x="'+x+'" y="294" text-anchor="middle">'+tick(x0+(x1-x0)*u)+'</text>'+
   '<text x="78" y="'+(y+4)+'" text-anchor="end">'+tick(y0+(y1-y0)*u)+'</text>';
 }
 content+='<path d="M86 58v216h744" fill="none" stroke="#253648"/>'+
  '<text x="458" y="324" text-anchor="middle">'+xml(xLabel)+'</text>'+
  '<text transform="translate(22 166) rotate(-90)" text-anchor="middle">'+xml(yLabel)+'</text>';
 series.forEach((item,i)=>{
  const {style,points}=item,color=monochrome?'#171717':style.color,dash=scientificDashes[style.line];
  const path=points.map(([x,y])=>gx(x).toFixed(3)+','+gy(y).toFixed(3)).join(' ');
  const stride=Math.ceil(points.length/18),legend=346+i*22;
  const dots=points.flatMap(([x,y],j)=>j%stride===0||j===points.length-1?
   [marker(style.marker,gx(x),gy(y),color)]:[]).join('');
  content+='<g data-series="'+xml(item.id)+'" data-marker="'+style.marker+'" data-line="'+style.line+'">'+
   '<polyline points="'+path+'" stroke="'+color+'" stroke-width="2.2" stroke-dasharray="'+dash+'" fill="none"/>'+
   dots+'<path d="M86 '+legend+'h44" stroke="'+color+'" stroke-width="2.2" stroke-dasharray="'+dash+'"/>'+
   marker(style.marker,108,legend,color)+'<text x="143" y="'+(legend+4)+'">'+xml(item.label)+'</text></g>';
 });
 const metadata={format:scientificGraphFormat,source,title,axes,series,monochrome};
 return '<svg xmlns="http://www.w3.org/2000/svg" width="'+width+'" height="'+height+'" viewBox="0 0 '+width+' '+height+
  '" role="img" aria-labelledby="scientificGraphTitle scientificGraphDesc" font-family="sans-serif" font-size="12" fill="#192d42">'+
  '<title id="scientificGraphTitle">'+xml(title)+'</title><desc id="scientificGraphDesc">'+xml(xLabel+' · '+yLabel)+
  '</desc><metadata id="scientificGraphData">'+xml(JSON.stringify(metadata))+'</metadata>'+
  '<rect width="100%" height="100%" fill="white"/><text x="458" y="25" text-anchor="middle" font-size="17">'+
  xml(title)+'</text>'+content+'</svg>';
}

if(typeof module!=='undefined')module.exports={readScientificGraph,scientificGraphSVG};
