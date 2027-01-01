'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const {compareIceRecording}=require('../src/iceRecording');

const editor={value:'GRID DXSI=.01um XMAX=1um\nPLOT'};
const context=vm.createContext({
 TextEncoder,active:0,docs:[{}],recording:null,iceCodePages:{cp1251:'windows-1251'},
 readNavigation:()=>({}),scheduleDraft(){},recordingLabel(){},
 $:id=>id==='editor'?editor:{close(){}}
});
for(const name of ['iceRecording','editorSession','macroSession'])
 vm.runInContext(fs.readFileSync('src/'+name+'.js','utf8'),context);

context.recStart(false);
context.editorRecord('ADD',1,'DEPOSIT OXTHI=.01um',true);
context.editorRecord('AMEND',1,'DEPOSIT OXTHI=.02um',true);
editor.value=editor.value.replace('PLOT','DEPOSIT OXTHI=.02um\nPLOT');
context.recStop();
const original=JSON.parse(JSON.stringify(context.docs[0].session));
const restored=context.readSession(original).actionAudit;
const comparison=compareIceRecording(JSON.stringify(restored));
assert.equal(comparison.matches,true);
assert.deepEqual(comparison.conditions.actions.map(a=>a.event),['START','ADD','AMEND','STOP']);
assert.deepEqual(JSON.parse(JSON.stringify(restored)),original.actionAudit);
assert.notEqual(restored.actions[1],original.actionAudit.actions[1]);

// Both limits are inclusive. Undo/redo events carry no command payload.
const boundary=structuredClone(original.actionAudit);
boundary.actions[1].text='x'.repeat(24000-boundary.actions[2].text.length);
for(let i=0;i<48;i++)boundary.actions.splice(-1,0,{event:'UNDO',line:null,text:''},{event:'REDO',line:null,text:''});
assert.equal(context.readSession({actionAudit:boundary}).actionAudit.actions.length,100);

const invalid=[
 a=>a.format='other',a=>a.merge='append',a=>a.recordingSource='example',a=>a.insertLine++,
 a=>a.before='x'.repeat(24001),a=>a.observed=null,a=>a.macro=[],a=>a.extra=true,
 a=>a.actions=[],a=>a.actions.pop(),a=>a.actions[0].event='RESUME',a=>a.actions[1].event='STOP',
 a=>a.actions[1].event='UNKNOWN',a=>a.actions[1].extra=true,a=>a.actions[1].line=24002,
 a=>a.actions[2].line=null,a=>a.actions.at(-1).text='PLOT',a=>a.actions[1].event='UNDO',
 a=>a.actions[0].line=1,a=>a.actions[1]={event:'REMOVE',line:null,text:''},
 a=>a.actions[1].text='x'.repeat(24000),a=>a.actions.splice(1,0,...Array(97).fill(a.actions[1])),
 a=>{a.before=a.observed=a.macro='硅'.repeat(24000);a.actions[1].text='硅'.repeat(23000)}
];
for(const corrupt of invalid){
 const audit=structuredClone(original.actionAudit);
 corrupt(audit);
 const recovered=context.readSession({actionAudit:audit,partial:'PLOT',draft:{name:'a.mac',text:'GRID'}});
 assert.equal(recovered.actionAudit,undefined,String(corrupt));
 assert.equal(recovered.partial,'PLOT');
 assert.equal(recovered.draft.text,'GRID');
}
console.log('Editor action journal restored and replayed,',invalid.length,'invalid variants isolated');
