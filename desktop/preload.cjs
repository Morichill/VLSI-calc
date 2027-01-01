'use strict';
const {contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('studioDesktop',{
  externalSolver:true,compact:process.argv.includes('--vlsi-compact'),architecture:process.arch,platform:process.platform,
  onProject:handler=>{ipcRenderer.on('vlsi-project',(_,name,text)=>handler(name,text))},
  onPauseMotion:handler=>{ipcRenderer.on('vlsi-pause-motion',(_,locked)=>handler(locked))},
  pickExternalSolver:()=>ipcRenderer.invoke('vlsi-solver-select'),
  runExternalSolver:(job,bundled)=>ipcRenderer.invoke('vlsi-solver-run',job,bundled),
  cancelExternalSolver:()=>ipcRenderer.send('vlsi-solver-cancel'),
  beginTabularExport:(name,format)=>ipcRenderer.invoke('vlsi-export-begin',name,format),
  appendTabularExport:(id,bytes)=>ipcRenderer.invoke('vlsi-export-append',id,bytes),
  finishTabularExport:id=>ipcRenderer.invoke('vlsi-export-finish',id),
  cancelTabularExport:id=>ipcRenderer.invoke('vlsi-export-cancel',id),
  saveIcePrintPdf:packet=>ipcRenderer.invoke('vlsi-print-pdf',packet),
  captureDiagnostics:()=>ipcRenderer.invoke('vlsi-diagnostics'),
  runtimeSettings:()=>ipcRenderer.invoke('vlsi-runtime-describe'),
  saveRuntimeSettings:choice=>ipcRenderer.invoke('vlsi-runtime-save',choice),
  measureUsage:()=>ipcRenderer.invoke('vlsi-runtime-measure'),
  inspectInstallation:()=>ipcRenderer.invoke('vlsi-installation-receipt'),
  openHttpsLink:address=>ipcRenderer.invoke('vlsi-open-https-link',address),
});
