'use strict';
const {contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('studioDesktop',{
  externalSolver:true,compact:process.argv.includes('--vlsi-compact'),architecture:process.arch,platform:process.platform,
  onProject:handler=>{ipcRenderer.on('vlsi-project',(_,name,text)=>handler(name,text))},
  onPauseMotion:handler=>{ipcRenderer.on('vlsi-pause-motion',(_,locked)=>handler(locked))},
  pickExternalSolver:()=>ipcRenderer.invoke('vlsi-solver-select'),
  runExternalSolver:(job,bundled)=>ipcRenderer.invoke('vlsi-solver-run',job,bundled),
  cancelExternalSolver:()=>ipcRenderer.send('vlsi-solver-cancel'),
});
