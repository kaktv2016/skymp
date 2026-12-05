const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const Module=require('node:module');
const {buildSync}=require('../../../skyrim-rp-launcher/node_modules/esbuild');

const source=path.resolve(__dirname,'../src/services/services/staticFormIdMessages.ts');
const filename=path.join(__dirname,'in-memory-static-formid-messages.cjs');
const compiled=buildSync({entryPoints:[source],bundle:true,write:false,platform:'node',format:'cjs'}).outputFiles[0].text;
const loaded=new Module(filename,module);
loaded.filename=filename;
loaded.paths=module.paths;
loaded._compile(compiled,filename);
const {remapStaticFormIds}=loaded.exports;

const from=0x05000901,to=0x09000901;
const mapping=id=>id===from?to:id;
const entry={baseId:from,enchantmentId:from,poisonId:from,count:from,health:from,soul:2};
const inventory={entries:[entry]};
const appearance={raceId:from,headpartIds:[from],headTextureSetId:from,hairColor:from,skinColor:from,weight:from,presets:[from],tints:[{argb:from,type:from}]};
const equipment={inv:inventory,leftSpell:from,rightSpell:from,voiceSpell:from,instantSpell:from,numChanges:from};

test('CreateActor remaps every typed nested form and preserves scalar data and source bytes',()=>{
  const message={t:33,idx:from,baseId:from,refrId:from,transform:{worldOrCell:from,pos:[from,2,3],rot:[0,0,from]},appearance,equipment,
    props:{inventory,learnedSpells:[from],templateChain:[from],setNodeTextureSet:[{nodeName:'head',textureSetId:from}],health:from,setNodeScale:[{nodeName:'head',scale:from}]},
    customPropsJsonDumps:[{propName:'inventory',propValueJsonDump:JSON.stringify(inventory)},{propName:'customProfile',propValueJsonDump:'{"baseId":83888385}'}]};
  const before=JSON.stringify(message);
  const result=remapStaticFormIds(message,mapping);
  assert.equal(result.baseId,to);
  assert.equal(result.refrId,to);
  assert.equal(result.transform.worldOrCell,to);
  assert.equal(result.idx,from);
  assert.deepEqual(result.transform.pos,[from,2,3]);
  assert.equal(result.appearance.raceId,to);
  assert.deepEqual(result.appearance.headpartIds,[to]);
  assert.equal(result.appearance.headTextureSetId,to);
  assert.equal(result.appearance.hairColor,from);
  assert.deepEqual(result.appearance.presets,[from]);
  assert.equal(result.equipment.inv.entries[0].poisonId,to);
  assert.equal(result.equipment.inv.entries[0].enchantmentId,to);
  assert.equal(result.equipment.inv.entries[0].count,from);
  assert.equal(result.equipment.numChanges,from);
  assert.equal(result.equipment.voiceSpell,to);
  assert.equal(result.props.inventory.entries[0].baseId,to);
  assert.deepEqual(result.props.learnedSpells,[to]);
  assert.deepEqual(result.props.templateChain,[to]);
  assert.equal(result.props.setNodeTextureSet[0].textureSetId,to);
  assert.equal(result.props.setNodeScale[0].scale,from);
  assert.equal(JSON.parse(result.customPropsJsonDumps[0].propValueJsonDump).entries[0].baseId,to);
  assert.equal(result.customPropsJsonDumps[1].propValueJsonDump,message.customPropsJsonDumps[1].propValueJsonDump);
  assert.equal(JSON.stringify(message),before);
});

test('incremental messages, inventory extras and both movement envelopes use the same field contract',()=>{
  const messages=[
    [{t:2,idx:from,data:{worldOrCell:from,speed:from,pos:[from]}},r=>assert.equal(r.data.worldOrCell,to)],
    [{t:4,idx:from,data:appearance},r=>assert.equal(r.data.headTextureSetId,to)],
    [{t:5,idx:from,data:equipment},r=>assert.equal(r.data.inv.entries[0].baseId,to)],
    [{t:6,data:{caster:from,target:from,isSecondActivation:false}},r=>assert.equal(r.data.target,to)],
    [{t:8,...entry,target:from},r=>assert.equal(r.enchantmentId,to)],
    [{t:9,...entry,target:from},r=>assert.equal(r.target,to)],
    [{t:11,baseId:from},r=>assert.equal(r.baseId,to)],
    [{t:13,data:{workbench:from,craftInputObjects:inventory,resultObjectId:from}},r=>assert.equal(r.data.craftInputObjects.entries[0].baseId,to)],
    [{t:14,remoteId:from},r=>assert.equal(r.remoteId,to)],
    [{t:17,data:{aggressor:from,target:from,projectile:from,source:from}},r=>assert.equal(r.data.source,to)],
    [{t:19,baseId:from,count:from},r=>assert.equal(r.count,from)],
    [{t:20,idx:from,worldOrCell:from,pos:[from]},r=>assert.equal(r.worldOrCell,to)],
    [{t:21,target:from},r=>assert.equal(r.target,to)],
    [{t:22,weaponId:from,ammoId:from,power:from},r=>assert.equal(r.ammoId,to)],
    [{t:23,data:{caster:from,target:from,spell:from,castingSource:from,actorAnimationVariables:{integers:[from]}}},r=>assert.equal(r.data.spell,to)],
    [{t:26,target:from},r=>assert.equal(r.target,to)],
    [{t:27,target:from},r=>assert.equal(r.target,to)],
    [{t:28,inventory},r=>assert.equal(r.inventory.entries[0].baseId,to)],
    [{t:31,worldOrCell:from},r=>assert.equal(r.worldOrCell,to)],
  ];
  for(const [message,check] of messages){const before=JSON.stringify(message);check(remapStaticFormIds(message,mapping));assert.equal(JSON.stringify(message),before);}
});

test('property dumps and death envelopes map known fields while preserving unknown extension values',()=>{
  const property={t:7,refrId:from,idx:from,propName:'inventory',dataDump:JSON.stringify(inventory)};
  const result=remapStaticFormIds({t:18,tTeleport:{t:20,worldOrCell:from},tIsDead:property,tChangeValues:{t:16,data:{health:from}}},mapping);
  assert.equal(result.tTeleport.worldOrCell,to);
  assert.equal(result.tIsDead.refrId,to);
  assert.equal(JSON.parse(result.tIsDead.dataDump).entries[0].baseId,to);
  assert.equal(result.tIsDead.idx,from);
  assert.equal(result.tChangeValues.data.health,from);
  const unknown={t:7,refrId:from,propName:'ownerCustomValue',dataDump:' { "baseId" : 83888385 } ',data:{raceId:from}};
  assert.equal(remapStaticFormIds(unknown,mapping).dataDump,unknown.dataDump);
  assert.deepEqual(remapStaticFormIds(unknown,mapping).data,unknown.data);
  assert.throws(()=>remapStaticFormIds({...property,dataDump:'invalid'},mapping));
});

test('typed snippet arguments and known command positions exclude ordinary numbers and opaque return values',()=>{
  const snippet={t:30,selfId:from,snippetIdx:from,arguments:[{type:'Form',formId:from},from,'83888385',null]};
  const result=remapStaticFormIds(snippet,mapping);
  assert.equal(result.selfId,to);
  assert.equal(result.snippetIdx,from);
  assert.equal(result.arguments[0].formId,to);
  assert.equal(result.arguments[1],from);
  assert.equal(result.arguments[3],null);
  assert.deepEqual(remapStaticFormIds({t:12,data:{commandName:'additem',args:[from,from,from]}},mapping).data.args,[to,to,from]);
  assert.deepEqual(remapStaticFormIds({t:12,data:{commandName:'mp',args:[from,'set',from]}},mapping).data.args,[to,'set',from]);
  assert.equal(remapStaticFormIds({t:10,returnValue:from,snippetIdx:from},mapping).returnValue,from);
});

test('opaque and ID-free message types preserve the complete object',()=>{
  for(const t of [1,3,10,15,16,25,29,32,999]){
    const message={t,idx:from,baseId:from,data:{formId:from},contentJsonDump:'{"target":83888385}',argsJsonDumps:['83888385']};
    assert.deepEqual(remapStaticFormIds(message,mapping),message);
  }
  assert.equal(remapStaticFormIds(null,mapping),null);
  assert.equal(remapStaticFormIds(undefined,mapping),undefined);
});

test('animation variable messages map their actor and preserve numeric byte arrays',()=>{
  const variables={booleans:[0,1,from],floats:[from,0,255],integers:[from,1,2]};
  const message={t:24,data:{actorRemoteId:from,actorAnimationVariables:variables}};
  const before=JSON.stringify(message);
  const result=remapStaticFormIds(message,mapping);
  assert.equal(result.data.actorRemoteId,to);
  assert.deepEqual(result.data.actorAnimationVariables,variables);
  assert.equal(JSON.stringify(message),before);
});

test('callback controls zero, dynamic, absent and unsupported IDs, and failures propagate without mutating input',()=>{
  const unchanged={t:33,baseId:0,refrId:0xff000042,props:null,appearance:null,equipment:undefined};
  assert.deepEqual(remapStaticFormIds(unchanged,id=>id),unchanged);
  const original={t:33,baseId:from,appearance:{raceId:from}};
  assert.throws(()=>remapStaticFormIds(original,()=>{throw Error('Unmapped static plugin');}),/Unmapped static plugin/);
  assert.equal(original.baseId,from);
  assert.equal(original.appearance.raceId,from);
});

test('bidirectional maps round-trip a frozen known-property payload and preserve foreign property text',()=>{
  const dump=' { "baseId": 83888385, "count": 83888385 } ';
  const message={t:33,baseId:from,refrId:0xff000042,appearance,equipment,
    props:{learnedSpells:[from,0],templateChain:[from],setNodeTextureSet:[{textureSetId:from,nodeName:'skin'}]},
    customPropsJsonDumps:[{propName:'ownerExtension',propValueJsonDump:dump}]};
  function freeze(value){
    if(value&&typeof value==='object'){
      for(const child of Object.values(value))freeze(child);
      Object.freeze(value);
    }
    return value;
  }
  freeze(message);
  const mapped=remapStaticFormIds(message,mapping);
  assert.equal(mapped.equipment.leftSpell,to);
  const restored=remapStaticFormIds(mapped,id=>id===to?from:id);
  assert.deepEqual(restored,message);
  assert.equal(restored.customPropsJsonDumps[0].propValueJsonDump,dump);
});
