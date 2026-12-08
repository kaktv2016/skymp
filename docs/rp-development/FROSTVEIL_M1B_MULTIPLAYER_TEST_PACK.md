# FROSTVEIL RP — M1-B Real 2-Client Multiplayer Certification Pack (TH / EN)

- **Document Role:** Owner In-Game Certification Runbook for `M1-B` (Real 2-Client Multiplayer Certification) & `M1-C` (Native Crash `0xC0000005` Evidence Triage)
- **Prepared Under:** `multiplayer-prep-m1a` (Revision 1)
- **Current Classification:** `M1-B` = `OWNER_PENDING / DEFERRED` (requires 2 real Skyrim SE clients on a private LAN); `0xC0000005` = `BLOCKED` (awaiting real dump/stack capture)
- **Honesty Rule:** Automated multi-actor tests (`M1-A`) prove `AUTO_VERIFIED` only and **NEVER** satisfy `MULTIPLAYER_VERIFIED`. Only real 2-client gameplay with retained logs/screenshots satisfies `M1-B`.

---

## 1. กฎความปลอดภัยก่อนทดสอบ LAN 2 เครื่อง (Private-LAN Security Rules)

> **CRITICAL — ห้ามเปิดเซิร์ฟเวอร์นี้สู่ Internet สาธารณะ (WAN) เด็ดขาด**

1. **NO NEW SKYMP GAME SERVER:** ใช้เฉพาะเซิร์ฟเวอร์ทดสอบเดิมที่ `skymp/build/dist/server` ห้ามสร้างอินสแตนซ์ใหม่หรือโปรไฟล์โลกใหม่
2. **Private LAN Only (`127.0.0.1` + Private Tunnel / Private LAN):**
   - ห้ามทำ Port Forward (`7777`, `3000`, `3210`) ออก Router/WAN
   - ระหว่างทดสอบ `offlineMode: true` ใช้ได้เฉพาะบน Private LAN ที่มีเฉพาะเครื่องของ Owner (Client A + Client B) เท่านั้น
   - พอร์ต Blueprint Studio (`127.0.0.1:3210`) และ Admin `/rpc` ถูกจำกัดไว้เฉพาะ Loopback อยู่แล้ว **ห้ามเปลี่ยน `uiListenHost` หรือเปิดพอร์ต `3210` ออก LAN/WAN**
   - **หมายเหตุสำคัญเกี่ยวกับ `listenHost`:** ทั้ง `server.cmd` (`start-server.cjs`) และ `rp-gamemode` (`src/index.ts`) บังคับตรวจ fail-closed ว่า `listenHost === "127.0.0.1"` เสมอ ดังนั้นการเชื่อมต่อ Client B จากเครื่องที่ 2 บน Private LAN ให้ใช้ **Private LAN Loopback Tunnel** (เช่น SSH port-forward หรือ WireGuard/Tailscale local-forward จากเครื่อง Client B ไปยัง `127.0.0.1:7777` และ `127.0.0.1:3000` ของเครื่อง Host) หรือหากจำเป็นต้องเปลี่ยน `listenHost` ชั่วคราวต้องทำภายใต้แผน `M1-B` ที่ได้รับอนุมัติแยกต่างหากและห้ามเปิดสู่ WAN
3. **Pre-Test Backup Required:** ก่อนเปลี่ยนค่าหรือเริ่มทดสอบ ให้สำรองโฟลเดอร์ข้อมูลปัจจุบัน (หรือใช้ backup ล่าสุดจาก `node rp-gamemode/scripts/deploy.cjs`):
   - `rp-world/`, `rp-economy/`, `rp-npcs/`, `rp-npcs-dialogues/`, `rp-npc-presets/`, `rp-blueprints/`
4. **Post-Session Verification:** หลังจบรอบทดสอบ ยืนยันว่าเซิร์ฟเวอร์ยังคงอยู่ที่ `127.0.0.1` และปลอดภัยด้วย `.\server.cmd --check`

---

## 2. การเตรียมเครื่องและการเก็บหลักฐาน (Pre-Flight, Dump & Log Capture)

### 2.1 ตรวจความพร้อมและบันทึก SHA-256 ของ Bundle + Native Binary / PDB
รันคำสั่งนี้ใน PowerShell ที่โฟลเดอร์ `skymp/`:

```powershell
.\server.cmd --check --native-dumps
```

บันทึกค่าจาก JSON output ลงในตาราง Session Header ด้านล่าง:
- `gamemode` (ชื่อไฟล์ `<sha256>.cjs`)
- `nativeArtifacts.addon.sha256` (`scam_native.node`)
- `nativeArtifacts.pdb.sha256` (`scam_native.pdb`)
- `nativeDumpsDir` (`build/rp-audit/server/native-dumps`)

### 2.2 เปิดเซิร์ฟเวอร์ในโหมดเก็บ Native Crash Dumps (Opt-In)
```powershell
.\server.cmd --native-dumps
# หรือเทียบเท่า:
# $env:FROSTVEIL_NATIVE_DUMPS = '1'; .\server.cmd
```
- โหมดนี้จะตั้งค่า `$env:FROSTVEIL_ISOLATED_NATIVE_DUMPS` ไปยัง `skymp/build/rp-audit/server/native-dumps` อัตโนมัติโดยไม่แตะระบบอื่น
- Console log ทั้งหมดรวมถึง `[rp-diag]` (tick lag `p50/p95/max`, RSS/Heap, online/dialogue/studio/NPC counts) จะถูกบันทึกแบบ append-only ที่:
  `skymp/build/rp-audit/server/server-console.log`

### 2.3 เก็บหลักฐานฝั่ง Client (ทั้ง Client A และ Client B)
เตรียมเก็บไฟล์ต่อไปนี้หลังจบรอบ (หรือทันทีเมื่อเกิด crash `0xC0000005` / disconnect):
- **Server console log:** `skymp/build/rp-audit/server/server-console.log`
- **Server native dumps (ถ้ามี):** `skymp/build/rp-audit/server/native-dumps/*.dmp`
- **Client SKSE & SkyMP logs:** `%USERPROFILE%\Documents\My Games\Skyrim Special Edition\SKSE\` (`skse64.log`, `SkyMP*.log`, `CrashLogger*.log` / `crash-*.log`)
- **Client crash minidumps (ถ้ามี):** โฟลเดอร์ `CrashDumps` หรือ Windows LocalDumps ของเครื่อง Client A / B
- **Timestamp + Action note:** จดเวลาและ action ล่าสุดก่อน crash (เช่น เข้าใกล้ NPC, กดเปิดเมนู, เปลี่ยน cell, คุย NPC พร้อมกัน)

---

## 3. Session Header (กรอกก่อนเริ่มรอบทดสอบ)

| Field | Value |
|---|---|
| Test Date / Time (ICT) | |
| Deployed Bundle (`gamemode`) | |
| `scam_native.node` SHA-256 | |
| `scam_native.pdb` SHA-256 | |
| Client A Machine / Character / Role | (Admin / Owner) |
| Client B Machine / Character / Role | (Non-Admin Player) |
| Network Topology | Private LAN (`192.168.x.x` / `10.x.x.x`) — No WAN |

---

## 4. 11 Real 2-Client Certification Scenarios (`M1-B`)

ทำเครื่องหมาย `PASS` / `FAIL` / `BLOCKED` พร้อมระบุหลักฐาน (timestamp ใน `server-console.log` และ/หรือภาพหน้าจอ)

| # | Scenario | ขั้นตอนการทดสอบ (Steps) | เกณฑ์ผ่าน (Expected Result) | Result | Evidence / Notes |
|---|---|---|---|---|---|
| **S01** | **Dual Join & Visual Identity** | Client A และ Client B เข้าเซิร์ฟเวอร์พร้อมกันใน The Rift / Riften | ทั้ง 2 เครื่องมองเห็นตัวละครของกันและกัน, ชื่อ RP/รูปลักษณ์ตรง, ไม่มี profile crossover, `[rp-diag] online=2` | `[ ]` | |
| **S02** | **Movement, Animation & Equipment Sync** | Client A เดิน/วิ่ง/หมุนตัว/สลับชุดและอาวุธ ต่อหน้า Client B และสลับบทบาท | ตำแหน่ง, ท่าทาง, และอุปกรณ์ที่สวมใส่ sync ถูกต้องทั้ง 2 ฝั่งโดยไม่ค้างหรือวาร์ปผิดปกติ | `[ ]` | |
| **S03** | **Proximity Chat (`/s`, `/w`, `/me`, `/do`) & Range Cutoff** | ทดสอบพูดใกล้กัน (< 15m), กระซิบ (< 5m), ตะโกน และเดินออกห่างเกินระยะ | ข้อความใกล้ส่งถึงทั้งคู่; ข้อความระยะสั้น/นอกระยะไม่รั่วข้ามระยะ; prefix ชื่อ RP ตรงตัวละคร | `[ ]` | |
| **S04** | **Cell-Boundary Isolation** | Client A เข้า Interior cell (เช่น Bee and Barb) ขณะที่ Client B อยู่ Exterior Riften แล้วพิมพ์ chat/emote | Client B ต้องไม่ได้รับ proximity chat จาก Interior ของ Client A และเมื่อกลับออกมา cell เดียวกันต้องเห็นกันตามปกติ | `[ ]` | |
| **S05** | **Independent Courier Jobs & Economy Ledger** | Client A และ Client B รับงาน `/job accept courier-route-1` พร้อมกัน; ให้ A ส่งงานก่อน (`/job deliver`) ขณะ B ยังถือของอยู่ | A ได้เงิน (+25) และสถานะ completed; B ยัง active และยอดเงินของ B ไม่เปลี่ยน; `rp-economy` แยกบัญชีชัดเจน | `[ ]` | |
| **S06** | **Concurrent NPC Dialogue (Same NPC)** | Client A และ Client B กดคุยกับ NPC เดียวกัน (เช่น Clerk `c7ee4c2b...`) พร้อมกันและเลือกตัวเลือกต่างกัน | ทั้ง 2 คนได้รับหน้าต่าง Dialogue แยก session/token ของตัวเอง ไม่ทับหรือปิดหน้าต่างของอีกฝั่ง; `[rp-diag] dialogue=2` | `[ ]` | |
| **S07** | **NPC Studio Live Sync + Non-Admin Fail-Closed** | Client A (Admin) เปิด `/npc studio`, เปลี่ยนชุด/ท่าทาง NPC ที่มีอยู่; Client B (Non-Admin) พิมพ์ `/npc studio` | Client B เห็นชุด/ท่าทาง NPC เปลี่ยนแบบ live; คำสั่ง `/npc studio` ของ Client B ถูกปฏิเสธ fail-closed | `[ ]` | |
| **S08** | **Inventory & World Container Sanity** | Client A และ B ตรวจสอบของในตัว, หยิบ/วางหรือสลับอุปกรณ์พร้อมกัน | ไม่มี item duplication, ของไม่สลับตัวละคร, อุปกรณ์ไม่หายเมื่อเปลี่ยน cell | `[ ]` | |
| **S09** | **Client A Disconnect & Reconnect While Client B Plays** | Client A ปิดเกมออกแล้วเข้าใหม่ ขณะที่ Client B ยังเดิน/คุย NPC/ทำงานต่อ | Client B ไม่หลุดและไม่สะดุด; session ชั่วคราวของ A ถูกล้างและเมื่อ A กลับเข้ามา ยอดเงิน/ชื่อ RP/งานเดิมอยู่ครบ | `[ ]` | |
| **S10** | **Graceful Server Restart (`Ctrl+C`) & Dual Rejoin** | หยุดเซิร์ฟเวอร์ด้วย `Ctrl+C` รอจนปิดสนิท (`PORTS_OPEN=0`), ตรวจว่าไม่มี `writer.lock` ค้าง แล้วสตาร์ทใหม่ให้ A + B เข้าพร้อมกัน | ข้อมูลตัวละคร, ยอดเงิน, NPC UUIDs, ชุด/ท่าทาง NPC, และงานค้างอยู่ครบ 100% | `[ ]` | |
| **S11** | **Controlled PvP / Combat Veto Check** | Client A และ B ทดลองโจมตีใส่กันในโซนทดสอบ (ตรวจ combat sync + combatVeto + HP/death reaction) | เซิร์ฟเวอร์ไม่ crash, ไม่เกิด `0xC0000005`, พฤติกรรม combat ตรงตาม policy ของเซิร์ฟเวอร์และบันทึก observation สำหรับ M6 | `[ ]` | |

---

## 5. 30-Minute 2-Client Soak Sheet

เปิด Client A + Client B ออนไลน์ต่อเนื่องอย่างน้อย **30 นาที** (เดินใน Riften, คุย NPC, ทำ Courier, พิมพ์ chat, เข้า-ออก interior อย่างน้อย 3 ครั้ง) และบันทึกค่า `[rp-diag]` จาก `server-console.log` ทุก 5 นาที:

| Elapsed | Timestamp (UTC) | `online` | `dialogue` | `studio` | `npcs` | `tickLagMs (p50 / p95 / max)` | `memMiB (rss / heap)` | `errors` | Observations / Disconnects / Stutter |
|---|---|---|---|---|---|---|---|---|---|
| 00 min | | | | | | | | | |
| 05 min | | | | | | | | | |
| 10 min | | | | | | | | | |
| 15 min | | | | | | | | | |
| 20 min | | | | | | | | | |
| 25 min | | | | | | | | | |
| 30 min | | | | | | | | | |

### เกณฑ์ผ่าน 30-Minute Soak (`M1-B` Exit Gate)
- `0` server crash (`0xC0000005` หรือ process exit โดยไม่ได้สั่ง)
- `0` uncommanded client disconnect ของ Client A หรือ Client B
- `memMiB` (`rss` และ `heap`) ทรงตัว (ไม่พุ่งขึ้นแบบ monotonic leak)
- `tickLagMs p95` อยู่ในเกณฑ์เสถียร (แนะนำ `< 50 ms` ในโหลด 2 ผู้เล่น) และ `errors=0`
- Graceful shutdown หลังครบ 30 นาทีผ่านสะอาด (`writer.lock` ถูกลบครบ, `PORTS_OPEN=0`)

---

## 6. หากพบ Native Crash `0xC0000005` (`M1-C` Triage Trigger)

1. **หยุดการทดสอบชั่วคราว** และอย่ารันทับไฟล์ dump/log
2. คัดลอกหลักฐานทั้งหมดไปยังโฟลเดอร์เก็บหลักฐาน (เช่น `skymp/build/rp-audit/m1c-incident-<YYYYMMDD-HHMM>/`):
   - `server-console.log`
   - ไฟล์ `.dmp` ใน `build/rp-audit/server/native-dumps/`
   - JSON output จาก `server.cmd --check --native-dumps` (เพื่อจับคู่ `scam_native.node` + `scam_native.pdb`)
   - Client SKSE / CrashLogger logs ของเครื่องที่หลุดหรือ crash
3. บันทึกใน `docs/ai/ACCEPTANCE_MATRIX.md` โดยคงสถานะ `0xC0000005` ไว้ที่ `BLOCKED` จนกว่าจะ symbolize stack trace ด้วย `scam_native.pdb`, แก้ไข root cause, และผ่านรอบ soak ซ้ำ 30 นาทีโดยไม่ crash
