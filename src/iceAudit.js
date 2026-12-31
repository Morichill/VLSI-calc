'use strict';

const iceAuditSchema=typeof module==='undefined'?reliabilityInput:require('./reliabilityInput');
function iceAuditInput(text,topic,maxBytes=48000){
 return iceAuditSchema.read(text,'VLSI.ice-'+topic+'/1','VLSI.ice-'+topic+'-report/1','conditions',maxBytes);
}
function iceAuditReport(topic,conditions,result){
 return {format:'VLSI.ice-'+topic+'-report/1',conditions,...result};
}
if(typeof module!=='undefined')module.exports={iceAuditInput,iceAuditReport};
