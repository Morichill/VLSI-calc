const assert=require('node:assert/strict'),create=require('../src/kernel'),crypto=require('node:crypto');
for(const {flag,seed,repeat,date,writes,digest,lines} of require('./doinit.json')){
 const k=create(),b=Buffer.from(k.I.buffer),rows=[];
 if(seed||repeat!==1)b.fill(seed,0x697e0,0x90000);
 if(seed)[0,-0,1e-30,1e-20,1e-3,1e20].forEach((v,i)=>k.F[0x69214/4+2*i]=v);
 const [year,month,...rest]=date;
 k.io.now=new Date(year,month-1,...rest);k.io.legacyDate=true;
 k.io.documentLine=s=>rows.push(s);
 k.I[0x90000/4]=flag;
 for(let i=0;i<repeat;i++)k.invoke('DOINIT',[0x90000]);
 const h=crypto.createHash('sha256');
 for(const [addr,n] of writes)if(+addr>=0x67000&&+addr<0x90004)h.update(b.subarray(+addr,+addr+n));
 h.update(rows.join(''),'latin1');
 assert.equal(rows.length,lines);
 assert.equal(h.digest('hex'),digest);
}
console.log('DOINIT model tables, optional initialisation, protocol and clock matched');
