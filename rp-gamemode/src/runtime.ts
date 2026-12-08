import {DialogueRuntime,DialogueStore} from './modules/dialogue/dialogue-runtime';
import {dialogueSources} from './client/dialogue';
import {npcStudioSources} from './client/npc-studio';
import {NpcItemCatalog} from './modules/npc/item-catalog';
import {NpcPresetStore} from './modules/npc/preset-store';
import {NpcStudioRuntime,STUDIO_EVENT,STUDIO_PROPERTY} from './modules/npc/studio-runtime';
import {StudioThumbService} from './modules/npc/thumb-service';
import {createHash} from 'node:crypto';
import {developmentIdentitySources} from './client/development-identity';
import {DevelopmentIdentity,DevelopmentIdentitySpec} from './modules/npc/development-identity';
import {courierProgressionConfig} from './config/courier-progression';
import {actorId} from './engine/ids';
import { CommandRegistry } from './core/command-registry';
import { ModuleRegistry } from './core/module-registry';
import { RuntimeDiagnostics, type DiagnosticsSnapshot } from './core/runtime-diagnostics';
import { SkyMpAdapter } from './engine/adapter';
import { IdentityService } from './modules/identity/identity-service';
import { identityModule, Logger, Scheduler } from './modules/identity/identity-module';
import { EventRouter } from './core/event-router';
import { ChatConfig, chatConfig } from './modules/chat/contracts';
import { ChatService } from './modules/chat/chat-service';
import { chatModule } from './modules/chat/chat-module';
import type { ProfileLimits } from './modules/identity/profile-validation';
import { DiceRng, DiceService } from './modules/dice/dice-service';
import { DiceSettings, diceSettings, diceModule } from './modules/dice/dice-module';
import { CourierOptions, courierSettings } from './modules/courier/contracts';
import { CourierService } from './modules/courier/courier-service';
import { courierModule } from './modules/courier/courier-module';
import { courierConfig } from './config/courier';
import {EconomyService,EconomyOptions} from './modules/economy/economy-service';
import {AdminService,AdminOptions,adminHints} from './modules/admin/admin-service';
import {questDetails} from './modules/courier/quest-details';
import {mapDiscoveryModule} from './modules/map-discovery/map-discovery-module';
import {NpcService,type NpcOptions} from './modules/npc/npc-service';
import path from 'node:path';
import {BlueprintStore} from './modules/dialogue/blueprint-store';
import {BlueprintService} from './modules/dialogue/blueprint-service';
import {EditorAuthority} from './modules/dialogue/editor-authority';
import {EditorHttpServer,loadEditorAssets} from './modules/dialogue/editor-http';
import {NpcManagementService} from './modules/npc/management-service';

export interface RuntimeOptions { scheduler?: Scheduler; logger?: Logger; diagnostics?: false | { sampleIntervalMs?: number; logIntervalMs?: number; now?: () => number }; chat?: false | (Partial<ChatConfig> & { now?: () => number }); profile?:Partial<ProfileLimits>&{now?:()=>number}; dice?: Partial<DiceSettings> & { rng?: DiceRng }; courier?: CourierOptions; economy?:EconomyOptions;admin?:AdminOptions; npc?:{storageRoot:string;presetStorageRoot?:string;blueprintStorageRoot?:string;studioThumbs?:{thumbsDir:string;serverDir?:string;scriptsDir?:string;disableWorkers?:boolean};templateOptions?:NpcOptions;developmentIdentity?:{spec:DevelopmentIdentitySpec;verifyProfile:()=>boolean}}; blueprintEditor?:{storageRoot:string;assetsRoot:string;port?:number}; npcManagement?:{assetsRoot:string;port?:number;verifyIntegrity:()=>void;closeAssetLibrary?:()=>void;assetLibrary?:(op:string,input:unknown,principal:{actor:ReturnType<typeof actorId>;principal:string;identity:string},assertLive:()=>void)=>unknown}; }
export function createRuntime(rawMp: unknown, options: RuntimeOptions = {}) {
  let npcIdentityReady:(actor:number)=>boolean=()=>false;
  let invalidateNpcIdentity:()=>void=()=>{};
  let activeDialogueCount:()=>number=()=>0;
  let activeStudioCount:()=>number=()=>0;
  let registeredNpcCount:()=>number=()=>0;
  let diagnostics:RuntimeDiagnostics|undefined;
  if(options.blueprintEditor&&(!options.npc||options.chat===false))throw Error('Blueprint editor requires NPC and chat modules');
  if(options.npcManagement&&(!options.npc?.developmentIdentity||!options.npc.templateOptions?.development?.qualifiedIdentity||options.chat===false||options.blueprintEditor))throw Error('NPC management requires a separate verified isolated development listener');
  const adapter = new SkyMpAdapter(rawMp);
  const identity = new IdentityService(adapter,options.profile);
  const commands = new CommandRegistry();
  const events = new EventRouter(rawMp);
  const modules = new ModuleRegistry();
  const baseLogger: Logger = options.logger ?? { info: message => console.log(message), error: message => console.error(message) };
  const logger: Logger = {
    info: message => baseLogger.info(message),
    error: message => { diagnostics?.recordError(); baseLogger.error(message); },
  };
  const scheduler: Scheduler = options.scheduler ?? {
    every(milliseconds, callback) {
      const timer = setInterval(callback, milliseconds);
      timer.unref();
      return () => clearInterval(timer);
    },
  };
  modules.register(identityModule(adapter, identity, commands, scheduler, logger,options.chat!==false));
  let chat: ChatService | undefined;
  let economy:EconomyService|undefined;
  const courierSettingsObj = courierSettings(options.courier ?? courierConfig);
  let admin: AdminService;
  const courier = new CourierService(adapter, courierSettingsObj, actor => admin.isMockActive(actor));
  if (options.economy) economy = new EconomyService(adapter, courier, { ...options.economy, log: options.economy.log ?? logger.info });

  admin = new AdminService(adapter, {
    ...options.admin,
    log: options.admin?.log ?? logger.info,
    sendSystemMessage: (actor, msg) => chat?.sendSystem(actor, msg),
    courierRoutes: courier.routes(),
    getActiveCourierJob: actor => {
      const state = adapter.readCourier(actor);
      if (!state || state.lifecycle !== 'active' || !state.activeContractId) return null;
      const r = courier.route(state.activeContractId);
      return r ? { route: r } : null;
    }
  });

  if (options.chat !== false) {
    const { now = Date.now, ...overrides } = options.chat ?? {};
    const config = chatConfig(overrides);
    chat = new ChatService(adapter, identity, commands, config, now);
    modules.register(chatModule(adapter, chat, commands, events, scheduler, logger, config));
    modules.register(mapDiscoveryModule(rawMp,adapter,events,scheduler,logger));
    const { rng, ...diceOverrides } = options.dice ?? {};
    modules.register(diceModule(adapter, identity, commands, new DiceService(rng), diceSettings(config.maxLength, diceOverrides)));
    // Snapshot-aware visual hint only. Never migrate, reconcile or fsync
    // financial state during ambient chat; command transactions do that explicitly.
    chat.setNavigation(actor => admin.mockNavigation(actor) ?? (economy ? economy.navigation(actor) : courier.waypoint(actor)));
    chat.setAdmin(actor => admin.state(actor), (actor, id, cell, pos) => admin.receiveClientAck(actor, id, cell, pos));
    chat.setQuest(actor => {
      const mock = admin.mockQuest(actor);
      if (mock) return mock;
      const state = admin.state(actor);
      if (state?.testNavigation) return { id: 'admin-navigation-test', targetKey: 'riften-interior-test-v1', title: 'Frostveil: Navigation Test', destination: 'The Bee and Barb, Riften (test only)', reward: null, xpReward: null, explicitDoors: state.explicitDoors };
      return economy ? economy.quest(actor) : questDetails(courier.waypoint(actor));
    });
    modules.register(courierModule(courier,commands,economy));
    if(options.npc){
      const devIdentity=options.npc.developmentIdentity;
      if(devIdentity&&!options.npc.templateOptions?.development)throw Error('Identity handshake requires isolated NPC development options');
      const proof=devIdentity?new DevelopmentIdentity(devIdentity.spec,a=>{try{return devIdentity.verifyProfile()?admin.principal(actorId(a)):null;}catch{return null;}},a=>JSON.stringify(adapter.sessionForActor(actorId(a)))):undefined;
      npcIdentityReady=actor=>proof?.ready(actor)??false;
      const templateOptions=proof?{...options.npc.templateOptions,development:{...options.npc.templateOptions!.development!,verifySession:(a:ReturnType<typeof actorId>)=>proof.ready(a),canStream:()=>proof.anyReady(),qualifiedIdentity:true}}:options.npc.templateOptions;
      const npc=new NpcService(rawMp as ConstructorParameters<typeof NpcService>[0],adapter,options.npc.storageRoot,actor=>admin.state(actor)!==null,logger.info,templateOptions);
      invalidateNpcIdentity=()=>{proof?.clear();npc.syncDevelopmentVisibility();};
      let managementGrant:((actor:ReturnType<typeof actorId>)=>string)|undefined;
      // On a development restart, park restored custom actors synchronously
      // before asynchronous module boot can yield to login/network ticks.
      if(proof){npc.start();if(!npc.isReady)throw Error('Development NPC registry cannot be verified/parked');}
      modules.register({id:'rp-npc',dependencies:['rp-chat'],initialize:async(scope)=>{
        if((rawMp as any).get(0,'combatVetoVersion')!==1)throw Error('NPC protection requires verified native combat veto version 1');
        scope.defer(events.registerVeto('onHitAttempt',(aggressor,target)=>npc.permitsHit(aggressor,target)));
        scope.defer(()=>npc.stop());if(!proof)npc.start();
        let openStudio:((actor:ReturnType<typeof actorId>)=>boolean)|undefined;
        scope.defer(commands.register('npc',(ctx,args)=>{
          if(args[0]==='studio'&&args.length===1){
            if(!admin.state(ctx.actorId))return {ok:false,code:'ADMIN_REQUIRED',message:'Admin permission required'};
            if(!openStudio||!openStudio(ctx.actorId))return {ok:false,code:'NPC_REJECTED',message:'NPC Studio unavailable; check server log'};
            return {ok:true,data:{systemMessage:'Opening Frostveil Live NPC Studio (F8 to toggle)'}};
          }
          if(args[0]==='manage'){
            try{if(args.length!==1||!managementGrant)throw Error('NPC management unavailable');return {ok:true,data:{systemMessage:managementGrant(ctx.actorId)}};}catch{return {ok:false,code:'ADMIN_REQUIRED',message:'Verified development admin session required'};}
          }
          if(proof&&args[0]==='identity'){
            try{
              if(args.length===2&&args[1]==='status')return {ok:true,data:{systemMessage:proof.ready(ctx.actorId)?'Development identity verified for this authorized session':'Waiting for authorized client runtime proof'}};
              if(args.length!==1)throw Error('Usage: /npc identity [status]');
              const challenge=proof.issue(ctx.actorId);npc.syncDevelopmentVisibility();(rawMp as any).set(ctx.actorId,'frostveilNpcIdentity',challenge);
              return {ok:true,data:{systemMessage:'Checking loaded Skyrim forms. Development-only FaceTint visual uncertainty remains.'}};
            }catch(error){return {ok:false,code:'DEVELOPMENT_IDENTITY_REQUIRED',message:String(error)};}
          }
          return npc.execute(ctx.actorId,args);
        },'rp-npc',[...npc.hints(),...(proof?['identity','identity status']:[]),...(options.npcManagement?['manage']:[])]));
        scope.defer(scheduler.every(1000,()=>npc.prune()));
        const native=rawMp as any,sources=dialogueSources();
        if(proof){
          const sources=developmentIdentitySources();native.makeProperty('frostveilNpcIdentity',{isVisibleByOwner:true,isVisibleByNeighbors:false,updateOwner:sources.owner,updateNeighbor:''});
          scope.defer(events.register('_frostveilNpcIdentity',(sender,packet,...extra)=>{
            if(extra.length)return;try{
              const actor=actorId(sender),raw=packet as any;
              if(raw?.op==='armed'){if(proof.arm(actor,raw.nonce,raw.specHash)){npc.syncDevelopmentVisibility();logger.info('[g241d] mapper armed; isolated fixtures may stream');chat?.sendSystem(actor,'Development identity verified. /npc fixture create is available; visual acceptance pending.');}return;}
              if(raw?.op==='mappingFault'){if(proof.fault(actor,raw.nonce,raw.specHash)){native.set(actor,'frostveilNpcIdentity',{op:'revoked'});npc.syncDevelopmentVisibility();logger.error('[g241d] runtime mapping fault; fixtures parked');}return;}
              if(raw?.op!=='proof')return;
              const ok=proof.receive(actor,raw);npc.syncDevelopmentVisibility();
              if(ok){native.set(actor,'frostveilNpcIdentity',{op:'verified',nonce:raw.nonce,profileHash:devIdentity!.spec.profileHash,catalogHash:devIdentity!.spec.catalogHash,...(devIdentity!.spec.version===2?{specHash:devIdentity!.spec.specHash}:{})});logger.info('[g241d] authorized runtime identity verified '+JSON.stringify({plugins:raw.plugins,bases:raw.bases}));}
              else chat?.sendSystem(actor,'Development identity rejected; fixture spawning remains blocked.');
            }catch{logger.error('[g241d] rejected malformed identity event');}
          }));
          native.makeEventSource('_frostveilNpcIdentity',sources.event);
          let active=true;const clear=()=>{if(active){proof.clear();npc.syncDevelopmentVisibility();}};native.on('connect',clear);native.on('disconnect',clear);
          scope.defer(scheduler.every(500,()=>npc.syncDevelopmentVisibility()));scope.defer(()=>{active=false;proof.clear();npc.syncDevelopmentVisibility();});
        }
        const routes=courier.routes().map(r=>r.id),permits=courierProgressionConfig.permits.map(p=>p.id);
        const store=new DialogueStore(options.npc!.storageRoot+'-dialogues',routes,permits);
        scope.defer(()=>store.close());const graph=store.load();
        native.makeProperty('frostveilDialogue',{isVisibleByOwner:true,isVisibleByNeighbors:false,updateOwner:sources.owner,updateNeighbor:''});
        const blueprintRoot=options.blueprintEditor?.storageRoot??options.npc!.blueprintStorageRoot;
        const blueprints=blueprintRoot?new BlueprintStore(blueprintRoot,routes,permits,graph):undefined;
        if(blueprints)scope.defer(()=>blueprints.close());
        const dialogue=new DialogueRuntime(adapter,graph,id=>npc.lookup(id),(a,args)=>economy?economy.execute(a,args):courier.execute(a,args),(a,value)=>native.set(a,'frostveilDialogue',value),Date.now,id=>{const assigned=blueprints?.forNpc(id);if(assigned)return assigned;const reg=npc.listRegistered().find(n=>n.id===id);return reg&&reg.isLegacy?graph:undefined;});
        activeDialogueCount=()=>dialogue.activeSessionCount();
        registeredNpcCount=()=>npc.listRegistered().length;
        scope.defer(()=>{activeDialogueCount=()=>0;registeredNpcCount=()=>0;dialogue.clear();});
        if(typeof native.on==='function'){let active=true;const connection=(user:unknown)=>{if(active)dialogue.connectionEvent(user);};native.on('connect',connection);native.on('disconnect',connection);scope.defer(()=>{active=false;});}
        scope.defer(events.register('_frostveilDialogue',(sender,packet,...extra)=>{if(extra.length)return;try{dialogue.receive(actorId(sender),packet);}catch{logger.error('[rp-dialogue] rejected invalid sender');}}));
        native.makeEventSource('_frostveilDialogue',sources.event);
        scope.defer(scheduler.every(250,()=>dialogue.prune()));

        // Frostveil In-Game Live NPC Studio (G3.1 — Smart Gallery + 3D Thumbnails + Mod Auto-Catalog)
        const presetStore=new NpcPresetStore(options.npc!.presetStorageRoot??(options.npc!.storageRoot+'-presets'));
        scope.defer(()=>presetStore.close());
        const itemCatalog=new NpcItemCatalog(native);
        let studioRef:NpcStudioRuntime|undefined;
        const thumbService=options.npc!.studioThumbs
          ? new StudioThumbService({
              ...options.npc!.studioThumbs,
              log:logger.info,
              onThumbReady:()=>{studioRef?.refreshOpenSessions();},
            })
          : undefined;
        if(thumbService){
          scope.defer(()=>thumbService.stop());
          const modAdded=itemCatalog.registerModItems(thumbService.getModCatalogSeeds());
          if(modAdded>0)logger.info(`[rp-npc-studio] indexed modItems=${modAdded} from studio-thumbs manifest`);
        }
        const studio=new NpcStudioRuntime({
          adapter,
          npc,
          catalog:itemCatalog,
          presets:presetStore,
          allowed:a=>admin.state(a)!==null,
          principal:a=>admin.principal(a),
          publish:(a,value)=>native.set(a,STUDIO_PROPERTY,value),
          ...(typeof native.setRaceMenuOpen==='function'?{openRaceMenu:(a:ReturnType<typeof actorId>)=>native.setRaceMenuOpen(a,true)}:{}),
          ...(thumbService?{thumbs:thumbService}:{}),
          log:logger.info,
          ...(blueprints?{blueprints}:{}),
        });
        studioRef=studio;
        const scheduleNpcPortrait=(def:{id:string;appearanceProfile?:{appearance:object}|null})=>{
          if(!thumbService||!def.appearanceProfile)return;
          // Exclude display name from visual hash so renaming a Custom NPC never triggers a redundant 3D re-render.
          const hash=createHash('sha256').update(JSON.stringify({...def.appearanceProfile.appearance,name:''})).digest('hex');
          thumbService.ensureNpcPortrait(def.id,def.appearanceProfile.appearance,hash);
        };
        scope.defer(npc.onChange(changed=>{
          studio.refreshOpenSessions();
          if(changed)scheduleNpcPortrait(changed);
        }));
        if(thumbService){
          for(const customDef of npc.listCustomAppearanceDefinitions())scheduleNpcPortrait(customDef);
        }
        openStudio=actor=>studio.openForActor(actor);
        activeStudioCount=()=>studio.activeSessionCount();
        scope.defer(()=>{openStudio=undefined;studioRef=undefined;activeStudioCount=()=>0;studio.clear();});
        const studioSrc=npcStudioSources();
        native.makeProperty(STUDIO_PROPERTY,{isVisibleByOwner:true,isVisibleByNeighbors:false,updateOwner:studioSrc.owner,updateNeighbor:''});
        scope.defer(events.register(STUDIO_EVENT,(sender,packet,...extra)=>{if(extra.length)return;try{studio.receive(actorId(sender),packet);}catch{logger.error('[rp-npc-studio] rejected invalid sender');}}));
        native.makeEventSource(STUDIO_EVENT,studioSrc.event);
        if(typeof native.on==='function'){let active=true;const onConn=(user:unknown)=>{if(active)studio.connectionEvent(user);};native.on('connect',onConn);native.on('disconnect',onConn);scope.defer(()=>{active=false;});}
        scope.defer(scheduler.every(500,()=>studio.prune()));
        const thumbStats=thumbService?` thumbs(items=${thumbService.stats.items},tpl=${thumbService.stats.templates},portraits=${thumbService.stats.portraits})`:'';
        logger.info(`[rp-npc-studio] ready templates=${npc.listStudioTemplates().length} catalogItems=${itemCatalog.size}${thumbStats}`);
        if(options.blueprintEditor){
          if(!options.admin?.authorize)throw Error('Blueprint editor requires verified server admin authority');
          const authority=new EditorAuthority(actor=>{
            const principal=admin.principal(actor);if(!principal)return null;
            const session=adapter.sessionForActor(actor);
            return {principal,identity:JSON.stringify([session.userId,session.profileId,session.guid])};
          });
          const service=new BlueprintService(blueprints!,routes.map(id=>({id,label:courier.route(id)?.displayName??id})),
            courierProgressionConfig.permits.map(p=>({id:p.id,label:p.name})),()=>npc.listRegistered());
          const http=new EditorHttpServer(authority,service,loadEditorAssets(options.blueprintEditor.assetsRoot));
          scope.defer(()=>http.close());
          const url=await http.listen(options.blueprintEditor.port??3210);
          scope.defer(commands.register('editor',(ctx,args)=>{
            if(args.length)return {ok:false,code:'INVALID_ARGUMENTS',message:'Usage: /editor'};
            try{return {ok:true,data:{systemMessage:`Blueprint Studio: ${url}\nOne-time login grant (valid 60 seconds): ${authority.issue(ctx.actorId)}`}};}
            catch{return {ok:false,code:'ADMIN_REQUIRED',message:'Admin permission required'};}
          },'rp-blueprint-editor'));
          logger.info(`[rp-blueprint] loopback editor listening at ${url}`);
        }
        if(options.npcManagement){
          if(!options.admin?.authorize)throw Error('NPC management requires verified admin authority');
          const authority=new EditorAuthority(actor=>{const principal=admin.principal(actor);if(!principal)return null;return {principal,identity:JSON.stringify(adapter.sessionForActor(actor))};});
          const management=new NpcManagementService(npc,adapter,options.npcManagement.verifyIntegrity,id=>{const g=blueprints?.forNpc(id)??graph;return {id:g.id,version:g.version};});
          const http=new EditorHttpServer(authority,undefined,loadEditorAssets(options.npcManagement.assetsRoot),(op,input,p)=>op.startsWith('assets/')&&options.npcManagement?.assetLibrary?options.npcManagement.assetLibrary(op.slice(7),input,p,()=>{if(admin.principal(p.actor)!==p.principal||JSON.stringify(adapter.sessionForActor(p.actor))!==p.identity)throw Error('Asset authorization expired');}):management.execute(op,input,p));
          scope.defer(()=>{managementGrant=undefined;management.clear();options.npcManagement?.closeAssetLibrary?.();return http.close();});
          const url=await http.listen(options.npcManagement.port??13210);
          managementGrant=actor=>`NPC Management: ${url}/npcs\nOne-time login grant (valid 60 seconds): ${authority.issue(actor)}`;
          logger.info(`[rp-npc-management] isolated loopback listener ${url}/npcs`);
        }
        logger.info('[rp-dialogue] clerk graph v'+graph.version+' ready; native Activate-key transport registered');

      }});
    }
    modules.register({id:'rp-admin',dependencies:['rp-chat'],initialize(scope){
      scope.defer(()=>admin.clear());
      scope.defer(commands.register('admin',(ctx,args)=>admin.execute(ctx.actorId,args),'rp-admin',adminHints));
      scope.defer(scheduler.every(250, () => {
        try { admin.tick(); } catch { logger.error('[rp-admin] tick failed'); }
      }));
      scope.defer(scheduler.every(1000,()=>{
        try{admin.prune(adapter.onlineActors());}catch{logger.error('[rp-admin] session observation failed');}
      }));
      const native=rawMp as {on?:(event:string,callback:(user:unknown)=>void)=>unknown};
      if(options.admin&&typeof native.on==='function'){let active=true;const observe=(user:unknown)=>{if(active)admin.connectionEvent(user);};native.on('connect',observe);native.on('disconnect',observe);scope.defer(()=>{active=false;});} // Native emitter has no off API; callbacks are inert after shutdown.
    }});
    if(options.diagnostics!==false){
      const diagCfg=options.diagnostics??{};
      const diag=new RuntimeDiagnostics({
        sampleIntervalMs:diagCfg.sampleIntervalMs??1000,
        logIntervalMs:diagCfg.logIntervalMs??60_000,
        now:diagCfg.now,
        log:logger.info,
        collect:()=>({
          onlinePlayers:adapter.onlineActors().length,
          dialogueSessions:activeDialogueCount(),
          studioSessions:activeStudioCount(),
          registeredNpcs:registeredNpcCount(),
        }),
      });
      diagnostics=diag;
      modules.register({id:'rp-diagnostics',dependencies:['rp-chat'],initialize(scope){
        scope.defer(()=>diag.clear());
        scope.defer(scheduler.every(diag.intervalMs,()=>{
          try{diag.sample();}catch{diag.recordError();}
        }));
      }});
    }
  }
  return {
    adapter, identity, commands, modules, events, chat, economy, admin,
    diagnostics:():DiagnosticsSnapshot|null=>diagnostics?diagnostics.snapshot():null,
    npcIdentityReady:(actor:number)=>npcIdentityReady(actor),invalidateNpcIdentity:()=>invalidateNpcIdentity(),
    start: () => modules.boot(),
    stop: () => modules.shutdown(),
  };
}
