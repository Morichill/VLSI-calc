'use strict';
const {contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('studioDesktop',{
  onProject:handler=>{ipcRenderer.on('vlsi-project',(_,name,text)=>handler(name,text))},
});
