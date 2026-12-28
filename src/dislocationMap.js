'use strict';

function solveDislocationMap(raw){
 if(typeof raw!=='string'||raw.length>48000)throw new RangeError('size');
 let p;
 try{p=JSON.parse(raw)}catch{throw new RangeError('JSON')}
 if(p?.format!=='VLSI.dislocation-map/1')throw new RangeError('format');
 const number=(v,min,max,key,integer=false)=>{
  if(!Number.isFinite(v)||v<min||v>max||(integer&&!Number.isInteger(v)))throw new RangeError(key);
  return v;
 };
 const pixelUm=number(p.pixelUm,.001,1000,'pixelUm');
 const threshold=number(p.threshold,0,255,'threshold',true);
 const minPixels=number(p.minPixels,1,4096,'minPixels',true);
 const heatBin=number(p.heatBin,1,256,'heatBin',true);
 if(!Array.isArray(p.tiles)||!p.tiles.length||p.tiles.length>16)throw new RangeError('tiles');
 const tiles=p.tiles.map((tile,i)=>{
  const key='tiles.'+i,x=number(tile?.x,0,255,key+'.x',true),y=number(tile?.y,0,255,key+'.y',true);
  const width=number(tile.width,1,256-x,key+'.width',true),height=number(tile.height,1,256-y,key+'.height',true);
  if(!Array.isArray(tile.pixels)||tile.pixels.length!==width*height)throw new RangeError(key+'.pixels');
  if(!Array.isArray(tile.mask)||tile.mask.length!==height||
   !tile.mask.every(row=>typeof row==='string'&&row.length===width&&/^[01]+$/.test(row)))throw new RangeError(key+'.mask');
  return {x,y,width,height,mask:tile.mask,pixels:tile.pixels.map((v,j)=>number(v,0,255,key+'.pixels.'+j,true))};
 });
 const width=Math.max(...tiles.map(t=>t.x+t.width)),height=Math.max(...tiles.map(t=>t.y+t.height));
 const observed=new Uint8Array(width*height),signal=new Uint8Array(width*height);
 for(const tile of tiles)for(let y=0;y<tile.height;y++)for(let x=0;x<tile.width;x++){
  if(tile.mask[y][x]==='0')continue;
  const i=(tile.y+y)*width+tile.x+x;
  observed[i]=1;
  if(tile.pixels[y*tile.width+x]>=threshold)signal[i]=1;
 }
 const areaPixels=observed.reduce((sum,v)=>sum+v,0);
 if(!areaPixels)throw new RangeError('mask.empty');
 const pixelAreaUm2=pixelUm*pixelUm;
 const density=(count,pixels)=>count*1e8/(pixels*pixelAreaUm2);
 const across=Math.ceil(width/heatBin),down=Math.ceil(height/heatBin);
 const bins=Array.from({length:across*down},(_,i)=>({x:i%across*heatBin,y:Math.floor(i/across)*heatBin,pixels:0,count:0}));
 const binAt=(x,y)=>bins[Math.floor(y/heatBin)*across+Math.floor(x/heatBin)];
 const rows=[],contours=[],visited=new Uint8Array(signal.length);
 const edges=[[0,-1,'h1'],[1,0,'v1'],[0,1,'h1'],[-1,0,'v1']];
 for(let i=0;i<signal.length;i++){
  const x=i%width,y=Math.floor(i/width);
  if(observed[i])binAt(x,y).pixels++;
  if(!signal[i]||visited[i])continue;
  const queue=[i],boundary=[];
  visited[i]=1;
  let sumX=0,sumY=0,touchesMask=false;
  for(let head=0;head<queue.length;head++){
   const j=queue[head],x=j%width,y=Math.floor(j/width);
   sumX+=x+.5;sumY+=y+.5;
   for(const [dx,dy,segment] of edges){
    const nx=x+dx,ny=y+dy,k=ny*width+nx;
    const inside=nx>=0&&nx<width&&ny>=0&&ny<height;
    if(!inside||!signal[k]){
     boundary.push('M'+(x+Math.max(0,dx))+' '+(y+Math.max(0,dy))+segment);
     if(!inside||!observed[k])touchesMask=true;
    }else if(!visited[k]){visited[k]=1;queue.push(k)}
   }
  }
  const pixels=queue.length;
  if(pixels<minPixels)continue;
  const cx=sumX/pixels,cy=sumY/pixels,id=rows.length+1;
  const distance=j=>(j%width+.5-cx)**2+(Math.floor(j/width)+.5-cy)**2;
  const representative=queue.reduce((best,j)=>distance(j)<distance(best)?j:best);
  binAt(representative%width,Math.floor(representative/width)).count++;
  rows.push({id,xUm:cx*pixelUm,yUm:cy*pixelUm,pixels,areaUm2:pixels*pixelAreaUm2,touchesMask});
  contours.push({id,path:boundary.join('')});
 }
 const observedMask=Array.from({length:height},(_,y)=>observed.subarray(y*width,(y+1)*width).join(''));
 const heat=bins.filter(bin=>bin.pixels).map(bin=>({...bin,width:Math.min(heatBin,width-bin.x),
  height:Math.min(heatBin,height-bin.y),densityPerCm2:density(bin.count,bin.pixels)}));
 return {format:'VLSI.dislocation-map-result/1',method:'aligned-threshold-union-4-connected/1',
  conditions:{pixelUm,threshold,minPixels,heatBin,tiles},units:{position:'um',area:'um^2',density:'cm^-2'},
  width,height,observedMask,areaPixels,areaUm2:areaPixels*pixelAreaUm2,densityPerCm2:density(rows.length,areaPixels),heat,contours,rows};
}
