'use strict';

const releaseManifestFormat='VLSI.release-manifest/1';
const releaseVerificationFormat='VLSI.release-verification/1';
const releaseRuntimeKeys=['win32-x64','win32-arm64','linux-x64','linux-arm64'];

function readReleaseManifest(raw){
 const schema=typeof module==='undefined'?reliabilityInput:require('./reliabilityInput');
 const {check,list,number}=schema;
 check(typeof raw==='string'&&new TextEncoder().encode(raw).length<=48000,'size');
 let input;
 try{input=JSON.parse(raw.replace(/^\uFEFF/,''))}catch{throw new RangeError('JSON')}
 const report=input?.format===releaseVerificationFormat?input:null;
 if(report)input=report.manifest;
 check(input?.format===releaseManifestFormat,'format');
 const version=(value,field,count=3)=>{
  const pattern=count===4?/^\d{1,4}(?:\.\d{1,4}){3}$/:/^\d{1,4}(?:\.\d{1,4}){2}$/;
  check(typeof value==='string'&&pattern.test(value),field);return value;
 };
 const hash=(value,field)=>{
  check(typeof value==='string'&&/^[0-9a-f]{64}$/.test(value),field);return value;
 };
 const id=version(input.version,'version');
 check(typeof input.revision==='string'&&/^[0-9a-f]{40}$/.test(input.revision),'revision');
 const dependencies=Object.fromEntries(releaseRuntimeKeys.map(key=>[key,hash(input.runtime?.dependencies?.[key],
  'runtime.dependencies.'+key)]));
 const runtime={electron:version(input.runtime.electron,'runtime.electron'),nsis:version(input.runtime.nsis,'runtime.nsis',4),dependencies};
 const known=new Map([
  ['VLSI-Studio-'+id+'-Setup-x64.exe',['windows','x64','nsis']],
  ['VLSI-Studio-'+id+'-Setup-arm64.exe',['windows','arm64','nsis']],
  ['vlsi-studio_'+id+'_amd64.deb',['linux','x64','deb']],
  ['vlsi-studio_'+id+'_arm64.deb',['linux','arm64','deb']],
  ['ICECREM-portable.zip',['portable','any','zip']]
 ]);
 const artifacts=list(input.artifacts,5,5,'artifacts').map((asset,i)=>{
  const field='artifacts['+i+']',identity=known.get(asset?.filename);
  check(!!identity,field+'.filename');known.delete(asset.filename);
  check(asset.platform===identity[0]&&asset.architecture===identity[1]&&asset.kind===identity[2],field+'.kind');
  check(Number.isSafeInteger(asset.size),field+'.size');
  return {filename:asset.filename,platform:asset.platform,architecture:asset.architecture,kind:asset.kind,
   size:number(asset.size,1,1e10,field+'.size'),sha256:hash(asset.sha256,field+'.sha256')};
 });
 if(report)check(report.version===id&&report.revision===input.revision&&report.artifacts===5&&
  typeof report.inspectedArchitectures==='boolean','verification');
 return {format:releaseVerificationFormat,version:id,revision:input.revision,artifacts:5,
  inspectedArchitectures:report?.inspectedArchitectures??false,
  manifest:{format:releaseManifestFormat,version:id,revision:input.revision,runtime,artifacts}};
}

if(typeof module!=='undefined')module.exports={readReleaseManifest};
