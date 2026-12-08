import {randomUUID,createHash} from 'node:crypto';
import {EconomyJournal} from '../economy/journal';
import type {SkyMpAdapter, TransformLocation} from '../../engine/adapter';
import type {ActorId} from '../../engine/ids';
import type {CommandResult} from '../../core/command-registry';
import type {NpcTemplateCatalog,TemplateAssignment} from './template-catalog';
import {STUDIO_CUSTOM_TEMPLATE,isStudioTemplateId,resolveStudioTemplate,listStudioTemplates,studioTemplateSpec} from './vanilla-templates';
import {AnimationProfile,RESET_ANIMATION_EVENT,findAnimation,validateAnimationProfile} from './animation-catalog';
import {AppearanceData,AppearanceProfile,sanitizeAppearanceData,validateAppearanceProfile} from './appearance-validation';
import {EquipmentEntry,EquipmentProfile,validateEquipmentProfile} from './item-catalog';

const KEY='7'.repeat(64), TAG='private.frostveil.npc', LABEL='frostveilNpcName', POSE='frostveilNpcPose', EQUIP='frostveilNpcEquipment';
const appearanceKey=(id:string,hash:string)=>createHash('sha256').update('frostveil:npc-appearance:'+id+':'+hash).digest('hex');
const sha256Hex=(value:unknown)=>createHash('sha256').update(JSON.stringify(value)).digest('hex');

export const MAX_NPCS=256;
export const npcHints=['help','studio','list','create clerk','select','info','rename','move here','rotate','disable','enable','delete','restore','movement stationary','combat passive','combat enabled'];
export interface NpcPolicy {version:1;movement:'STATIONARY';combat:'PASSIVE_PROTECTED'|'COMBAT_ENABLED';}

/** Compact on-disk pointer stored in the main NPC registry so 256 custom NPCs never bloat KEY. */
interface StoredAppearanceRef {
 version:1;
 source:'admin-clone'|'preset';
 presetId?:string;
 refHash:string;
}

export interface Definition {
 id:string;
 template:string;
 name:string;
 location:TransformLocation;
 enabled:boolean;
 deleted:boolean;
 formId:number|null;
 appearanceProfile:AppearanceProfile|null;
 equipmentProfile:EquipmentProfile|null;
 dialogueProfile:null;
 animationProfile?:AnimationProfile|null;
 templateAssignment?:TemplateAssignment;
 revision?:number;
 fixture?:{isolationId:string;key:string};
 policy?:NpcPolicy;
}

const policyOf=(d:Definition):NpcPolicy=>d.policy??{version:1,movement:'STATIONARY',combat:'PASSIVE_PROTECTED'};
export interface NpcOptions {catalog?:Pick<NpcTemplateCatalog,'resolve'|'list'>;development?:{isolationId:string;templates:readonly string[];verifyIsolated:()=>boolean;verifySession?:(actor:ActorId)=>boolean;canStream?:()=>boolean;qualifiedIdentity?:boolean};}
export interface NativeNpcApi {
 place(base:number):number;
 createActor?(formId:number,pos:[number,number,number],angleZ:number,cellOrWorld:number,userProfileId?:number):number;
 get(id:number,key:string):unknown;
 set(id:number,key:string,value:unknown):void;
 setEnabled(id:number,value:boolean):void;
 lookupEspmRecordById(id:number):{record?:{type:string;editorId?:string;fields?:readonly {type:string;data:Uint8Array}[]}};
 getIdFromDesc?(desc:string):number;
 getDescFromId?(id:number):string;
 makeProperty(name:string,options:unknown):void;
}

/** Neighbor updates run in FormView's update context, after vanilla movement.
 * Only registered stationary NPCs receive this property. No native wrappers
 * or asynchronous work survive the current update or cell transition. */
function updateNpcPose(ctx:any){
 const p=ctx.value,r=ctx.refr,sp=ctx.sp;
 if(!p||!r||r.isDeleted()||!r.is3DLoaded())return;
 const actor=sp.Actor.from(r);if(!actor)return;
 const passive=p.policy?.combat!=='COMBAT_ENABLED',protectionKey=r.getFormID()+':'+passive;
 if(ctx.state.npcProtectionKey!==protectionKey){
  ctx.state.npcProtectionKey=protectionKey; // Bound a failed native attempt too.
  try{
  if(ctx.state.npcProtectionActor!==r.getFormID()){ctx.state.npcProtectionActor=r.getFormID();ctx.state.npcOriginalGhost=actor.isGhost();}
  actor.setGhost(passive?true:ctx.state.npcOriginalGhost===true);
  // One transition cleanup for pre-existing aggro; never a per-update combat reset.
  if(passive){actor.stopCombat();actor.stopCombatAlarm();}
  }catch(error){ctx.state.npcProtectionError=String(error);if(typeof sp.printConsole==='function')sp.printConsole('[Frostveil NPC] protection native call failed: '+String(error));}
 }
 const parts=p.cell.split(':');
 const target=sp.Game.getFormFromFile(parseInt(parts[0],16),parts[1]);
 if(!target)return;
 const cell=sp.Cell.from(target),world=sp.WorldSpace.from(target);
 if(!cell&&!world)return;
 const worldId=target.getFormID();
 const current=world?r.getWorldSpace():r.getParentCell();
 // Do not move a streamed actor across cells here; the server owns streaming.
 if(!current||current.getFormID()!==worldId)return;
 const id=r.getFormID();
 const freshPose=ctx.state.npcPoseActor!==id;
 if(freshPose){actor.enableAI(true);actor.setDontMove(true);ctx.state.npcPoseActor=id;}
 actor.clearKeepOffsetFromActor();
 const anchor=p.cell+'|'+p.pos.join(',')+'|'+p.rot.join(',');
 const anchorChanged=ctx.state.npcPoseAnchor!==anchor;
 ctx.state.npcPoseAnchor=anchor;
 const anim=p.anim;
 const hasActiveAnim=!!(anim&&typeof anim.id==='string'&&anim.id!=='default'&&typeof anim.event==='string');
 const actual=[r.getPositionX(),r.getPositionY(),r.getPositionZ()],pitch=r.getAngleX(),roll=r.getAngleY(),nativeYaw=r.getAngleZ();
 if(![...actual,pitch,roll,nativeYaw].every(Number.isFinite))return;
 const horizontal=Math.hypot(actual[0]-p.pos[0],actual[1]-p.pos[1]),vertical=Math.abs(actual[2]-p.pos[2]),yaw=Math.abs(((nativeYaw-p.rot[2]+540)%360)-180);
 // Authored position/yaw are authoritative; native pitch/roll are presentation,
 // not evidence of travel. During an active idle animation, allow natural torso/root
 // sway without snapping yaw every frame, while enforcing explicit admin transforms
 // and strict standing bounds when idle is 'default'.
 const positionOutside=hasActiveAnim?(horizontal>24||vertical>64):(horizontal>2||vertical>64);
 const yawOutside=hasActiveAnim?((freshPose||anchorChanged)&&yaw>1):(yaw>1);
 const corrected=positionOutside||yawOutside,reason=positionOutside?(yawOutside?'POSITION_AND_YAW':'POSITION'):(yawOutside?'YAW':'IN_BOUNDS');
 // Keep ctx._model.movement ALWAYS intact (FormView requires it for cell transitions & appearance respawns).
 // When actively playing an idle inside safe bounds, feed observed pos/rot so FormView's 2-second
 // applyMovement sees zero delta and never jolts the idle, while updateNpcPose still guards p.pos/p.rot.
 const movement=ctx._model?.movement;
 if(movement){
  const smoothIdle=hasActiveAnim&&!freshPose&&!anchorChanged&&!corrected;
  Object.assign(movement,{
   pos:smoothIdle?actual.slice():p.pos.slice(),
   rot:smoothIdle?[pitch,roll,nativeYaw]:p.rot.slice(),
   worldOrCell:worldId,runMode:'Standing',direction:0,speed:0,isInJumpState:false,lookAt:undefined,
  });
 }
 if(freshPose||ctx.state.npcTranslationAnchor!==anchor||corrected){ctx.state.npcTranslationAnchor=anchor;try{r.stopTranslation();}catch(error){if(typeof sp.printConsole==='function')sp.printConsole('[Frostveil NPC] stopTranslation failed ref='+id+': '+String(error));}}
 if(corrected){
  ctx.state.npcPoseCorrections=(ctx.state.npcPoseCorrections??0)+1;
  const destination=positionOutside?p.pos:actual;
  sp.TESModPlatform.moveRefrToPosition(r,cell,world,destination[0],destination[1],destination[2],pitch*Math.PI/180,roll*Math.PI/180,p.rot[2]*Math.PI/180);
 }
 // Server-allowlisted NPC animation / pose trigger (preview & persistent idle).
 // Routes through FormView's ctx._model.animation -> applyAnimation() so SkyMP's
 // 0xff idle hook (allowedIdles) whitelists and plays Idle* events reliably.
 // Triple-reset (OffsetStop + IdleStop + IdleForceDefaultState) cleanly exits both
 // Offset* poses (e.g. OffsetArmsCrossedStart) and looping Idle*Enter/Start states
 // so an NPC never gets frozen when switching or resetting animations.
 if(anim&&typeof anim.event==='string'&&typeof anim.id==='string'){
  const animKey=id+':'+anim.id+':'+anim.nonce;
  if(ctx.state.npcAnimKey!==animKey){
   const nowAnim=Date.now();
   const prevAnimId=typeof ctx.state.npcLastAnimId==='string'?ctx.state.npcLastAnimId:'';
   const sendReset=()=>{
    try{
     if(sp.Debug&&typeof sp.Debug.sendAnimationEvent==='function'){
      sp.Debug.sendAnimationEvent(actor,'OffsetStop');
      sp.Debug.sendAnimationEvent(actor,'IdleStop');
     }
    }catch{}
    if(ctx._model&&typeof ctx._model==='object'){
     const seq=(ctx.state.npcAnimSeq||0)+1;
     ctx.state.npcAnimSeq=seq;
     ctx._model.animation={animEventName:'IdleForceDefaultState',numChanges:seq+100000};
    }else if(sp.Debug&&typeof sp.Debug.sendAnimationEvent==='function'){
     sp.Debug.sendAnimationEvent(actor,'IdleForceDefaultState');
    }
   };
   if(freshPose){
    ctx.state.npcAnimPendingAt=nowAnim+950;
   }else if(anim.id==='default'){
    ctx.state.npcAnimKey=animKey;
    ctx.state.npcLastAnimId='default';
    ctx.state.npcAnimPendingAt=0;
    try{sendReset();}catch(error){ctx.state.npcAnimError=String(error);}
   }else if(prevAnimId&&prevAnimId!=='default'&&prevAnimId!==anim.id&&ctx.state.npcAnimResetKey!==animKey){
    ctx.state.npcAnimResetKey=animKey;
    ctx.state.npcAnimPendingAt=nowAnim+260;
    try{sendReset();}catch{}
   }else if(!ctx.state.npcAnimPendingAt||nowAnim>=ctx.state.npcAnimPendingAt){
    ctx.state.npcAnimKey=animKey;
    ctx.state.npcLastAnimId=anim.id;
    ctx.state.npcAnimPendingAt=0;
    try{
     if(ctx._model&&typeof ctx._model==='object'){
      const seq=(ctx.state.npcAnimSeq||0)+1;
      ctx.state.npcAnimSeq=seq;
      ctx._model.animation={animEventName:anim.event,numChanges:seq+100000};
     }else if(sp.Debug&&typeof sp.Debug.sendAnimationEvent==='function'){
      sp.Debug.sendAnimationEvent(actor,anim.event);
     }
    }catch(error){
     ctx.state.npcAnimError=String(error);
     if(typeof sp.printConsole==='function')sp.printConsole('[Frostveil NPC] anim event failed: '+String(error));
    }
   }
  }
 }
 // Bounded read-only measurements for the isolated owner test; no event/console
 // interface and no native wrappers retained between updates.
 const settings=sp.settings?.['skymp5-client'];
 if(settings?.['server-ip']==='127.0.0.1'&&settings?.['server-port']===17777&&typeof sp.writeLogs==='function'){
  const now=Date.now();
  if(freshPose||ctx.state.npcPoseDiagnosticAnchor!==anchor){ctx.state.npcPoseDiagnosticAnchor=anchor;ctx.state.npcPoseDiagnosticCount=0;ctx.state.npcPoseDiagnosticNext=0;ctx.state.npcPoseDiagnosticStart=now;ctx.state.npcPoseDiagnosticPrevious=null;ctx.state.npcPoseDiagnosticStableSince=now;}
  if(ctx.state.npcPoseDiagnosticCount<20&&now>=ctx.state.npcPoseDiagnosticNext){
   const previous=ctx.state.npcPoseDiagnosticPrevious;
   if(corrected||!previous||Math.hypot(...actual.map((v:number,i:number)=>v-previous[i]))>0.25)ctx.state.npcPoseDiagnosticStableSince=now;
   const outcome=corrected?'CORRECTING':(previous&&now-ctx.state.npcPoseDiagnosticStableSince>=1000?'STABLE_IN_BOUNDS':'SETTLING_IN_BOUNDS');
   ctx.state.npcPoseDiagnosticPrevious=actual.slice();ctx.state.npcPoseDiagnosticCount++;ctx.state.npcPoseDiagnosticNext=now+500;
   try{sp.writeLogs('rpNpcPose',JSON.stringify({atMs:now,elapsedMs:now-ctx.state.npcPoseDiagnosticStart,ref:id,target:p.pos,actual,horizontal,vertical,yaw,pitch,roll,reason,outcome,corrected,corrections:ctx.state.npcPoseCorrections??0,hostedByOther:ctx._model.isHostedByOther===true,speed:r.getAnimationVariableFloat('SpeedSampled'),damped:r.getAnimationVariableFloat('SpeedDamped'),moveState:r.getAnimationVariableBool('bInMoveState')}));}catch{}
  }
 }
}

/** Neighbor equipment updater: applies visual outfit overrides cleanly on all streaming clients,
 * refreshes 3D NiNodes, and performs bounded post-spawn self-heal checks after reconnect/appearance load. */
function updateNpcEquipment(ctx:any){
 const p=ctx.value,r=ctx.refr,sp=ctx.sp;
 if(!p||!r||r.isDeleted()||!r.is3DLoaded())return;
 const actor=sp.Actor.from(r);if(!actor)return;
 // Prevent FormView's delayed vanilla model.equipment pass from overwriting active Studio outfits or forced strips.
 if((p.clear!==true||p.forceStrip===true)&&ctx._model&&ctx._model.equipment){
  ctx._model.equipment=undefined;
 }
 const id=r.getFormID();
 const now=Date.now();
 if(ctx.state.npcEquipActor!==id){
  ctx.state.npcEquipActor=id;
  ctx.state.npcEquipSpawnAt=now;
  ctx.state.npcEquipKey='';
  ctx.state.npcEquipAppliedOverride=false;
  ctx.state.npcEquipAppliedAt=0;
  ctx.state.npcEquipVerifyStep=0;
 }
 const badMenuOpen=!!(sp.Ui&&typeof sp.Ui.isMenuOpen==='function'&&(sp.Ui.isMenuOpen('InventoryMenu')||sp.Ui.isMenuOpen('FavoritesMenu')||sp.Ui.isMenuOpen('MagicMenu')||sp.Ui.isMenuOpen('ContainerMenu')||sp.Ui.isMenuOpen('Crafting Menu')));
 const resolveItems=()=>{
  const entries:any[]=[];
  const forms:any[]=[];
  const items=Array.isArray(p.items)?p.items:[];
  for(let i=0;i<items.length;i++){
   const item=items[i];
   if(!item||typeof item.desc!=='string')continue;
   const parts=item.desc.split(':');
   if(parts.length!==2)continue;
   const form=sp.Game.getFormFromFile(parseInt(parts[0],16),parts[1]);
   if(!form)continue;
   const entry:any={baseId:form.getFormID(),count:1};
   if(item.wornLeft)entry.wornLeft=true;else entry.worn=true;
   entries.push(entry);
   forms.push(form);
  }
  return {entries,forms};
 };
 const applyItems=(entries:any[])=>{
  actor.removeAllItems(null,false,true);
  actor.unequipAll();
  actor.removeAllItems(null,false,true);
  if(entries.length>0&&typeof sp.setInventory==='function'){
   sp.setInventory(id,{entries});
  }
  if(typeof actor.queueNiNodeUpdate==='function'){
   try{actor.queueNiNodeUpdate();}catch{}
  }
 };
 const targetKey=id+':'+(p.clear?(p.forceStrip?'strip':'clear'):'eq')+':'+p.revision;
 if(ctx.state.npcEquipKey===targetKey){
  // Bounded post-spawn verification: heals outfit if SpawnProcess, applyAppearance NiNode rebuild,
  // or a delayed hoster change knocked items off after reconnect (at +1.8s and +4.2s, max 2 checks).
  if(p.clear!==true&&Array.isArray(p.items)&&p.items.length>0&&!badMenuOpen&&typeof actor.isEquipped==='function'){
   const step=ctx.state.npcEquipVerifyStep||0;
   const elapsed=now-(ctx.state.npcEquipAppliedAt||0);
   if((step===0&&elapsed>=1800)||(step===1&&elapsed>=4200)){
    ctx.state.npcEquipVerifyStep=step+1;
    try{
     const {entries,forms}=resolveItems();
     const missing=forms.some((f:any)=>!actor.isEquipped(f));
     if(missing&&entries.length>0){
      applyItems(entries);
      ctx.state.npcAnimKey='';
      ctx.state.npcAnimPendingAt=now+250;
     }
    }catch{}
   }
  }
  return;
 }
 // If a newly streaming player sees a vanilla clear marker on an NPC that never had an override
 // applied in this view, skip stripping so vanilla base OTFT stays intact.
 if(p.clear===true&&p.forceStrip!==true&&!ctx.state.npcEquipAppliedOverride){
  ctx.state.npcEquipKey=targetKey;
  return;
 }
 // Wait briefly after fresh spawn so vanilla FormView initial equipment pass completes first.
 if(now-(ctx.state.npcEquipSpawnAt||0)<600)return;
 // Avoid SkyMP HUD disappearance bug when player has inventory/magic menus open.
 if(badMenuOpen)return;
 ctx.state.npcEquipKey=targetKey;
 try{
  if(p.clear===true){
   ctx.state.npcEquipAppliedOverride=p.forceStrip===true;
   ctx.state.npcEquipAppliedAt=now;
   ctx.state.npcEquipVerifyStep=2;
   if(p.vanilla===true&&p.forceStrip!==true&&typeof actor.resetInventory==='function'){
    actor.resetInventory();
    if(typeof actor.queueNiNodeUpdate==='function'){try{actor.queueNiNodeUpdate();}catch{}}
   }else{
    applyItems([]);
   }
  }else{
   ctx.state.npcEquipAppliedOverride=true;
   ctx.state.npcEquipAppliedAt=now;
   ctx.state.npcEquipVerifyStep=0;
   const {entries}=resolveItems();
   applyItems(entries);
  }
  // Re-trigger persistent pose after equipment swap so idle animations stay active.
  ctx.state.npcAnimKey='';
  ctx.state.npcAnimPendingAt=now+250;
 }catch(error){
  ctx.state.npcEquipError=String(error);
  if(typeof sp.printConsole==='function')sp.printConsole('[Frostveil NPC] equipment apply failed: '+String(error));
 }
}

function upright(location:TransformLocation):TransformLocation{return {...location,rot:[0,0,((location.rot[2]%360)+360)%360]};}

function validNpcName(name:unknown):name is string{
 return typeof name==='string'&&!!name.trim()&&[...name].length<=64&&!/[\x00-\x1f\x7f-\x9f]/.test(name);
}

function isStoredAppearanceRef(value:unknown):value is StoredAppearanceRef{
 if(!value||typeof value!=='object'||Array.isArray(value))return false;
 const v=value as Record<string,unknown>;
 return typeof v.refHash==='string'&&v.appearance===undefined;
}

function validateStoredAppearanceRef(value:unknown):StoredAppearanceRef{
 if(!value||typeof value!=='object'||Array.isArray(value))throw Error('Invalid NPC appearance reference');
 const obj=value as Record<string,unknown>;
 const keys=Object.keys(obj).filter(k=>k!=='presetId').sort().join(',');
 if(keys!=='refHash,source,version'||obj.version!==1||(obj.source!=='admin-clone'&&obj.source!=='preset')||typeof obj.refHash!=='string'||!/^[a-f0-9]{64}$/.test(obj.refHash))throw Error('Invalid NPC appearance reference');
 if(obj.presetId!==undefined&&(typeof obj.presetId!=='string'||!/^[a-f0-9-]{8,64}$/.test(obj.presetId)))throw Error('Invalid NPC appearance presetId');
 return {version:1,source:obj.source,...(obj.presetId!==undefined?{presetId:obj.presetId}:{}),refHash:obj.refHash};
}

function validate(value:unknown,hydrateAppearance?:(id:string,ref:StoredAppearanceRef)=>AppearanceProfile):Definition[]{
 if(!Array.isArray(value)||value.length>MAX_NPCS)throw Error('Invalid NPC registry');
 const ids=new Set<string>(),forms=new Set<number>();
 const result:Definition[]=[];
 for(const raw of value){
  if(!raw||typeof raw!=='object')throw Error('Invalid NPC definition');
  const d=structuredClone(raw) as any;
  const extra=['templateAssignment','revision','fixture','policy','animationProfile'].filter(k=>Object.prototype.hasOwnProperty.call(d,k));
  if(d.policy!==undefined&&(!d.policy||Object.keys(d.policy).sort().join(',')!=='combat,movement,version'||d.policy.version!==1||d.policy.movement!=='STATIONARY'||!['PASSIVE_PROTECTED','COMBAT_ENABLED'].includes(d.policy.combat)))throw Error('Invalid NPC policy');
  if(Object.keys(d).filter(k=>!extra.includes(k)).sort().join(',')!=='appearanceProfile,deleted,dialogueProfile,enabled,equipmentProfile,formId,id,location,name,template'||!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(d.id)||ids.has(d.id)||typeof d.template!=='string'||!/^[a-z][a-z0-9-]{0,47}$/.test(d.template)||!validNpcName(d.name)||typeof d.enabled!=='boolean'||typeof d.deleted!=='boolean'||!d.location||typeof d.location.cell!=='string'||d.location.cell.length>128||!/^([a-f0-9]+):[^:]+\.(esm|esp|esl)$/i.test(d.location.cell)||![d.location.pos,d.location.rot].every(a=>Array.isArray(a)&&a.length===3&&a.every((n:unknown)=>typeof n==='number'&&Number.isFinite(n)&&Math.abs(n)<1e7))||d.dialogueProfile!==null||!(d.formId===null||(Number.isInteger(d.formId)&&d.formId>=0xff000000&&d.formId<=0xffffffff&&!forms.has(d.formId))))throw Error('Invalid NPC definition');
  if(d.appearanceProfile!==null){
   if(isStoredAppearanceRef(d.appearanceProfile)){
    const ref=validateStoredAppearanceRef(d.appearanceProfile);
    if(!hydrateAppearance)throw Error('Appearance reference cannot be hydrated');
    d.appearanceProfile=hydrateAppearance(d.id,ref);
   }else{
    d.appearanceProfile=validateAppearanceProfile(d.appearanceProfile);
   }
  }
  validateEquipmentProfile(d.equipmentProfile);
  if(d.animationProfile!==undefined)validateAnimationProfile(d.animationProfile);
  if(d.template==='clerk'){
   if(extra.some(k=>k==='templateAssignment'||k==='fixture'))throw Error('Legacy Clerk cannot be reassigned');
   if(d.appearanceProfile!==null)throw Error('Legacy Clerk cannot override base appearance');
  }else if(isStudioTemplateId(d.template)){
   if(extra.some(k=>k==='templateAssignment'||k==='fixture'))throw Error('Studio template cannot have development assignment');
   if(d.template!==STUDIO_CUSTOM_TEMPLATE&&d.appearanceProfile!==null)throw Error('Vanilla studio template cannot override base appearance');
   if(d.revision!==undefined&&(!Number.isSafeInteger(d.revision)||d.revision<1))throw Error('Invalid studio NPC revision');
  }else{
   const a=d.templateAssignment;
   if(!a||Object.keys(a).sort().join(',')!=='assetManifestRevision,base,catalogHash,catalogId,catalogVersion'||!Number.isSafeInteger(a.catalogVersion)||a.catalogVersion<1||!Number.isSafeInteger(d.revision)||d.revision<1||!['catalogId','assetManifestRevision'].every(k=>typeof a[k]==='string'&&/^[a-z][a-z0-9-]{0,47}$/.test(a[k]))||!/^[a-f0-9]{64}$/.test(a.catalogHash)||!/^[a-f0-9]{1,6}:[A-Za-z0-9][A-Za-z0-9 _.-]*\.esp$/.test(a.base)||a.base.includes('..'))throw Error('Invalid template assignment');
   if(extra.includes('fixture')&&(!d.fixture||d.fixture.key!==d.template||Object.keys(d.fixture).sort().join(',')!=='isolationId,key'||!['isolationId','key'].every(k=>typeof d.fixture[k]==='string'&&/^[a-z][a-z0-9-]{0,47}$/.test(d.fixture[k]))))throw Error('Invalid fixture identity');
  }
  ids.add(d.id);if(d.formId!==null)forms.add(d.formId);
  result.push(d as Definition);
 }
 return result;
}

/** Uses the existing checksummed, fsynced journal in a separate NPC directory.
 * Interrupted provisioning fails closed rather than creating a second actor. */
export class NpcService {
 private definitions:Definition[]=[];
 private selections=new Map<ActorId,{guid:string;id:string;revision?:number}>();
 private appearanceHashes=new Map<string,string>();
 private changeListeners=new Set<(npc?:Definition)=>void>();
 private journal:EconomyJournal;
 private ready=false;
 private animPreviewNonce=1;
 private equipRevCounter=1;
 constructor(private native:NativeNpcApi,private adapter:SkyMpAdapter,directory:string,private allowed:(actor:ActorId)=>boolean,private log:(text:string)=>void,private options:NpcOptions={}){this.journal=new EconomyJournal(directory,undefined,undefined,512*1024,64*1024*1024);}

 /** Subscribe to any NPC state mutation (from GUI Studio OR /npc chat commands). */
 onChange(listener:(npc?:Definition)=>void):()=>void{
  this.changeListeners.add(listener);
  return ()=>{this.changeListeners.delete(listener);};
 }
 private emitChange(npc?:Definition){
  for(const fn of [...this.changeListeners]){try{fn(npc?structuredClone(npc):undefined);}catch{}}
 }
 /** Only the original primary non-fixture Courier Guild Clerk is protected as Legacy. */
 private isPrimaryLegacy(d:Definition):boolean{
  if(d.template!=='clerk'||d.fixture)return false;
  const first=this.definitions.find(v=>v.template==='clerk'&&!v.fixture);
  return first?.id===d.id;
 }
 /** Keep server-side native inventory synced for studio-custom (0x7) actors so C++ EnsureBaseContainerAdded
  * never spawns Skyrim's default starter Iron/Viking armor and reconnects always receive the saved outfit. */
 private syncNativeInventory(d:Definition){
  if(d.template!==STUDIO_CUSTOM_TEMPLATE||d.formId===null)return;
  const entries:Array<{baseId:number;count:number;worn?:boolean;wornLeft?:boolean}>=[];
  if(d.equipmentProfile&&d.equipmentProfile.items.length>0){
   for(const item of d.equipmentProfile.items){
    let baseId=0;
    if(typeof this.native.getIdFromDesc==='function'){
     try{const resolved=this.native.getIdFromDesc(item.desc);if(Number.isInteger(resolved)&&resolved>0)baseId=resolved;}catch{continue;}
    }else{
     baseId=parseInt(item.desc.split(':')[0]!,16);
    }
    if(!Number.isInteger(baseId)||baseId<=0)continue;
    entries.push({baseId,count:1,...(item.wornLeft?{wornLeft:true}:{worn:true})});
   }
  }
  try{this.native.set(d.formId,'inventory',{entries});}catch{}
 }

 private hydrateAppearance=(id:string,ref:StoredAppearanceRef):AppearanceProfile=>{
  const raw=this.journal.peek(appearanceKey(id,ref.refHash));
  if(!raw)throw Error('Missing stored NPC appearance blob: '+id);
  const data=sanitizeAppearanceData(raw);
  if(sha256Hex(data)!==ref.refHash)throw Error('NPC appearance integrity mismatch: '+id);
  this.appearanceHashes.set(id,ref.refHash);
  return {version:1,source:ref.source,...(ref.presetId!==undefined?{presetId:ref.presetId}:{}),appearance:data};
 };

 start(){try{
  for(const name of ['place','get','set','setEnabled','lookupEspmRecordById','makeProperty'] as const)if(typeof this.native[name]!=='function')throw Error('NPC API missing: '+name);
  if(this.native.lookupEspmRecordById(0x39f83).record?.type!=='NPC_')throw Error('Clerk template is not NPC_');
  // PartOne requires owner visibility for any neighbor payload/updater.
  // Owner updater remains empty; these properties belong only to NPC actors.
  this.native.makeProperty(LABEL,{isVisibleByOwner:true,isVisibleByNeighbors:true,updateOwner:'',updateNeighbor:'if(ctx.refr && !ctx.refr.isDeleted() && typeof ctx.value === "string" && ctx.state.lastNpcName !== ctx.value){ if(ctx.refr.setDisplayName(ctx.value,true)) ctx.state.lastNpcName=ctx.value; }'});
  this.native.makeProperty(POSE,{isVisibleByOwner:true,isVisibleByNeighbors:true,updateOwner:'',updateNeighbor:'('+updateNpcPose.toString()+')(ctx);'});
  this.native.makeProperty(EQUIP,{isVisibleByOwner:true,isVisibleByNeighbors:true,updateOwner:'',updateNeighbor:'('+updateNpcEquipment.toString()+')(ctx);'});
  if(this.options.development?.qualifiedIdentity)this.native.makeProperty('frostveilNpcQualifiedBase',{isVisibleByOwner:true,isVisibleByNeighbors:true,updateOwner:'',updateNeighbor:''});
  this.appearanceHashes.clear();
  this.definitions=validate(this.journal.read(KEY)??[],this.hydrateAppearance);
  let maxAnimNonce=Date.now();
  let maxEquipRev=1;
  for(const d of this.definitions){
   if(d.animationProfile&&d.animationProfile.nonce>=maxAnimNonce)maxAnimNonce=d.animationProfile.nonce+1;
   if(d.equipmentProfile&&d.equipmentProfile.revision>=maxEquipRev)maxEquipRev=d.equipmentProfile.revision+1;
  }
  this.animPreviewNonce=maxAnimNonce;
  this.equipRevCounter=maxEquipRev;
  for(const d of this.definitions){
   if(d.formId===null)throw Error('Interrupted NPC provisioning: '+d.id);
   this.verify(d);
   this.apply(d);
  }
  this.ready=true;this.log('[rp-npc] ready definitions='+this.definitions.length);
 }catch(e){this.ready=false;this.log('[rp-npc] unavailable; existing data preserved: '+String(e));}}

 lookup(id:number|string){if(!this.ready)return undefined;const d=this.definitions.find(v=>typeof id==='number'?v.formId===id:v.id===id);if(!d)return undefined;this.verify(d);return structuredClone(d);}
 listRegistered(){
  if(!this.ready)return [];
  return this.definitions.filter(d=>d.enabled&&!d.deleted).map(d=>{
   this.verify(d);
   return {
    id:d.id,
    name:d.name,
    enabled:d.enabled,
    deleted:d.deleted,
    template:d.template,
    isLegacy:this.isPrimaryLegacy(d),
    supportsAppearance:d.template===STUDIO_CUSTOM_TEMPLATE,
    equipmentCount:d.equipmentProfile?.items.length??0,
    animationId:d.animationProfile?.id??'default',
   };
  });
 }
 listAllForStudio(actor:ActorId){
  this.requireStudioAdmin(actor);
  return this.definitions.map(d=>{
   this.verify(d);
   return {
    id:d.id,
    formId:d.formId,
    template:d.template,
    name:d.name,
    location:structuredClone(d.location),
    enabled:d.enabled,
    deleted:d.deleted,
    policy:policyOf(d),
    isLegacy:this.isPrimaryLegacy(d),
    supportsAppearance:d.template===STUDIO_CUSTOM_TEMPLATE,
    hasAppearance:d.appearanceProfile!==null,
    appearanceHash:d.appearanceProfile?sha256Hex({...d.appearanceProfile.appearance,name:''}):null,
    appearanceSummary:d.appearanceProfile?{
     source:d.appearanceProfile.source,
     presetId:d.appearanceProfile.presetId??null,
     isFemale:d.appearanceProfile.appearance.isFemale,
     raceId:d.appearanceProfile.appearance.raceId,
     weight:d.appearanceProfile.appearance.weight,
     skinColor:d.appearanceProfile.appearance.skinColor,
     hairColor:d.appearanceProfile.appearance.hairColor,
    }:null,
    equipment:d.equipmentProfile?structuredClone(d.equipmentProfile):null,
    animation:d.animationProfile?structuredClone(d.animationProfile):null,
    revision:d.revision??1,
   };
  });
 }
 /** Return all active/saved studio-custom definitions for background portrait warm-up. */
 listCustomAppearanceDefinitions():Definition[]{
  if(!this.ready)return [];
  return this.definitions.filter(d=>d.template===STUDIO_CUSTOM_TEMPLATE&&d.appearanceProfile!==null).map(d=>structuredClone(d));
 }
 listStudioTemplates(){return listStudioTemplates(this.native);}
 resolveCrosshairNpc(actor:ActorId,targetFormId:number){
  this.requireStudioAdmin(actor);
  if(!Number.isSafeInteger(targetFormId))return null;
  const found=this.definitions.find(d=>d.formId===targetFormId);
  if(!found)return null;
  this.verify(found);
  return found.id;
 }

 hints(){return [...npcHints,...(this.options.catalog?['templates',...this.options.catalog.list().map(t=>'create '+t.id)]:[]),...(this.options.development?['fixture create','fixture list','fixture cleanup']:[])];}
 stop(){this.ready=false;this.selections.clear();this.appearanceHashes.clear();this.journal.close();}
 get isReady(){return this.ready;}

 private requireStudioAdmin(actor:ActorId){
  if(!this.allowed(actor))throw Error('Admin authorization required');
  this.adapter.sessionForActor(actor);
  if(!this.ready)throw Error('NPC registry unavailable; check server log');
 }
 private requireStudioNpc(id:string,allowDeleted=false):Definition{
  const current=this.definitions.find(d=>d.id===id);
  if(!current)throw Error('Unknown NPC');
  this.verify(current);
  if(!allowDeleted&&current.deleted)throw Error('Deleted NPC is read-only; restore it first');
  return current;
 }
 private commitUpdate(current:Definition,next:Definition){
  if(JSON.stringify(next)===JSON.stringify(current))return current;
  if(next.revision!==undefined)next.revision++;
  this.save(this.definitions.map(v=>v.id===current.id?next:v));
  try{this.apply(next,current);}catch(e){this.ready=false;throw e;}
  this.emitChange(next);
  return next;
 }

 studioCreate(actor:ActorId,opts:{template:string;name?:string;appearance?:AppearanceData;appearanceSource?:'admin-clone'|'preset';presetId?:string;equipment?:EquipmentEntry[];distance?:number}){
  this.requireStudioAdmin(actor);
  if(this.definitions.length>=MAX_NPCS)throw Error(`NPC limit reached (${MAX_NPCS} including deleted)`);
  const tpl=opts.template;
  if(tpl!=='clerk'&&!isStudioTemplateId(tpl))throw Error('Unknown Studio template');
  const spec=resolveStudioTemplate(tpl,this.native);
  if(!spec)throw Error('Studio template unavailable in loaded ESMs: '+tpl);
  if(tpl===STUDIO_CUSTOM_TEMPLATE&&typeof this.native.createActor!=='function'){
   throw Error('Native createActor API unavailable for Custom Appearance NPCs');
  }
  const name=opts.name!==undefined?opts.name.trim():spec.displayName;
  if(!validNpcName(name))throw Error('Invalid NPC name');

  // Spawn slightly in front of admin so the admin immediately sees the 3D NPC.
  const adminLoc=this.adapter.fullLocation(actor);
  const dist=typeof opts.distance==='number'&&Number.isFinite(opts.distance)?Math.max(0,Math.min(220,opts.distance)):110;
  const rad=adminLoc.rot[2]*Math.PI/180;
  const spawnX=adminLoc.pos[0]+Math.sin(rad)*dist;
  const spawnY=adminLoc.pos[1]+Math.cos(rad)*dist;
  const faceAdminYaw=((adminLoc.rot[2]+180)%360+360)%360;
  const spawnLoc:TransformLocation={cell:adminLoc.cell,pos:[spawnX,spawnY,adminLoc.pos[2]],rot:[0,0,faceAdminYaw]};
  // Validate cell resolution BEFORE saving to journal so an unloaded plugin cell cannot leave formId:null.
  if(tpl===STUDIO_CUSTOM_TEMPLATE&&typeof this.native.getIdFromDesc==='function'){
   let cellId=0;
   try{cellId=this.native.getIdFromDesc(spawnLoc.cell);}catch{cellId=0;}
   if(!Number.isInteger(cellId)||cellId<=0)throw Error('Cannot resolve spawn cell in loaded ESM/ESP: '+spawnLoc.cell);
  }

  let appearanceProfile:AppearanceProfile|null=null;
  if(tpl===STUDIO_CUSTOM_TEMPLATE){
   const rawAppearance=opts.appearance??this.readAdminAppearance(actor);
   appearanceProfile={
    version:1,
    source:opts.appearanceSource??'admin-clone',
    ...(opts.presetId?{presetId:opts.presetId}:{}),
    appearance:sanitizeAppearanceData(rawAppearance,name),
   };
  }
  const equipmentProfile:EquipmentProfile|null=Array.isArray(opts.equipment)&&(opts.equipment.length>0||tpl!==STUDIO_CUSTOM_TEMPLATE)
   ?validateEquipmentProfile({version:1,revision:++this.equipRevCounter,items:opts.equipment})
   :null;

  const d:Definition={
   id:randomUUID(),
   template:tpl,
   name,
   location:upright(spawnLoc),
   enabled:true,
   deleted:false,
   formId:null,
   appearanceProfile,
   equipmentProfile,
   dialogueProfile:null,
   ...(tpl!=='clerk'?{revision:1}:{}),
  };
  this.save([...this.definitions,d]);
  try{
   const form=this.spawnNativeActor(spec.id,spec.baseId,d.location);
   if(!Number.isInteger(form)||form<0xff000000||form>0xffffffff)throw Error('Invalid spawned actor');
   this.native.setEnabled(form,false);
   this.native.set(form,TAG,d.id);
   d.formId=form;
   this.save(this.definitions.map(v=>v.id===d.id?d:v));
   this.apply(d);
  }catch(e){this.ready=false;throw e;}
  this.log(`[rp-npc-studio] actor=${actor.toString(16)} create=${d.id} template=${tpl}`);
  this.emitChange(d);
  return structuredClone(d);
 }

 readAdminAppearance(actor:ActorId):AppearanceData{
  const raw=this.native.get(actor,'appearance');
  if(!raw||typeof raw!=='object')throw Error('Admin character has no synced appearance yet (open/close RaceMenu or wait for sync)');
  return sanitizeAppearanceData(raw);
 }

 studioApplyAppearance(actor:ActorId,npcId:string,appearance:unknown,source:'admin-clone'|'preset',presetId?:string){
  this.requireStudioAdmin(actor);
  const current=this.requireStudioNpc(npcId);
  if(current.template!==STUDIO_CUSTOM_TEMPLATE)throw Error('Only Custom Character (0x7) NPCs support live face/appearance editing');
  const next=structuredClone(current);
  next.appearanceProfile={
   version:1,
   source,
   ...(presetId?{presetId}:{}),
   appearance:sanitizeAppearanceData(appearance,next.name),
  };
  const saved=this.commitUpdate(current,next);
  this.log(`[rp-npc-studio] actor=${actor.toString(16)} appearance=${npcId} source=${source}`);
  return structuredClone(saved);
 }

 studioCloneAdminAppearance(actor:ActorId,npcId:string){
  this.requireStudioAdmin(actor);
  const appearance=this.readAdminAppearance(actor);
  return this.studioApplyAppearance(actor,npcId,appearance,'admin-clone');
 }

 studioSetEquipment(actor:ActorId,npcId:string,items:EquipmentEntry[]|null){
  this.requireStudioAdmin(actor);
  const current=this.requireStudioNpc(npcId);
  const next=structuredClone(current);
  if(items===null){
   next.equipmentProfile=null;
  }else{
   next.equipmentProfile=validateEquipmentProfile({version:1,revision:++this.equipRevCounter,items});
  }
  const saved=this.commitUpdate(current,next);
  this.log(`[rp-npc-studio] actor=${actor.toString(16)} equipment=${npcId} items=${saved.equipmentProfile?.items.length??0}`);
  return structuredClone(saved);
 }

 studioSetAnimation(actor:ActorId,npcId:string,animationId:string,persist:boolean){
  this.requireStudioAdmin(actor);
  const current=this.requireStudioNpc(npcId);
  const preset=findAnimation(animationId);
  if(!preset)throw Error('Animation is not in server allowlist');
  const nonce=++this.animPreviewNonce;
  const profile:AnimationProfile={version:1,id:preset.id,event:preset.event,nonce};
  if(!persist){
   // Live preview only without writing to journal.
   this.native.set(current.formId!,POSE,{...upright(current.location),policy:policyOf(current),anim:profile});
   return structuredClone(current);
  }
  const next=structuredClone(current);
  next.animationProfile=preset.id==='default'?null:profile;
  const saved=this.commitUpdate(current,next);
  if(preset.id==='default'){
   // Explicitly push IdleForceDefaultState once so live clients return to standing pose immediately.
   this.native.set(saved.formId!,POSE,{...upright(saved.location),policy:policyOf(saved),anim:{version:1,id:'default',event:RESET_ANIMATION_EVENT,nonce}});
  }
  this.log(`[rp-npc-studio] actor=${actor.toString(16)} anim=${npcId} id=${preset.id}`);
  return structuredClone(saved);
 }

 /** Restores an NPC's live POSE property back to its persisted animationProfile after an unpersisted preview. */
 restorePersistedPose(npcId:string){
  if(!this.ready)return;
  const current=this.definitions.find(d=>d.id===npcId);
  if(!current||current.formId===null||current.deleted)return;
  try{
   this.verify(current);
   const anim=current.animationProfile??{version:1,id:'default',event:RESET_ANIMATION_EVENT,nonce:++this.animPreviewNonce};
   this.native.set(current.formId,POSE,{...upright(current.location),policy:policyOf(current),anim});
  }catch{}
 }

 studioTransform(actor:ActorId,npcId:string,op:'faceMe'|'rotateDelta'|'moveHere',degrees=0){
  this.requireStudioAdmin(actor);
  const current=this.requireStudioNpc(npcId);
  const next=structuredClone(current);
  if(op==='moveHere'){
   next.location=upright(this.adapter.fullLocation(actor));
  }else if(op==='rotateDelta'){
   if(!Number.isFinite(degrees)||Math.abs(degrees)>360)throw Error('Rotation delta must be within -360..360');
   const yaw=((next.location.rot[2]+degrees)%360+360)%360;
   next.location={...next.location,rot:[0,0,yaw]};
  }else if(op==='faceMe'){
   const p=this.adapter.fullLocation(actor);
   if(p.cell.toLowerCase()!==next.location.cell.toLowerCase())throw Error('Admin must be in the same cell to face NPC');
   const dx=p.pos[0]-next.location.pos[0],dy=p.pos[1]-next.location.pos[1];
   if(Math.hypot(dx,dy)<0.01)return structuredClone(current);
   const yaw=((Math.atan2(dx,dy)*180/Math.PI)%360+360)%360;
   next.location={...next.location,rot:[0,0,yaw]};
  }
  const saved=this.commitUpdate(current,next);
  this.log(`[rp-npc-studio] actor=${actor.toString(16)} transform=${npcId} op=${op}`);
  return structuredClone(saved);
 }

 studioUpdateMeta(actor:ActorId,npcId:string,patch:{name?:string;enabled?:boolean;combat?:'PASSIVE_PROTECTED'|'COMBAT_ENABLED';deleted?:boolean}){
  this.requireStudioAdmin(actor);
  const allowDeleted=patch.deleted===false;
  const current=this.requireStudioNpc(npcId,allowDeleted);
  const next=structuredClone(current);
  if(patch.name!==undefined){
   const trimmed=patch.name.trim();
   if(!validNpcName(trimmed))throw Error('Invalid NPC name');
   next.name=trimmed;
   if(next.appearanceProfile)next.appearanceProfile.appearance.name=trimmed;
  }
  if(patch.combat!==undefined){
   if(patch.combat!=='PASSIVE_PROTECTED'&&patch.combat!=='COMBAT_ENABLED')throw Error('Invalid combat policy');
   next.policy={...policyOf(next),combat:patch.combat};
  }
  if(patch.deleted!==undefined){
   if(patch.deleted&&this.isPrimaryLegacy(current))throw Error('Legacy Courier Guild Clerk cannot be deleted; use Reset to Default or Disable instead');
   next.deleted=patch.deleted;
   next.enabled=!patch.deleted;
  }else if(patch.enabled!==undefined){
   if(patch.enabled&&next.deleted)throw Error('Restore NPC before enabling');
   next.enabled=patch.enabled;
  }
  const saved=this.commitUpdate(current,next);
  this.log(`[rp-npc-studio] actor=${actor.toString(16)} meta=${npcId}`);
  return structuredClone(saved);
 }

 studioResetLegacy(actor:ActorId,npcId:string){
  this.requireStudioAdmin(actor);
  const current=this.requireStudioNpc(npcId,true);
  if(!this.isPrimaryLegacy(current))throw Error('Reset to Default is only for Legacy Courier Guild Clerk');
  const next=structuredClone(current);
  next.name='Courier Guild Clerk';
  next.equipmentProfile=null;
  next.animationProfile=null;
  next.enabled=true;
  next.deleted=false;
  next.policy={version:1,movement:'STATIONARY',combat:'PASSIVE_PROTECTED'};
  const saved=this.commitUpdate(current,next);
  const nonce=++this.animPreviewNonce;
  this.native.set(saved.formId!,POSE,{...upright(saved.location),policy:policyOf(saved),anim:{version:1,id:'default',event:RESET_ANIMATION_EVENT,nonce}});
  this.log(`[rp-npc-studio] actor=${actor.toString(16)} resetLegacy=${npcId}`);
  return structuredClone(saved);
 }

 /** Isolated management uses the same registry and actor lifecycle, never a second store. */
 private managementAccess(actor:ActorId,mutation=false){
  if(!this.allowed(actor))throw Error('Admin authorization required');
  this.adapter.sessionForActor(actor);
  const dev=this.options.development;
  if(!this.ready||!dev?.qualifiedIdentity||!dev.verifyIsolated()||!this.options.catalog)throw Error('NPC management requires the verified isolated development environment');
  if(mutation&&(!dev.verifySession?.(actor)||!dev.canStream?.()))throw Error('Development identity unverified; use /npc identity');
 }
 managementSnapshot(actor:ActorId){
  this.managementAccess(actor);
  const npcs=this.definitions.map(d=>{this.verify(d);return {...structuredClone(d),policy:policyOf(d),revisionToken:this.managementRevision(d)};});
  return {npcs,templates:this.options.catalog!.list(),identityReady:this.options.development!.verifySession?.(actor)===true};
 }
 private managementRevision(d:Definition){return createHash('sha256').update(JSON.stringify(d)).digest('hex');}
 managementCreate(actor:ActorId,id:string,expected:TemplateAssignment,name:string){
  this.managementAccess(actor,true);const dev=this.options.development!;
  if(!dev.templates.includes(id)||id==='clerk'||isStudioTemplateId(id))throw Error('Unknown/unapproved development template');
  this.options.catalog!.resolve(id,expected);
  if(!validNpcName(name))throw Error('Invalid NPC name');
  const d=this.create(actor,id,undefined,undefined,name);this.log(`[rp-npc-management] actor=${actor.toString(16)} create=${d.id} template=${id}`);
  return {id:d.id,status:'APPLIED_PENDING_RENDER_PROOF'};
 }
 managementRename(actor:ActorId,id:string,revision:string,name:string){
  this.managementAccess(actor,true);const current=this.definitions.find(d=>d.id===id);
  if(!current)throw Error('Unknown managed NPC');this.verify(current);
  if(current.template==='clerk')throw Error('Original production Clerk is read-only in development management');
  if(this.managementRevision(current)!==revision)throw Error('NPC revision conflict; refresh and review again');
  if(current.deleted)throw Error('Deleted NPC is read-only');
  const d={...structuredClone(current),name};
  if(d.name!==current.name){d.revision=(d.revision??0)+1;this.save(this.definitions.map(v=>v.id===id?d:v));try{this.apply(d,current);}catch(e){this.ready=false;throw e;}}
  this.log(`[rp-npc-management] actor=${actor.toString(16)} rename=${id}`);return {id,status:'APPLIED_PENDING_RENDER_PROOF'};
 }
 permitsHit(aggressor:unknown,target:unknown):boolean {
  if(!Number.isSafeInteger(aggressor)||!Number.isSafeInteger(target))return false;
  for(const id of [aggressor,target]){const d=this.definitions.find(d=>d.formId===id);if(d){if(!this.ready||policyOf(d).combat==='PASSIVE_PROTECTED')return false;try{this.verify(d);}catch{return false;}}}
  return true;
 }
 prune(){for(const [actor,selection] of this.selections){try{if(!this.allowed(actor)||this.adapter.sessionForActor(actor).guid!==selection.guid)this.selections.delete(actor);}catch{this.selections.delete(actor);}}}

 /** Offloads heavy AppearanceData blobs into per-NPC journal keys so KEY stays compact up to 256 NPCs. */
 private save(next:Definition[]){
  const checked=validate(next);
  const diskRecords=checked.map(d=>{
   if(d.appearanceProfile===null)return d;
   const data=sanitizeAppearanceData(d.appearanceProfile.appearance);
   const hash=sha256Hex(data);
   if(this.appearanceHashes.get(d.id)!==hash){
    const blobKey=appearanceKey(d.id,hash);
    if(this.journal.peek(blobKey)===null)this.journal.append(blobKey,data);
    this.appearanceHashes.set(d.id,hash);
   }
   const ref:StoredAppearanceRef={
    version:1,
    source:d.appearanceProfile.source,
    ...(d.appearanceProfile.presetId!==undefined?{presetId:d.appearanceProfile.presetId}:{}),
    refHash:hash,
   };
   return {...d,appearanceProfile:ref};
  });
  this.journal.append(KEY,diskRecords);
  this.definitions=checked;
 }

 private template(id:string,expected?:TemplateAssignment){
  if(id==='clerk'){if(expected)throw Error('Clerk cannot have an assignment');return {baseId:0x39f83,base:'39f83:Skyrim.esm',displayName:'Courier Guild Clerk'};}
  if(isStudioTemplateId(id)){
   if(expected)throw Error('Studio template cannot have an assignment');
   const spec=resolveStudioTemplate(id,this.native)??studioTemplateSpec(id);
   if(!spec)throw Error('Unknown studio template: '+id);
   return {baseId:spec.baseId,base:spec.base,displayName:spec.displayName};
  }
  if(!this.options.catalog)throw Error('Template catalog disabled; install/approve test assets first');
  return this.options.catalog.resolve(id,expected);
 }
 private spawnNativeActor(templateId:string,baseId:number,location:TransformLocation):number{
  if(templateId===STUDIO_CUSTOM_TEMPLATE){
   if(typeof this.native.createActor!=='function')throw Error('Native createActor API unavailable for Custom Appearance NPCs');
   let cellId=0;
   if(typeof this.native.getIdFromDesc==='function'){
    const resolved=this.native.getIdFromDesc(location.cell);
    if(!Number.isInteger(resolved)||resolved<=0)throw Error('Unresolvable cell for custom NPC: '+location.cell);
    cellId=resolved;
   }else{
    cellId=parseInt(location.cell.split(':')[0]!,16);
   }
   return this.native.createActor(0,[location.pos[0],location.pos[1],location.pos[2]],location.rot[2],cellId,-1);
  }
  return this.native.place(baseId);
 }
 private verify(d:Definition){const t=this.template(d.template,d.templateAssignment);if(d.formId===null||this.native.get(d.formId,TAG)!==d.id||this.native.get(d.formId,'baseDesc')!==t.base)throw Error('NPC native identity mismatch: '+d.id);}
 /** Expected revision prevents an obsolete admin selection editing a newer record. */
 private create(actor:ActorId,id:string,fixture?:Definition['fixture'],location?:TransformLocation,name?:string){
  if(id===STUDIO_CUSTOM_TEMPLATE)return this.studioCreate(actor,{template:id,...(name!==undefined?{name}:{}),distance:0});
  const isDevTemplate=id!=='clerk'&&!isStudioTemplateId(id);
  if(isDevTemplate&&this.options.development?.verifySession&&!this.options.development.verifySession(actor))throw Error('Development client identity not verified; use /npc identity');
  if(isDevTemplate&&this.options.development?.qualifiedIdentity&&!/:(Skyrim|Update|Dawnguard|HearthFires|Dragonborn)\.esm$/i.test((location??this.adapter.fullLocation(actor)).cell))throw Error('Development fixture supports verified official cells/worlds only');
  const t=this.template(id);if(this.definitions.length>=MAX_NPCS)throw Error(`NPC limit reached (${MAX_NPCS} including deleted)`);
  const d:Definition={id:randomUUID(),template:id,name:name??t.displayName,location:upright(location??this.adapter.fullLocation(actor)),enabled:true,deleted:false,formId:null,appearanceProfile:null,equipmentProfile:null,dialogueProfile:null,...(isDevTemplate?{templateAssignment:(t as {assignment:TemplateAssignment}).assignment,revision:1}:isStudioTemplateId(id)?{revision:1}:{}),...(fixture?{fixture}:{})};
  this.save([...this.definitions,d]);
  try{const form=this.spawnNativeActor(id,t.baseId,d.location);if(!Number.isInteger(form)||form<0xff000000||form>0xffffffff)throw Error('Invalid spawned actor');this.native.setEnabled(form,false);this.native.set(form,TAG,d.id);d.formId=form;this.save(this.definitions.map(v=>v.id===d.id?d:v));this.apply(d);}catch(e){this.ready=false;throw e;}this.emitChange(d);return d;
 }
 private fixtureCommand(actor:ActorId,args:string[]){const dev=this.options.development;if(!dev||!dev.verifyIsolated()||!/^[a-z][a-z0-9-]{0,47}$/.test(dev.isolationId)||dev.templates.length!==2||new Set(dev.templates).size!==2||args.length!==1||!['create','list','cleanup'].includes(args[0]!))throw Error('Development fixture disabled or invalid; isolated assets required');
  // Validate both before reserving either; no partial pair on invalid catalog.
  for(const id of dev.templates)this.template(id);
  const own=()=>this.definitions.filter(d=>d.fixture?.isolationId===dev.isolationId&&dev.templates.includes(d.fixture.key)&&d.template===d.fixture.key);
  const owned=own();for(const id of dev.templates)if(owned.filter(d=>d.fixture!.key===id).length>1)throw Error('Duplicate fixture identities; inspect journal');
  if(args[0]==='create'){
   if(dev.verifySession&&!dev.verifySession(actor))throw Error('Development client identity not verified; use /npc identity');
   if(this.definitions.length+dev.templates.filter(id=>!owned.some(d=>d.fixture!.key===id)).length>MAX_NPCS)throw Error(`NPC limit reached (${MAX_NPCS} including deleted)`);
   for(const [index,id] of dev.templates.entries()){const current=own().find(d=>d.fixture!.key===id);if(!current){const p=this.adapter.fullLocation(actor);const location:TransformLocation={...p,pos:[p.pos[0]+(index?128:-128),p.pos[1],p.pos[2]]};this.create(actor,id,{isolationId:dev.isolationId,key:id},location);}else{this.verify(current);if(current.deleted||!current.enabled){const d={...current,enabled:true,deleted:false,revision:current.revision!+1};this.save(this.definitions.map(v=>v.id===d.id?d:v));this.apply(d,current);}}}
  }else if(args[0]==='cleanup'){for(const current of own()){this.verify(current);if(!current.deleted||current.enabled){const d={...current,enabled:false,deleted:true,revision:current.revision!+1};this.save(this.definitions.map(v=>v.id===d.id?d:v));this.apply(d,current);}}}
  return own().map(d=>`${d.id} ${d.template} rev=${d.revision} ${d.deleted?'deleted':d.enabled?'enabled':'disabled'}`).join('\n')||'No development fixtures';
 }
 private apply(d:Definition,previous?:Definition){
  const isDevTemplate=d.template!=='clerk'&&!isStudioTemplateId(d.template);
  if(isDevTemplate&&this.options.development?.qualifiedIdentity&&(!previous||previous.templateAssignment?.catalogHash!==d.templateAssignment?.catalogHash))this.native.set(d.formId!,'frostveilNpcQualifiedBase',{version:1,catalogHash:d.templateAssignment!.catalogHash,base:d.templateAssignment!.base});
  this.verify(d);
  const locChanged=!previous||JSON.stringify(previous.location)!==JSON.stringify(d.location);
  const policyChanged=previous!==undefined&&JSON.stringify(policyOf(d))!==JSON.stringify(policyOf(previous));
  const animChanged=previous!==undefined&&JSON.stringify(d.animationProfile??null)!==JSON.stringify(previous.animationProfile??null);
  if(locChanged){
   const location=upright(d.location);
   this.native.set(d.formId!,'locationalData',{cellOrWorldDesc:location.cell,pos:[...location.pos],rot:[...location.rot]});
   this.native.set(d.formId!,POSE,{...location,policy:policyOf(d),...(d.animationProfile?{anim:d.animationProfile}:{})});
  }else if(policyChanged||animChanged){
   this.native.set(d.formId!,POSE,{...upright(d.location),policy:policyOf(d),...(d.animationProfile?{anim:d.animationProfile}:{})});
  }
  if(!previous||previous.name!==d.name)this.native.set(d.formId!,LABEL,d.name);
  if(d.template===STUDIO_CUSTOM_TEMPLATE&&d.appearanceProfile!==null&&(!previous||JSON.stringify(previous.appearanceProfile)!==JSON.stringify(d.appearanceProfile))){
   this.native.set(d.formId!,'appearance',{...d.appearanceProfile.appearance,name:d.name});
  }
  const equipChanged=!previous?(d.equipmentProfile!==null||d.template===STUDIO_CUSTOM_TEMPLATE):JSON.stringify(previous.equipmentProfile)!==JSON.stringify(d.equipmentProfile);
  if(equipChanged){
   this.syncNativeInventory(d);
   if(d.equipmentProfile!==null&&d.equipmentProfile.items.length>0){
    this.native.set(d.formId!,EQUIP,{revision:d.equipmentProfile.revision,items:d.equipmentProfile.items.map(i=>({desc:i.desc,...(i.wornLeft?{wornLeft:true}:{})}))});
   }else if(d.equipmentProfile!==null&&d.equipmentProfile.items.length===0){
    this.native.set(d.formId!,EQUIP,{clear:true,vanilla:false,forceStrip:true,revision:d.equipmentProfile.revision});
   }else if(d.template===STUDIO_CUSTOM_TEMPLATE){
    this.native.set(d.formId!,EQUIP,{clear:true,vanilla:false,forceStrip:true,revision:++this.equipRevCounter});
   }else{
    this.native.set(d.formId!,EQUIP,{clear:true,vanilla:true,revision:++this.equipRevCounter});
   }
  }
  if(!previous||previous.enabled!==d.enabled||previous.deleted!==d.deleted)this.native.setEnabled(d.formId!,d.enabled&&!d.deleted&&(!isDevTemplate||this.options.development?.canStream?.()!==false));
 }
 syncDevelopmentVisibility(){if(!this.ready||!this.options.development?.canStream)return;const allowed=this.options.development.canStream();for(const d of this.definitions)if(d.template!=='clerk'&&!isStudioTemplateId(d.template)&&d.formId!==null){this.verify(d);this.native.setEnabled(d.formId,d.enabled&&!d.deleted&&allowed);}}
 execute(actor:ActorId,args:readonly string[]):CommandResult{
  const fail=(message:string):CommandResult=>{this.log(`[rp-npc] actor=${actor.toString(16)} result=rejected reason=${message}`);return {ok:false,code:'NPC_REJECTED',message};};
  try{
   if(!this.allowed(actor)){this.selections.delete(actor);return fail('Admin permission required');}
   const session=this.adapter.sessionForActor(actor);if(!this.ready)return fail('NPC registry unavailable; check server log');
   const a=[...args],command=a.shift();let message='';
   if(command==='help'&&!a.length)message='/npc '+[...npcHints,...(this.options.catalog?['templates']:[]),...(this.options.development?['fixture create','fixture list','fixture cleanup']:[])].join(' | /npc ');
   else if(command==='templates'&&!a.length)message=this.options.catalog?.list().map(t=>t.id).join('\n')||'No approved catalogs (development templates disabled)';
   else if(command==='fixture')message=this.fixtureCommand(actor,a);
   else if(command==='list'&&!a.length)message=this.definitions.map(d=>`${d.id.slice(0,8)} ${d.name} ${d.deleted?'deleted':d.enabled?'enabled':'disabled'}`).join('\n')||'No registered NPCs';
   else if(command==='create'&&a.length===1){
    if(this.definitions.length>=MAX_NPCS)return fail(`NPC limit reached (${MAX_NPCS} including deleted)`);
    const d=this.create(actor,a[0]!);
    this.selections.set(actor,{guid:session.guid,id:d.id,...(d.revision!==undefined?{revision:d.revision}:{})});message='Created and selected '+d.name;
   }else if(command==='select'&&!a.length){
    const p=this.adapter.fullLocation(actor);const candidates=this.definitions.filter(d=>d.location.cell.toLowerCase()===p.cell.toLowerCase()).map(d=>({d,distance:Math.hypot(...d.location.pos.map((n,i)=>n-p.pos[i]!))})).filter(v=>v.distance<=256&&(v.distance<64||((v.d.location.pos[0]-p.pos[0])*Math.sin(p.rot[2]*Math.PI/180)+(v.d.location.pos[1]-p.pos[1])*Math.cos(p.rot[2]*Math.PI/180))/Math.max(1,v.distance)>0.5)).sort((x,y)=>x.distance-y.distance);
    if(!candidates[0])return fail('Look toward a registered Frostveil NPC within 256 units');
    if(candidates[1]&&candidates[1].distance-candidates[0].distance<32)return fail('Selection ambiguous; move closer to the desired NPC');
    this.verify(candidates[0].d);this.selections.set(actor,{guid:session.guid,id:candidates[0].d.id,...(candidates[0].d.revision!==undefined?{revision:candidates[0].d.revision}:{})});message='Selected '+candidates[0].d.name;
   }else{
    const selection=this.selections.get(actor);if(!selection||selection.guid!==session.guid)return fail('Select a registered NPC first');
    const current=this.definitions.find(d=>d.id===selection.id)!;this.verify(current);if(current.revision!==undefined&&selection.revision!==current.revision)return fail('NPC revision changed; select again');const d=structuredClone(current);
    if(command==='info'&&!a.length)message=JSON.stringify({...d,policy:policyOf(d)});
    else{
     if(command==='rename'&&a.length){d.name=a.join(' ');if(d.appearanceProfile)d.appearanceProfile.appearance.name=d.name.trim();}
     else if(command==='move'&&a.length===1&&a[0]==='here')d.location=upright(this.adapter.fullLocation(actor));
     else if(command==='rotate'&&a.length===1&&/^[-+]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(a[0]!)){const degrees=Number(a[0]);if(!Number.isFinite(degrees)||Math.abs(degrees)>3600)return fail('Rotation must be within -3600..3600 degrees');d.location.rot=[0,0,((degrees%360)+360)%360];}
     else if(command==='combat'&&a.length===1&&['passive','enabled'].includes(a[0]!))d.policy={...policyOf(d),combat:a[0]==='enabled'?'COMBAT_ENABLED':'PASSIVE_PROTECTED'};
     else if(command==='movement'&&a.length===1&&a[0]==='stationary')d.policy={...policyOf(d),movement:'STATIONARY'};
     else if(command==='disable'&&!a.length)d.enabled=false;
     else if(command==='enable'&&!a.length&&!d.deleted)d.enabled=true;
     else if(command==='delete'&&!a.length){d.deleted=true;d.enabled=false;}
     else if(command==='restore'&&!a.length){d.deleted=false;d.enabled=true;}
     else return fail('Invalid command; /npc help');
     const isDevTemplate=d.template!=='clerk'&&!isStudioTemplateId(d.template);
     if(isDevTemplate&&this.options.development?.qualifiedIdentity&&!/:(Skyrim|Update|Dawnguard|HearthFires|Dragonborn)\.esm$/i.test(d.location.cell))return fail('Development fixture supports verified official cells/worlds only');
     if(JSON.stringify(d)!==JSON.stringify(current)){if(d.revision!==undefined)d.revision++;this.save(this.definitions.map(v=>v.id===d.id?d:v));try{this.apply(d,current);}catch(e){this.ready=false;throw e;}if(d.revision!==undefined)selection.revision=d.revision;this.emitChange(d);}message='NPC updated: '+d.name;
    }
   }
   this.log(`[rp-npc] actor=${actor.toString(16)} command=${command} result=ok`);return {ok:true,data:{systemMessage:message}};
  }catch(e){this.log('[rp-npc] command failed: '+String(e));return fail('NPC operation failed safely; check server log');}
 }
}
