'use strict';
const {contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('studioDesktop',{
  architecture:process.arch,platform:process.platform,
  onProject:handler=>{ipcRenderer.on('vlsi-project',(_,name,text)=>handler(name,text))},
});
