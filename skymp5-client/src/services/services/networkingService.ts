import { logTrace, logError } from "../../logging";
import { NeverError } from "../../lib/errors";
import { MsgType } from "../../messages";
import { SendMessageEvent } from "../events/sendMessageEvent";
import { SendMessageWithRefrIdEvent } from "../events/sendMessageWithRefrIdEvent";
import { AnyMessage } from "../messages/anyMessage";
import { ClientListener, CombinedController, Sp } from "./clientListener";
import { RemoteServer } from "./remoteServer";
import { SendRawMessageEvent } from "../events/sendRawMessageEvent";
import { canSendDuringSpawnResume, isSpawnResumeHeld } from "./spawnResume";
import { isMainPlayClientBuild, mainPlayEndpoint, verifyMainServerFormIdsSync } from './mainServerFormIdProfile';
import type { StaticFormIdMapping } from './staticFormIdMapping';
import { remapStaticFormIds } from './staticFormIdMessages';

export class NetworkingService extends ClientListener {
  private staticIds?: StaticFormIdMapping;
  private mainVerification: 'idle' | 'pending' | 'failed' = 'idle';
  private mainConnectionRequested = false;

  constructor(private sp: Sp, private controller: CombinedController) {
    super();
    this.controller.on("tick", () => this.onTick());

    this.controller.emitter.on("sendMessage", (e) => this.onSendMessage(e));
    this.controller.emitter.on("sendRawMessage", (e) => this.onSendRawMessage(e));
    this.controller.emitter.on("sendMessageWithRefrId", (e) => this.onSendMessageWithRefrId(e));
  }

  private onSendMessage(e: SendMessageEvent<AnyMessage>) {
    if (!canSendDuringSpawnResume(e.message)) return;
    this.sendJson(e.message, e.reliability);
  }

  private onSendRawMessage(e: SendRawMessageEvent) {
    if (isSpawnResumeHeld()) return;
    if (isMainPlayClientBuild()) {
      logError(this, 'Raw messages are unavailable for the main-server FormID profile');
      return;
    }
    // @ts-expect-error
    this.sp.mpClientPlugin.sendRaw(e.rawMessage, e.rawMessage.byteLength, this.isReliable(e.reliability));
  }

  private onSendMessageWithRefrId(e: SendMessageWithRefrIdEvent<AnyMessage>) {
    if (!canSendDuringSpawnResume(e.message)) return;
    const refrId = e.message._refrId;

    const remoteServer = this.controller.lookupListener(RemoteServer);

    const idxInModel = refrId
      ? remoteServer.getWorldModel().forms.findIndex((f) => f && f.refrId === refrId)
      : remoteServer.getWorldModel().playerCharacterFormIdx;

    // fixes "can't get property idx of null or undefined"
    if (!remoteServer.getWorldModel().forms[idxInModel]) {
      return;
    }

    // @ts-ignore
    e.message.idx = remoteServer.getWorldModel().forms[idxInModel].idx;

    delete e.message._refrId;

    this.sendJson(e.message, e.reliability);
  }

  private sendJson(message: { t: AnyMessage['t'] }, reliability: SendMessageEvent<AnyMessage>['reliability']) {
    if (isMainPlayClientBuild()) {
      const mapping = this.staticIds;
      if (!mapping) return;
      try {
        message = remapStaticFormIds(message, mapping.toServer);
      } catch (error) {
        logError(this, `Refused outgoing FormID in message ${message.t}: ${error}`);
        return;
      }
    }
    this.sp.mpClientPlugin.send(JSON.stringify(message), this.isReliable(reliability));
  }

  formIdToServer(id: number) {
    return this.staticIds ? this.staticIds.toServer(id) : isMainPlayClientBuild() ? 0 : id;
  }

  formIdToClient(id: number) {
    return this.staticIds ? this.staticIds.toClient(id) : isMainPlayClientBuild() ? 0 : id;
  }

  connect(hostName: string, port: number) {
    this.serverAddress = { hostName, port };
    this.mainConnectionRequested = true;
    this.createClientSafe();
  }

  reconnect() {
    this.createClientSafe();
  }

  close() {
    this.mainConnectionRequested = false;
    this.sp.mpClientPlugin.destroyClient();
  }

  isConnected() {
    const connected = this.sp.mpClientPlugin.isConnected();
    // After hot reload the native socket may survive without this instance's
    // verified table. Reconnect through full verification and world sync.
    if (connected && isMainPlayClientBuild() && !this.staticIds) {
      this.close();
      return false;
    }
    return connected;
  }

  private onTick() {
    this.sp.mpClientPlugin.tick((packetType, rawContent, error) => {
      switch (packetType) {
        case "connectionAccepted":
          this.controller.emitter.emit("connectionAccepted", {});
          break;
        case "connectionDenied":
          this.controller.emitter.emit("connectionDenied", { error });
          this.reconnect();
          break;
        case "connectionFailed":
          this.controller.emitter.emit("connectionFailed", {});
          this.reconnect();
          break;
        case "disconnect":
          this.controller.emitter.emit("connectionDisconnect", {});
          this.reconnect();
          break;
        case "message":
          // TODO: in theory can be empty jsonContent and non-empty error

          let msgAny: AnyMessage;
          
          if (rawContent === null) {
            msgAny = {} as AnyMessage;
            logError(this, "null rawContent");
          } else if ((new Uint8Array(rawContent as unknown as ArrayBuffer)[0]) === 0x7b) {
            // assume json
            msgAny = JSON.parse(this.sp.decodeUtf8(rawContent as unknown as ArrayBuffer));
          } else {
            // assume raw
            if (isMainPlayClientBuild()) {
              logError(this, 'Refused raw packet for the main-server FormID profile');
              return;
            }
            const event = { rawContent: rawContent as unknown as ArrayBuffer};
            return this.controller.emitter.emit("anyRawMessage", event);
          }

          if (isMainPlayClientBuild()) {
            const mapping = this.staticIds;
            if (!mapping) return;
            try {
              msgAny = remapStaticFormIds(msgAny, mapping.toClient);
            } catch (error) {
              logError(this, `Refused incoming FormID in message ${msgAny.t}: ${error}`);
              return;
            }
          }

          if (msgAny.t === MsgType.OpenContainer) {
            const event = { message: msgAny };
            this.controller.emitter.emit("openContainerMessage", event);
            this.controller.emitter.emit("anyMessage", event);
          } else if (msgAny.t === MsgType.UpdateMovement) {
            const event = { message: msgAny };
            this.controller.emitter.emit("updateMovementMessage", event)
            this.controller.emitter.emit("anyMessage", event);
          } else if (msgAny.t === MsgType.UpdateAnimation) {
            const event = { message: msgAny };
            this.controller.emitter.emit("updateAnimationMessage", event);
            this.controller.emitter.emit("anyMessage", event);
          } else if (msgAny.t === MsgType.UpdateEquipment) {
            const event = { message: msgAny };
            this.controller.emitter.emit("updateEquipmentMessage", event);
            this.controller.emitter.emit("anyMessage", event);
          } else if (msgAny.t === MsgType.ChangeValues) {
            const event = { message: msgAny };
            this.controller.emitter.emit("changeValuesMessage", event);
            this.controller.emitter.emit("anyMessage", event);
          } else if (msgAny.t === MsgType.SpellCast) {
            const event = { message: msgAny };
            this.controller.emitter.emit("spellCastMessage", event);
            this.controller.emitter.emit("anyMessage", event);
          } else if (msgAny.t === MsgType.UpdateAnimVariables) {
            const event = { message: msgAny };
            this.controller.emitter.emit("updateAnimVariablesMessage", event);
            this.controller.emitter.emit("anyMessage", event);
          } else if (msgAny.t === MsgType.UpdateAppearance) {
            const event = { message: msgAny };
            this.controller.emitter.emit("updateAppearanceMessage", event);
            this.controller.emitter.emit("anyMessage", event);
          } else if (msgAny.t === MsgType.Teleport) {
            const event = { message: msgAny };
            this.controller.emitter.emit("teleportMessage", event);
            this.controller.emitter.emit("anyMessage", event);
          } else if (msgAny.t === MsgType.UpdateProperty) {
            const event = { message: msgAny };
            this.controller.emitter.emit("updatePropertyMessage", event);
            this.controller.emitter.emit("anyMessage", event);
          } else if (msgAny.t === MsgType.DeathStateContainer) {
            const event = { message: msgAny };
            this.controller.emitter.emit("deathStateContainerMessage", event);
            this.controller.emitter.emit("anyMessage", event);
          } else if (msgAny.t === MsgType.CreateActor) {
            const event = { message: msgAny };
            this.controller.emitter.emit("createActorMessage", event);
            this.controller.emitter.emit("anyMessage", event);
          } else if (msgAny.t === MsgType.CustomPacket) {
            const event = { message: msgAny };
            this.controller.emitter.emit("customPacketMessage", event);
            this.controller.emitter.emit("anyMessage", event);
          } else if (msgAny.t === MsgType.DestroyActor) {
            const event = { message: msgAny };
            this.controller.emitter.emit("destroyActorMessage", event);
            this.controller.emitter.emit("anyMessage", event);
          } else if (msgAny.t === MsgType.HostStart) {
            const event = { message: msgAny };
            this.controller.emitter.emit("hostStartMessage", event);
            this.controller.emitter.emit("anyMessage", event);
          } else if (msgAny.t === MsgType.HostStop) {
            const event = { message: msgAny };
            this.controller.emitter.emit("hostStopMessage", event);
            this.controller.emitter.emit("anyMessage", event);
          } else if (msgAny.t === MsgType.SetInventory) {
            const event = { message: msgAny };
            this.controller.emitter.emit("setInventoryMessage", event);
            this.controller.emitter.emit("anyMessage", event);
          } else if (msgAny.t === MsgType.SetRaceMenuOpen) {
            const event = { message: msgAny };
            this.controller.emitter.emit("setRaceMenuOpenMessage", event);
            this.controller.emitter.emit("anyMessage", event);
          } else if (msgAny.t === MsgType.SpSnippet) {
            const event = { message: msgAny };
            this.controller.emitter.emit("spSnippetMessage", event);
            this.controller.emitter.emit("anyMessage", event);
          } else if (msgAny.t === MsgType.UpdateGamemodeData) {
            const event = { message: msgAny };
            this.controller.emitter.emit("updateGamemodeDataMessage", event);
            this.controller.emitter.emit("anyMessage", event);
          } else if (msgAny.t === MsgType.Teleport2) {
            const event = { message: msgAny };
            this.controller.emitter.emit("teleportMessage2", event);
            this.controller.emitter.emit("anyMessage", event);
          } else {
            // throw new NeverError(msgAny);
            throw new Error("Unhandled MsgType " + msgAny.t);
          }
          break;
      }
    });
  }

  private createClientSafe() {
    const { hostName, port } = this.serverAddress;

    logTrace(this, "createClientSafe " + hostName + ":" + port);

    if (isMainPlayClientBuild()) {
      if (!this.mainConnectionRequested) return;
      if (hostName !== mainPlayEndpoint.host || port !== mainPlayEndpoint.port) {
        logError(this, 'The main-server build requires the configured loopback endpoint');
        return;
      }
      if (!this.staticIds) {
        if (this.mainVerification === 'idle') {
          this.mainVerification = 'pending';
          // Game.getModCount/getModName read TESDataHandler directly and work
          // in Main Menu ticks; run synchronously because JsEngine::Tick
          // (uv_run/microtasks) only runs in-game after LoadGame.
          this.controller.once('tick', () => this.verifyMainPlay());
        }
        return;
      }
    }
    if (this.serverAddress.hostName !== "" && this.serverAddress.port !== 0) {
      this.sp.mpClientPlugin.createClient(hostName, port);
    } else {
      logError(this, "createClientSafe failed");
    }
  }

  private verifyMainPlay() {
    try {
      const game = this.sp.Game;
      const names = Array.from({ length: game.getModCount() }, (_, slot) => game.getModName(slot));
      this.staticIds = verifyMainServerFormIdsSync(names);
      this.createClientSafe();
    } catch (error) {
      this.mainVerification = 'failed';
      logError(this, `Main-server plugin verification failed: ${error}`);
      this.sp.printConsole('Frostveil: ตรวจปลั๊กอินสำหรับเซิร์ฟเวอร์หลักไม่ผ่าน');
    }
  }

  private get serverAddress(): { hostName: string, port: number } {
    const res: unknown = this.sp.storage["serverAddress"];
    if (typeof res === "object") {
      const result = res as { hostName: string, port: number };
      if (typeof result.hostName === "string" && typeof result.port === "number") {
        return result;
      }
    }
    return { hostName: "", port: 0 };
  }

  private set serverAddress(newValue: { hostName: string, port: number }) {
    this.sp.storage["serverAddress"] = newValue;
  }

  private isReliable(reliability: "reliable" | "unreliable") {
    switch (reliability) {
      case "reliable":
        return true;
      case "unreliable":
        return false;
      default:
        throw new NeverError(reliability);
    }
  }
};
