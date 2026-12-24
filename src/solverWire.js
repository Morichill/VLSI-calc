'use strict';
// The worker and renderer share this wire format, never mutable kernel state.
// A recipe without any file-bearing field cannot read attachments. Keep the
// entire virtual directory for macros, templates and file operations.
function solverInputs(source,attachments){
  return /FILE|REFFIL|MACRO|\{\{/i.test(source)?attachments:{};
}
function solverBatchSummary(result){
 const plot=result.plots.at(-1);
 return {stages:result.plots.length,oxideUm:plot?.ox??null,nodes:plot?.x.length??0};
}
function packThermalFrames(result){
  const frames=result.frames;
  if(!frames||frames.length<512)return null;
  const count=frames.reduce((n,f)=>n+(f.kind==='OXID2'),0);
  if(count<512||count>50000)return null;
  const values=new Float64Array(count*4);
  let offset=0,write=0,group;
  for(const frame of frames){
    if(frame.kind!=='OXID2'||frame.plots){
      frames[write++]=frame;
      group=null;
      continue;
    }
    if(!group||frame.gas!==group.gas||frame.line!==group.line||frame.experiment!==group.experiment){
      const {gas,line,experiment}=frame;
      group={gas,line,experiment,thermalRows:0};
      frames[write++]=group;
    }
    group.thermalRows++;
    values[offset++]=frame.time;
    values[offset++]=frame.oxide;
    values[offset++]=frame.front;
    values[offset++]=frame.temperature;
  }
  frames.length=write;
  return values;
}
function restoreThermalFrames(result,values){
  let offset=0;
  const frames=[];
  for(const row of result.frames){
    if(!row.thermalRows){frames.push(row);continue}
    const {gas,line,experiment}=row;
    for(let i=0;i<row.thermalRows;i++){
      frames.push({time:values[offset++],oxide:values[offset++],front:values[offset++],
        temperature:values[offset++],gas,line,experiment,kind:'OXID2'});
    }
  }
  result.frames=frames;
}
if(typeof module!=='undefined')module.exports={solverInputs,packThermalFrames,restoreThermalFrames};
