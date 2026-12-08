const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),crypto=require('node:crypto');
const {prepareStartup,powershellCommand,startServer,inspectNativeArtifacts}=require('../scripts/start-server.cjs');
const {treeManifest}=require('../scripts/deployment.cjs');
const hash=bytes=>crypto.createHash('sha256').update(bytes).digest('hex');
const readConsoleLog=file=>{const bytes=fs.readFileSync(file);return bytes[0]===0xff&&bytes[1]===0xfe?bytes.subarray(2).toString('utf16le'):bytes.toString('utf8');};
function fixture(t){const root=fs.mkdtempSync(path.join(os.tmpdir(),'frostveil-start-'));t.after(()=>{const actual=fs.realpathSync(root);assert.equal(path.dirname(actual),fs.realpathSync(os.tmpdir()));assert.ok(path.basename(actual).startsWith('frostveil-start-'));fs.rmSync(actual,{recursive:true,force:true});});const server=path.join(root,'build/dist/server');fs.mkdirSync(path.join(server,'dist_back'),{recursive:true});fs.mkdirSync(path.join(root,'rp-gamemode/deployed'),{recursive:true});fs.writeFileSync(path.join(server,'dist_back/skymp5-server.js'),'// isolated server fixture');return {root,server};}
function release(f,text){const assets=path.join(f.root,'assets-fixture');fs.mkdirSync(path.join(assets,'assets'),{recursive:true});fs.writeFileSync(path.join(assets,'index.html'),text);fs.writeFileSync(path.join(assets,'assets/ui.js'),'fixture');fs.writeFileSync(path.join(assets,'assets/ui.css'),'fixture');const body='// Frostveil editor assets SHA256: '+treeManifest(assets).sha256+'\n'+text,bundle=path.join(f.root,'rp-gamemode/deployed',hash(body)+'.cjs');fs.writeFileSync(bundle,body);fs.cpSync(assets,bundle.replace(/\.cjs$/,'.assets'),{recursive:true});fs.writeFileSync(path.join(f.server,'server-settings.json'),JSON.stringify({listenHost:'127.0.0.1',uiListenHost:'127.0.0.1',offlineMode:true,enableConsoleCommandsForAll:false,port:7777,gamemodePath:bundle}));return bundle;}
test('fixed startup entry follows the selected deployment after update and rollback, independent of cwd',t=>{const f=fixture(t),a=release(f,'A');assert.equal(prepareStartup(f.root).gamemode,a);const b=release(f,'B');assert.equal(prepareStartup(f.root).gamemode,b);const cfg=JSON.parse(fs.readFileSync(path.join(f.server,'server-settings.json')));cfg.gamemodePath=a;fs.writeFileSync(path.join(f.server,'server-settings.json'),JSON.stringify(cfg));assert.equal(prepareStartup(f.root).gamemode,a);});
test('refuses corrupted immutable code or assets before launching',t=>{const f=fixture(t),a=release(f,'A');fs.appendFileSync(a,'tampered');assert.throws(()=>prepareStartup(f.root),/bundle hash/i);const b=release(f,'B');fs.appendFileSync(path.join(b.replace(/\.cjs$/,'.assets'),'assets/ui.css'),'tampered');assert.throws(()=>prepareStartup(f.root),/asset.*hash/i);});
test('refuses another environment, outside bundle paths and missing server entry',t=>{const f=fixture(t);release(f,'A');const file=path.join(f.server,'server-settings.json'),cfg=JSON.parse(fs.readFileSync(file));fs.writeFileSync(file,JSON.stringify({...cfg,listenHost:'0.0.0.0'}));assert.throws(()=>prepareStartup(f.root),/local test/i);fs.writeFileSync(file,JSON.stringify({...cfg,gamemodePath:path.join(os.tmpdir(),'other.cjs')}));assert.throws(()=>prepareStartup(f.root),/deployment/i);fs.writeFileSync(file,JSON.stringify(cfg));fs.unlinkSync(path.join(f.server,'dist_back/skymp5-server.js'));assert.throws(()=>prepareStartup(f.root),/entry/i);});
test('startup uses absolute selected paths, existing feature flags, append-only logs and literal PowerShell quoting',t=>{const f=fixture(t);release(f,'A');const plan=prepareStartup(f.root),command=powershellCommand({...plan,server:"C:\\Owner's files\\server"},"C:\\Node's files\\node.exe");assert.match(command,/Owner''s files/);assert.match(command,/Node''s files/);assert.match(command,/FROSTVEIL_ADMIN_LOCAL='1'/);assert.match(command,/FROSTVEIL_BLUEPRINT_EDITOR='1'/);assert.match(command,/FROSTVEIL_BEACON_PREVIEW='1'/);assert.match(command,/Tee-Object.*-Append/);assert.doesNotMatch(command,/deploy-\d|ExecutionPolicy/);});
test('occupied-port guard prevents process creation and log writes',async t=>{const f=fixture(t);release(f,'A');let launched=false;await assert.rejects(startServer(f.root,{guard:async()=>{throw Error('occupied');},launch:()=>{launched=true;}}),/occupied/);assert.equal(launched,false);assert.equal(fs.existsSync(path.join(f.root,'build/rp-audit')),false);});
test('real Windows startup pipeline launches only the isolated fixture with correct cwd, flags and console logging',{skip:process.platform!=='win32'},async t=>{const f=fixture(t);release(f,'A');fs.writeFileSync(path.join(f.server,'dist_back/skymp5-server.js'),`require('node:fs').writeFileSync('observed.json',JSON.stringify({cwd:process.cwd(),flags:[process.env.FROSTVEIL_BEACON_PREVIEW,process.env.FROSTVEIL_ADMIN_LOCAL,process.env.FROSTVEIL_BLUEPRINT_EDITOR]}));console.log('ISOLATED_SERVER_READY');`);const {spawnSync}=require('node:child_process');let native;const code=await startServer(f.root,{guard:async()=>{},launch:(cmd,args,options)=>(native=spawnSync(cmd,args,{...options,stdio:'pipe',windowsHide:true,encoding:'utf8',timeout:10000}))});assert.equal(code,0,native.stderr);const observed=JSON.parse(fs.readFileSync(path.join(f.server,'observed.json')));assert.equal(observed.cwd,f.server);assert.deepEqual(observed.flags,['1','1','1']);assert.match(native.stdout,/ISOLATED_SERVER_READY/);assert.match(readConsoleLog(path.join(f.root,'build/rp-audit/server/server-console.log')),/ISOLATED_SERVER_READY/);});
test('M1A-A3: opt-in native crash dump mode isolates FROSTVEIL_ISOLATED_NATIVE_DUMPS under build/rp-audit and stays off by default',async t=>{
 const f=fixture(t);release(f,'A');
 const defaultPlan=prepareStartup(f.root,{nativeDumps:false});
 assert.equal(defaultPlan.nativeDumpsEnabled,false);
 assert.match(powershellCommand(defaultPlan),/Remove-Item Env:FROSTVEIL_ISOLATED_NATIVE_DUMPS -ErrorAction SilentlyContinue/);
 assert.doesNotMatch(powershellCommand(defaultPlan),/\$env:FROSTVEIL_ISOLATED_NATIVE_DUMPS=/);
 const optInPlan=prepareStartup(f.root,{nativeDumps:true});
 assert.equal(optInPlan.nativeDumpsEnabled,true);
 assert.equal(optInPlan.nativeDumpsDir,path.join(f.root,'build/rp-audit/server/native-dumps'));
 assert.match(powershellCommand(optInPlan),/\$env:FROSTVEIL_ISOLATED_NATIVE_DUMPS='.*native-dumps'/);
 // Inherited FROSTVEIL_ISOLATED_NATIVE_DUMPS must be cleared on real Windows default-off launch
 if(process.platform==='win32'){
  fs.writeFileSync(path.join(f.server,'dist_back/skymp5-server.js'),`require('node:fs').writeFileSync('dump-env.json',JSON.stringify({val:process.env.FROSTVEIL_ISOLATED_NATIVE_DUMPS??null}));`);
  const {spawnSync}=require('node:child_process');
  const codeOff=await startServer(f.root,{nativeDumps:false,guard:async()=>{},launch:(cmd,args,options)=>spawnSync(cmd,args,{...options,env:{...process.env,FROSTVEIL_ISOLATED_NATIVE_DUMPS:'C:\\evil\\outside'},stdio:'pipe',windowsHide:true,encoding:'utf8',timeout:10000})});
  assert.equal(codeOff,0);
  assert.equal(JSON.parse(fs.readFileSync(path.join(f.server,'dump-env.json'),'utf8')).val,null);
 }
 // A regular file masquerading as native-dumps directory must be refused fail-closed
 fs.mkdirSync(path.join(f.root,'build/rp-audit/server'),{recursive:true});
 fs.writeFileSync(optInPlan.nativeDumpsDir,'not-a-dir');
 assert.throws(()=>prepareStartup(f.root,{nativeDumps:true}),/Unsafe native crash dump directory/i);
 fs.rmSync(path.join(f.root,'build/rp-audit'),{recursive:true,force:true});
 // Occupied port guard must still prevent native-dumps directory creation
 await assert.rejects(startServer(f.root,{nativeDumps:true,guard:async()=>{throw Error('occupied');},launch:()=>{throw Error('should not launch');}}),/occupied/);
 assert.equal(fs.existsSync(optInPlan.nativeDumpsDir),false);
 // When guard passes and opted in, native-dumps dir is created inside build/rp-audit
 let receivedCmd='';
 const code=await startServer(f.root,{nativeDumps:true,guard:async()=>{},launch:(_c,args)=>{receivedCmd=args[2];return {status:0};}});
 assert.equal(code,0);
 assert.equal(fs.existsSync(optInPlan.nativeDumpsDir),true);
 assert.match(receivedCmd,/\$env:FROSTVEIL_ISOLATED_NATIVE_DUMPS=/);
});
test('M1A-A3: inspectNativeArtifacts records SHA-256, size, and mtime for scam_native.node & PDB, handles absence, and rejects non-files',t=>{
 const f=fixture(t);release(f,'A');
 const empty=inspectNativeArtifacts(f.server,f.root);
 assert.equal(empty.addon.present,false);
 assert.equal(empty.pdb.present,false);
 const addonBytes=Buffer.from('fake-scam-native-binary-v1');
 const pdbBytes=Buffer.from('fake-scam-native-pdb-v1');
 fs.writeFileSync(path.join(f.server,'scam_native.node'),addonBytes);
 fs.writeFileSync(path.join(f.server,'scam_native.pdb'),pdbBytes);
 const plan=prepareStartup(f.root,{nativeDumps:false});
 assert.equal(plan.nativeArtifacts.addon.present,true);
 assert.equal(plan.nativeArtifacts.addon.sha256,hash(addonBytes));
 assert.equal(plan.nativeArtifacts.addon.size,addonBytes.length);
 assert.match(plan.nativeArtifacts.addon.mtimeIso,/^\d{4}-\d{2}-\d{2}T/);
 assert.equal(plan.nativeArtifacts.pdb.present,true);
 assert.equal(plan.nativeArtifacts.pdb.sha256,hash(pdbBytes));
 assert.equal(plan.nativeArtifacts.pdb.size,pdbBytes.length);
 // Non-file (directory masquerading as scam_native.pdb) must be refused fail-closed
 fs.unlinkSync(path.join(f.server,'scam_native.pdb'));
 fs.mkdirSync(path.join(f.server,'scam_native.pdb'));
 assert.throws(()=>prepareStartup(f.root,{nativeDumps:false}),/Unsafe native binary\/PDB/i);
});
