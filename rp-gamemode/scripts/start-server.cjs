const fs=require('node:fs');
const path=require('node:path');
const net=require('node:net');
const {spawnSync}=require('node:child_process');
const {contained,hash,treeManifest}=require('./deployment.cjs');
const {assertServerStopped}=require('./server-stopped.cjs');

function inspectNativeFile(root,filePath){
 contained(root,filePath);
 let st;
 try{st=fs.lstatSync(filePath);}catch(err){if(err&&err.code==='ENOENT')return {present:false,path:filePath};throw err;}
 if(st.isSymbolicLink()||!st.isFile())throw Error('Unsafe native binary/PDB path: '+filePath);
 return {present:true,path:filePath,size:st.size,mtimeIso:st.mtime.toISOString(),sha256:hash(filePath)};
}

function assertSafeDirectoryOrAbsent(root,dirPath){
 contained(root,dirPath);
 let st;
 try{st=fs.lstatSync(dirPath);}catch(err){if(err&&err.code==='ENOENT')return;throw err;}
 if(st.isSymbolicLink()||!st.isDirectory())throw Error('Unsafe native crash dump directory: '+dirPath);
}

function inspectNativeArtifacts(serverDir,root=serverDir){
 return {
  addon:inspectNativeFile(root,path.join(serverDir,'scam_native.node')),
  pdb:inspectNativeFile(root,path.join(serverDir,'scam_native.pdb')),
 };
}

function prepareStartup(root,{nativeDumps=process.env.FROSTVEIL_NATIVE_DUMPS==='1'}={}){
 root=path.resolve(root);
 const server=path.join(root,'build/dist/server'),settings=path.join(server,'server-settings.json'),entry=path.join(server,'dist_back/skymp5-server.js');
 for(const file of [settings,entry])contained(root,file);
 if(!fs.existsSync(entry)||!fs.statSync(entry).isFile())throw Error('Server entry is missing; build or restore the server first');
 const config=JSON.parse(fs.readFileSync(settings,'utf8'));
 if(config.listenHost!=='127.0.0.1'||config.uiListenHost!=='127.0.0.1'||config.offlineMode!==true||config.enableConsoleCommandsForAll!==false||config.port!==7777)throw Error('This command supports the verified Frostveil local test server only');
 if(typeof config.gamemodePath!=='string')throw Error('Missing selected deployment');
 const gamemode=path.resolve(server,config.gamemodePath),name=path.basename(gamemode),directory=path.join(root,'rp-gamemode/deployed');
 if(path.relative(directory,path.dirname(gamemode))!==''||!/^[a-f0-9]{64}\.cjs$/.test(name))throw Error('Unexpected selected deployment path');
 contained(root,gamemode);
 if(hash(gamemode)!==name.slice(0,64))throw Error('Deployed bundle hash mismatch');
 const assets=gamemode.replace(/\.cjs$/,'.assets'),expected=/^\/\/ Frostveil editor assets SHA256: ([a-f0-9]{64})\r?\n/.exec(fs.readFileSync(gamemode,'utf8'))?.[1];
 contained(root,assets);
 if(!expected||treeManifest(assets).sha256!==expected)throw Error('Editor asset bundle hash mismatch');
 const log=path.join(root,'build/rp-audit/server/server-console.log');contained(root,log);
 const nativeDumpsDir=path.join(root,'build/rp-audit/server/native-dumps');assertSafeDirectoryOrAbsent(root,nativeDumpsDir);
 const nativeArtifacts=inspectNativeArtifacts(server,root);
 return {root,server,entry,config,gamemode,log,nativeDumpsEnabled:Boolean(nativeDumps),nativeDumpsDir,nativeArtifacts};
}
const quote=value=>"'"+value.replaceAll("'","''")+"'";
function powershellCommand(plan,node=process.execPath){
 const dumpLine=plan.nativeDumpsEnabled&&plan.nativeDumpsDir
  ?`$env:FROSTVEIL_ISOLATED_NATIVE_DUMPS=${quote(plan.nativeDumpsDir)}\n`
  :`Remove-Item Env:FROSTVEIL_ISOLATED_NATIVE_DUMPS -ErrorAction SilentlyContinue\n`;
 return `$ErrorActionPreference='Stop'
Set-Location -LiteralPath ${quote(plan.server)}
$env:FROSTVEIL_BEACON_PREVIEW='1'
$env:FROSTVEIL_ADMIN_LOCAL='1'
$env:FROSTVEIL_BLUEPRINT_EDITOR='1'
${dumpLine}$global:LASTEXITCODE=1
$ErrorActionPreference='Continue'
& ${quote(node)} ${quote(plan.entry)} 2>&1 | Tee-Object -FilePath ${quote(plan.log)} -Append
exit $LASTEXITCODE
`;}
async function assertAvailable(config){
 await assertServerStopped(config);
 await new Promise((resolve,reject)=>{const server=net.createServer();server.once('error',error=>reject(Error('Editor port 3210 is occupied: '+error.code)));server.listen(3210,'127.0.0.1',()=>server.close(resolve));});
}
async function startServer(root,{guard=assertAvailable,launch=spawnSync,nativeDumps=process.env.FROSTVEIL_NATIVE_DUMPS==='1'}={}){
 const plan=prepareStartup(root,{nativeDumps});await guard(plan.config);
 fs.mkdirSync(path.dirname(plan.log),{recursive:true});
 if(plan.nativeDumpsEnabled){assertSafeDirectoryOrAbsent(plan.root,plan.nativeDumpsDir);fs.mkdirSync(plan.nativeDumpsDir,{recursive:true});}
 const addonTag=plan.nativeArtifacts.addon.present?plan.nativeArtifacts.addon.sha256.slice(0,16):'absent';
 const pdbTag=plan.nativeArtifacts.pdb.present?plan.nativeArtifacts.pdb.sha256.slice(0,16):'absent';
 console.log('Frostveil local server · Ctrl+C to stop\nSelected bundle: '+path.basename(plan.gamemode)+'\nNative addon/PDB: '+addonTag+' / '+pdbTag+'\nNative crash dumps: '+(plan.nativeDumpsEnabled?plan.nativeDumpsDir:'disabled (set FROSTVEIL_NATIVE_DUMPS=1 or --native-dumps)')+'\nConsole log: '+plan.log);
 const result=launch('powershell.exe',['-NoProfile','-Command',powershellCommand(plan)],{cwd:plan.server,stdio:'inherit',windowsHide:false});
 if(result.error)throw result.error;
 return result.status??1;
}
if(require.main===module)(async()=>{
 const args=process.argv.slice(2),root=path.resolve(__dirname,'../..');
 const validFlags=new Set(['--check','--native-dumps']);
 if(args.some(a=>!validFlags.has(a)))throw Error('Usage: server [--check] [--native-dumps]');
 const nativeDumps=args.includes('--native-dumps')||process.env.FROSTVEIL_NATIVE_DUMPS==='1';
 if(args.includes('--check')){const plan=prepareStartup(root,{nativeDumps});console.log(JSON.stringify({verifiedFiles:true,server:plan.server,gamemode:plan.gamemode,log:plan.log,nativeDumpsEnabled:plan.nativeDumpsEnabled,nativeDumpsDir:plan.nativeDumpsDir,nativeArtifacts:plan.nativeArtifacts},null,2));return;}
 process.exitCode=await startServer(root,{nativeDumps});
})().catch(error=>{console.error('Frostveil: '+error.message);process.exitCode=1;});
module.exports={prepareStartup,powershellCommand,startServer,inspectNativeArtifacts};
