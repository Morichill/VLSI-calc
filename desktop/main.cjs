'use strict';
const {app,BrowserWindow,Menu,session,dialog,powerMonitor,ipcMain,shell} = require('electron');
const os=require('node:os');
const {createRuntime}=require('./runtime.cjs');
const path=require('node:path');
const fs=require('node:fs/promises');
const {pathToFileURL}=require('node:url');
const {randomUUID}=require('node:crypto');
const {runExternalJob}=require('./externalRun.cjs');
const {openAtomicExport}=require('./atomicExport.cjs');
const {printPdfHtml}=require('./printPdf.cjs');
const url=pathToFileURL(path.join(__dirname,'ICECREM.html')).href;
const projectByteLimit=64*1024*1024;
app.setName('VLSI Studio');
app.setAppUserModelId('Morichill.VLSIStudio');
const runtime=createRuntime(app,os,process.argv);
const {compact}=runtime;
const title=app.name+' '+app.getVersion()+'  ·  ICECREM 4.3';
let primary,ready=false,screenLocked=false;
const queue=[];
let selectedSolver,externalJob;
function trustedSheet(event){
  return event.sender===primary?.webContents&&event.senderFrame?.url===url&&
    event.senderFrame===event.sender.mainFrame;
}
function externalHandlers(){
  ipcMain.handle('vlsi-solver-select',async event=>{
    if(!trustedSheet(event)||externalJob)return null;
    const choice=await dialog.showOpenDialog(primary,{properties:['openFile']});
    if(choice.canceled||!trustedSheet(event))return null;
    const executable=choice.filePaths[0];
    if(process.platform==='win32'&&path.extname(executable).toLowerCase()!=='.exe')return {error:'executable'};
    selectedSolver=executable;
    return {name:path.basename(executable)};
  });
  ipcMain.handle('vlsi-solver-run',async (event,raw,bundled)=>{
    if(!trustedSheet(event))return {error:'unavailable',stages:[]};
    if(externalJob)return {error:'busy',stages:[]};
    if(bundled!==true&&!selectedSolver)return {error:'executable',stages:[]};
    const env={...process.env};
    delete env.ELECTRON_RUN_AS_NODE;
    delete env.NODE_OPTIONS;
    const command=bundled===true?
      {executable:process.execPath,args:[path.join(__dirname,'referenceResistor.cjs')],env:{...env,ELECTRON_RUN_AS_NODE:'1'}}:
      {executable:selectedSolver,args:[],env};
    const controller=externalJob=new AbortController();
    try{return await runExternalJob(raw,command,controller.signal)}
    finally{externalJob=null}
  });
  ipcMain.on('vlsi-solver-cancel',event=>{if(trustedSheet(event))externalJob?.abort()});
  app.on('before-quit',()=>externalJob?.abort());
}
function tabularExportHandlers(){
 let tabularExport,quitting=false;
 const closing=new Set();
 // After a reload the renderer no longer has the token to cancel its writer.
 // Detach it immediately, but wait for even an in-flight file open on quit.
 function discard(){
  if(!tabularExport)return;
  const {opening}=tabularExport;
  tabularExport=null;
  if(!opening)return;
  const cleanup=opening.then(writer=>writer.abort()).catch(()=>{});
  closing.add(cleanup);
  cleanup.finally(()=>closing.delete(cleanup));
  return cleanup;
 }
 for(const event of ['did-navigate','render-process-gone','destroyed'])primary.webContents.on(event,discard);
 const owned=(event,id)=>trustedSheet(event)&&tabularExport?.id===id?tabularExport:null;
 ipcMain.handle('vlsi-export-begin',async(event,filename,format)=>{
  if(!trustedSheet(event))return {error:'export.unavailable'};
  if(tabularExport)return {error:'export.busy'};
  if(!['csv','tsv','vlsi'].includes(format)||typeof filename!=='string'||filename.length>160||
     /[\x00-\x1f<>:"/\\|?*]/.test(filename)||!filename.endsWith('.'+format))return {error:'export.filename'};
  const job=tabularExport={id:randomUUID(),writer:null};
  try{
   const choice=await dialog.showSaveDialog(primary,{defaultPath:filename,filters:[{name:format.toUpperCase(),extensions:[format]}]});
   if(choice.canceled||!trustedSheet(event)||tabularExport!==job){
    if(tabularExport===job)tabularExport=null;
    return {cancelled:true};
   }
   const project=format==='vlsi';
   if(project&&!/\.vlsi$/i.test(choice.filePath))throw Error('project.extension');
   job.opening=openAtomicExport(choice.filePath,project?projectByteLimit:undefined);
   job.writer=await job.opening;
   if(tabularExport!==job)return {cancelled:true};
   return {id:job.id};
  }catch(error){
   if(tabularExport===job)tabularExport=null;
   return {error:error.code??error.message};
  }
 });
 for(const [operation,method] of [['append','append'],['finish','finish'],['cancel','abort']]){
  ipcMain.handle('vlsi-export-'+operation,async(event,id,chunk)=>{
   const job=owned(event,id);
   if(!job?.writer)return {error:'export.unavailable'};
   try{
    const result=await job.writer[method](chunk);
    if(operation==='finish'||(operation==='cancel'&&result)){
     if(tabularExport===job)tabularExport=null;
    }
    return operation==='cancel'?{cancelled:result}:{bytes:result};
   }catch(error){
    if(tabularExport===job)await discard();
    return {error:error.code??error.message};
   }
  });
 }
 app.on('before-quit',event=>{
  discard();
  if(!closing.size)return;
  event.preventDefault();
  if(quitting)return;
  quitting=true;
  Promise.all(closing).then(()=>{quitting=false;app.quit()});
 });
}
function installReceiptHandler(){
 let printing=false;
 ipcMain.handle('vlsi-print-pdf',async(event,packet)=>{
  if(!trustedSheet(event)||printing)throw new Error('print.pdf.unavailable');
  const html=printPdfHtml(packet);
  printing=true;let window,writer;
  try{
   const choice=await dialog.showSaveDialog(primary,{defaultPath:'win386-print.pdf',filters:[{name:'PDF',extensions:['pdf']}]});
   if(choice.canceled||!trustedSheet(event))return {saved:false};
   window=new BrowserWindow({show:false,webPreferences:{sandbox:true,javascript:false}});
   window.webContents.setWindowOpenHandler(()=>({action:'deny'}));
   window.webContents.on('will-navigate',e=>e.preventDefault());
   await window.loadURL('data:text/html;base64,'+Buffer.from(html).toString('base64'));
   const pdf=await window.webContents.printToPDF({preferCSSPageSize:true});
   const destination=choice.filePath;
   writer=await openAtomicExport(destination);
   for(let i=0;i<pdf.length;i+=65536)await writer.append(pdf.subarray(i,i+65536));
   await writer.finish();
   return {saved:true};
  }finally{
   window?.destroy();
   try{await writer?.abort()}finally{printing=false}
  }
 });
 for(const method of ['describe','save','measure']){
  ipcMain.handle('vlsi-runtime-'+method,(event,value)=>{
   if(!trustedSheet(event))throw new Error('runtime.unavailable');
   return runtime[method](value);
  });
 }
 ipcMain.handle('vlsi-diagnostics',event=>{
  if(!trustedSheet(event))throw new Error('diagnostics.unavailable');
  return {version:app.getVersion(),platform:process.platform==='win32'?'windows':'linux',
   architecture:['x64','arm64'].includes(process.arch)?process.arch:'unknown',compact,
   memoryMiB:Math.floor(os.totalmem()/1024**2),logicalCpus:os.availableParallelism(),source:'desktop'};
 });
 ipcMain.handle('vlsi-installation-receipt',async event=>{
  if(!trustedSheet(event))throw new Error('installation.unavailable');
  const directory=path.dirname(process.execPath);
  const file=path.join(directory,'.vlsi-update.json');
  let receipt=null;
  try{
   const stat=await fs.lstat(file);
   if(stat.isFile()&&stat.size<=16000)receipt=await fs.readFile(file,'utf8');
  }catch(error){if(error.code!=='ENOENT')throw error}
  return {version:app.getVersion(),architecture:process.arch,directory,receipt};
 });
 ipcMain.handle('vlsi-open-https-link',async(event,address)=>{
  if(!trustedSheet(event)||typeof address!=='string'||address.length>2048)throw new Error('link.unavailable');
  const link=new URL(address);
  if(link.protocol!=='https:'||link.username||link.password)throw new Error('link.scheme');
  await shell.openExternal(link.href);
 });
}
function enqueue(argv,cwd){
  const file=argv.slice(1).find(s=>!s.startsWith('-')&&/\.vlsi$/i.test(s));
  if(file)queue.push(path.resolve(cwd,file));
  if(ready)openFiles();
}
async function openFiles(){
  if(!ready||screenLocked)return;
  ready=false;
  while(queue.length&&!screenLocked&&primary&&!primary.isDestroyed()){
    const file=queue.shift();
    try{
      const info=await fs.stat(file);
      if(!info.isFile()||info.size>projectByteLimit)throw Error('Invalid .vlsi file or size > 64 MiB');
      const text=await fs.readFile(file,'utf8');
      if(screenLocked){queue.unshift(file);break}
      if(!primary.isDestroyed()&&primary.webContents.getURL()===url)
        primary.webContents.send('vlsi-project',path.basename(file),text);
    }catch(e){
      if(screenLocked){queue.unshift(file);break}
      if(!primary.isDestroyed())dialog.showErrorBox(title,e.message);
    }
  }
  ready=true;
}
if(!app.requestSingleInstanceLock())app.quit();
else{
  enqueue(process.argv,process.cwd());
  app.on('second-instance',(_,args,cwd)=>{
    if(primary&&!screenLocked){if(primary.isMinimized())primary.restore();primary.focus()}
    enqueue(args,cwd);
  });
  app.on('web-contents-created',(_,web)=>{
    // Classroom profile changes reload this exact local sheet. No other
    // destination or secondary window may navigate.
    web.on('will-navigate',(event,address)=>{
      if(web!==primary?.webContents||web.getURL()!==url||(event.url??address)!==url)event.preventDefault();
    });
    web.on('will-attach-webview',e=>e.preventDefault());
    web.setWindowOpenHandler(info=>web===primary?.webContents&&info.url==='about:blank'?
      {action:'allow',overrideBrowserWindowOptions:{autoHideMenuBar:true,webPreferences:{nodeIntegration:false,contextIsolation:true,sandbox:true}}}:
      {action:'deny'});
  });
  app.whenReady().then(()=>{
    externalHandlers();
    installReceiptHandler();
    Menu.setApplicationMenu(null);
    const local=session.defaultSession;
    local.setPermissionRequestHandler((wc,p,cb)=>cb(false));
    local.setPermissionCheckHandler(()=>false);
    local.webRequest.onBeforeRequest({urls:['http://*/*','https://*/*','ws://*/*','wss://*/*']},(_,cb)=>cb({cancel:true}));
    primary=new BrowserWindow({title,show:false,width:1480,height:960,minWidth:820,minHeight:560,
      backgroundColor:'#0b1c38',icon:path.join(__dirname,'studio.png'),
      webPreferences:{additionalArguments:compact?['--vlsi-compact']:[],preload:path.join(__dirname,'preload.cjs'),nodeIntegration:false,contextIsolation:true,sandbox:true,webSecurity:true}});
    tabularExportHandlers();
    primary.on('page-title-updated',e=>e.preventDefault());
    primary.on('closed',()=>app.quit());
    screenLocked=powerMonitor.getSystemIdleState(1)==='locked';
    let firstShowPending=false;
    primary.once('ready-to-show',()=>{
      if(screenLocked){firstShowPending=true;return}
      primary.maximize();primary.show();
    });
    const pauseMotion=locked=>{
      if(!primary.isDestroyed())primary.webContents.send('vlsi-pause-motion',locked);
    };
    powerMonitor.on('on-ac',()=>pauseMotion(false));
    powerMonitor.on('on-battery',()=>pauseMotion(false));
    powerMonitor.on('lock-screen',()=>{
      if(screenLocked)return;
      screenLocked=true;
      // The OS hides the desktop. Hiding this window again forces Chromium
      // to rebuild its presentation state after the session is unlocked.
      pauseMotion(true);
    });
    powerMonitor.on('unlock-screen',()=>{
      if(!screenLocked)return;
      screenLocked=false;
      if(firstShowPending&&!primary.isDestroyed()){
        firstShowPending=false;
        primary.showInactive();
      }
      openFiles();
    });
    primary.webContents.once('did-finish-load',()=>{ready=true;openFiles()});
    primary.loadURL(url).catch(e=>{dialog.showErrorBox(title,e.message);app.quit()});
  });
}
