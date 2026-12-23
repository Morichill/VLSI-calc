'use strict';
const {app,BrowserWindow,Menu,session,dialog,powerMonitor} = require('electron');
const os=require('node:os');
const compact=!process.argv.includes('--vlsi-full')&&(process.argv.includes('--vlsi-compact')||
  os.totalmem()<=4.5*1024**3||os.availableParallelism()<=2);
const path=require('node:path');
const fs=require('node:fs/promises');
const {pathToFileURL}=require('node:url');
const url=pathToFileURL(path.join(__dirname,'ICECREM.html')).href;
app.setName('VLSI Studio');
app.setAppUserModelId('Morichill.VLSIStudio');
const title=app.name+' '+app.getVersion()+'  ·  ICECREM 4.3';
let primary,ready=false,screenLocked=false,restoreAfterUnlock=false;
const queue=[];
function enqueue(argv,cwd){
  const file=argv.slice(1).find(s=>!s.startsWith('-')&&/\.vlsi$/i.test(s));
  if(file)queue.push(path.resolve(cwd,file));
  if(ready)openFiles();
}
async function openFiles(){
  if(!ready)return;
  ready=false;
  while(queue.length){
    const file=queue.shift();
    try{
      const info=await fs.stat(file);
      if(!info.isFile()||info.size>64*1024*1024)throw Error('Invalid .vlsi file or size > 64 MiB');
      const text=await fs.readFile(file,'utf8');
      if(primary.webContents.getURL()===url)
        primary.webContents.send('vlsi-project',path.basename(file),text);
    }catch(e){dialog.showErrorBox(title,e.message)}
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
    web.on('will-navigate',e=>e.preventDefault());
    web.on('will-attach-webview',e=>e.preventDefault());
    web.setWindowOpenHandler(info=>web===primary?.webContents&&info.url==='about:blank'?
      {action:'allow',overrideBrowserWindowOptions:{autoHideMenuBar:true,webPreferences:{nodeIntegration:false,contextIsolation:true,sandbox:true}}}:
      {action:'deny'});
  });
  app.whenReady().then(()=>{
    Menu.setApplicationMenu(null);
    const local=session.defaultSession;
    local.setPermissionRequestHandler((wc,p,cb)=>cb(false));
    local.setPermissionCheckHandler(()=>false);
    local.webRequest.onBeforeRequest({urls:['http://*/*','https://*/*','ws://*/*','wss://*/*']},(_,cb)=>cb({cancel:true}));
    primary=new BrowserWindow({title,show:false,width:1480,height:960,minWidth:820,minHeight:560,
      backgroundColor:'#0b1c38',icon:path.join(__dirname,'studio.png'),
      webPreferences:{additionalArguments:compact?['--vlsi-compact']:[],preload:path.join(__dirname,'preload.cjs'),nodeIntegration:false,contextIsolation:true,sandbox:true,webSecurity:true}});
    primary.on('page-title-updated',e=>e.preventDefault());
    primary.on('closed',()=>app.quit());
    primary.once('ready-to-show',()=>{
      if(screenLocked){restoreAfterUnlock=true;return}
      primary.maximize();primary.show();
    });
    const pauseMotion=locked=>primary.webContents.send('vlsi-pause-motion',locked);
    powerMonitor.on('on-ac',()=>pauseMotion(false));
    powerMonitor.on('on-battery',()=>pauseMotion(false));
    powerMonitor.on('lock-screen',()=>{
      if(screenLocked)return;
      screenLocked=true;
      pauseMotion(true);
      restoreAfterUnlock=primary.isVisible()&&!primary.isMinimized();
      if(restoreAfterUnlock)primary.hide();
    });
    powerMonitor.on('unlock-screen',()=>{
      if(!screenLocked)return;
      screenLocked=false;
      if(restoreAfterUnlock)primary.showInactive();
      restoreAfterUnlock=false;
    });
    primary.webContents.once('did-finish-load',()=>{ready=true;openFiles()});
    primary.loadURL(url).catch(e=>{dialog.showErrorBox(title,e.message);app.quit()});
  });
}
