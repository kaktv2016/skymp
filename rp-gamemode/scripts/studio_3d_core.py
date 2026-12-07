#!/usr/bin/env python3
"""
Frostveil NPC Studio — Real 3D Skyrim SE Thumbnail & Portrait Renderer Core.

Reads real Skyrim SE & Mod assets:
  - Loose files (meshes/, textures/) in server data, Skyrim SE Data, and configurable assetRoots
  - BSA archives (v105 LZ4 Frame for Skyrim SE & v104 Zlib for legacy/mod archives)
  - ESM/ESP/ESL binary records (ARMO, ARMA, WEAP, NPC_, HDPT, RACE) + localized STRINGS
  - NIF meshes (SSE BSTriShape / BSDynamicTriShape / BSSubIndexTriShape + LE NiTriShape)
  - DDS textures (BC1/DXT1, BC2/DXT3, BC3/DXT5, BC7, RGBA via Pillow native C decoder)

Renders studio-lit 2x supersampled 160x160 PNG thumbnails (3D item showcases & zoomed NPC face portraits).
"""

from __future__ import annotations

import hashlib
import io
import json
import math
import os
import re
import struct
import zlib
from dataclasses import dataclass, field
from pathlib import Path
from typing import Dict, List, Optional, Sequence, Tuple

import numpy as np
from PIL import Image

OFFICIAL_PLUGINS = {
    "skyrim.esm",
    "update.esm",
    "dawnguard.esm",
    "hearthfires.esm",
    "dragonborn.esm",
}

OFFICIAL_BSA_PREFIXES = (
    "skyrim -",
    "dawnguard",
    "hearthfires",
    "dragonborn",
    "update",
    "_resourcepack",
    "cc",
)


def normalize_asset_path(p: str) -> str:
    s = p.strip().replace("/", "\\").lstrip("\\").lower()
    while "\\\\" in s:
        s = s.replace("\\\\", "\\")
    return s


def thumb_key_for_desc(desc: str) -> str:
    parts = desc.strip().split(":", 1)
    if len(parts) != 2:
        raise ValueError(f"Invalid FormDesc: {desc}")
    fid = int(parts[0], 16)
    norm = f"{fid:x}:{parts[1]}".lower()
    return "item_" + hashlib.sha256(norm.encode("utf-8")).hexdigest()[:16]


# ---------------------------------------------------------------------------
# Pure-Python LZ4 Block & Frame Decompressor (for Skyrim SE BSA v105)
# ---------------------------------------------------------------------------

MAX_DECOMPRESSED_BYTES = 32 * 1024 * 1024
MAX_BSA_ENTRY_BYTES = 32 * 1024 * 1024
MAX_LOOSE_FILE_BYTES = 64 * 1024 * 1024


def decompress_zlib_bounded(data: bytes, max_out: int = MAX_DECOMPRESSED_BYTES) -> bytes:
    dobj = zlib.decompressobj()
    out = dobj.decompress(data, max_out + 1)
    if len(out) > max_out or dobj.unconsumed_tail:
        raise ValueError("Zlib output exceeded safety cap")
    return out


def decompress_lz4_block(src: bytes, out: Optional[bytearray] = None, max_out: int = MAX_DECOMPRESSED_BYTES) -> bytearray:
    n = len(src)
    i = 0
    if out is None:
        out = bytearray()
    while i < n:
        token = src[i]
        i += 1
        lit_len = token >> 4
        if lit_len == 15:
            while i < n:
                b = src[i]
                i += 1
                lit_len += b
                if b != 255:
                    break
        if lit_len:
            if i + lit_len > n:
                raise ValueError("Truncated LZ4 literal")
            out.extend(src[i : i + lit_len])
            i += lit_len
        if i >= n:
            break
        if i + 2 > n:
            raise ValueError("Truncated LZ4 offset")
        offset = src[i] | (src[i + 1] << 8)
        i += 2
        if offset == 0 or offset > len(out):
            raise ValueError(f"Invalid LZ4 offset {offset} (out={len(out)})")
        match_len = (token & 0x0F) + 4
        if (token & 0x0F) == 15:
            while i < n:
                b = src[i]
                i += 1
                match_len += b
                if b != 255:
                    break
        if len(out) + match_len > max_out:
            raise ValueError("LZ4 output exceeded safety cap")
        start = len(out) - offset
        if offset >= match_len:
            out.extend(out[start : start + match_len])
        elif offset == 1:
            out.extend(bytes([out[start]]) * match_len)
        else:
            chunk = out[start:]
            full, rem = divmod(match_len, len(chunk))
            if full:
                out.extend(chunk * full)
            if rem:
                out.extend(chunk[:rem])
    return out


def decompress_lz4_frame(data: bytes, max_out: int = MAX_DECOMPRESSED_BYTES) -> bytes:
    if len(data) < 7:
        raise ValueError("Truncated LZ4 frame")
    magic = struct.unpack_from("<I", data, 0)[0]
    if magic != 0x184D2204:
        return bytes(decompress_lz4_block(data, max_out=max_out))
    flg = data[4]
    pos = 6
    block_indep = bool(flg & 0x20)
    block_checksum = bool(flg & 0x10)
    content_size_flag = bool(flg & 0x08)
    dict_id_flag = bool(flg & 0x01)
    if content_size_flag:
        pos += 8
    if dict_id_flag:
        pos += 4
    pos += 1  # header checksum byte
    out = bytearray()
    n = len(data)
    while pos + 4 <= n:
        blk_size = struct.unpack_from("<I", data, pos)[0]
        pos += 4
        if blk_size == 0:
            break
        uncompressed = bool(blk_size & 0x80000000)
        size = blk_size & 0x7FFFFFFF
        if pos + size > n:
            raise ValueError("Truncated LZ4 frame block")
        block = data[pos : pos + size]
        pos += size
        if block_checksum:
            pos += 4
        if uncompressed:
            if len(out) + len(block) > max_out:
                raise ValueError("LZ4 frame output exceeded safety cap")
            out.extend(block)
        elif block_indep:
            rem = max_out - len(out)
            if rem <= 0:
                raise ValueError("LZ4 frame output exceeded safety cap")
            out.extend(decompress_lz4_block(block, max_out=rem))
        else:
            # Dependent LZ4 blocks can reference up to 64KB back into previously decoded blocks!
            decompress_lz4_block(block, out, max_out=max_out)
        if len(out) > max_out:
            raise ValueError("LZ4 frame output exceeded safety cap")
    return bytes(out)


# ---------------------------------------------------------------------------
# Skyrim BSA Archive Reader (v104 LE zlib + v105 SSE LZ4)
# ---------------------------------------------------------------------------

class BsaArchive:
    def __init__(self, path: Path):
        self.path = path
        self.version = 0
        self.archive_flags = 0
        self.default_compressed = False
        self.embed_names = False
        self.files: Dict[str, Tuple[int, int]] = {}  # norm_path -> (offset, raw_size_with_flag)
        self._fp = None
        self._index()

    def _index(self) -> None:
        with self.path.open("rb") as f:
            hdr = f.read(36)
            if len(hdr) < 36 or hdr[:4] != b"BSA\x00":
                return
            _, version, offset, flags, folder_count, file_count, total_folder_name_len, total_file_name_len, _ = struct.unpack("<4sIIIIIIII", hdr)
            if version not in (104, 105):
                return
            self.version = version
            self.archive_flags = flags
            self.default_compressed = bool(flags & 0x04)
            self.embed_names = bool(flags & 0x100)

            f.seek(offset)
            folder_recs: List[Tuple[int, int]] = []
            if version == 105:
                raw = f.read(folder_count * 24)
                for i in range(folder_count):
                    _, count, _, f_off = struct.unpack_from("<QIIQ", raw, i * 24)
                    folder_recs.append((count, f_off))
            else:
                raw = f.read(folder_count * 16)
                for i in range(folder_count):
                    _, count, f_off = struct.unpack_from("<QII", raw, i * 16)
                    folder_recs.append((count, f_off))

            file_blocks_start = f.tell()
            # Read folder name + file records sequentially
            entries: List[Tuple[str, int, int]] = []
            for count, _ in folder_recs:
                if flags & 0x01:
                    name_len = f.read(1)[0]
                    folder_name = f.read(name_len).rstrip(b"\x00").decode("latin1", errors="ignore")
                else:
                    folder_name = ""
                rec_bytes = f.read(count * 16)
                for j in range(count):
                    _, size, f_off = struct.unpack_from("<QII", rec_bytes, j * 16)
                    entries.append((folder_name, size, f_off))

            if flags & 0x02:
                names_blob = f.read(total_file_name_len)
                file_names = names_blob.split(b"\x00")
            else:
                file_names = []

            limit = min(len(entries), len(file_names))
            for idx in range(limit):
                folder_name, size, f_off = entries[idx]
                fname = file_names[idx].decode("latin1", errors="ignore")
                full = f"{folder_name}\\{fname}" if folder_name else fname
                self.files[normalize_asset_path(full)] = (f_off, size)

    def has(self, norm_path: str) -> bool:
        return norm_path in self.files

    def read(self, norm_path: str) -> Optional[bytes]:
        rec = self.files.get(norm_path)
        if rec is None:
            return None
        f_off, raw_size = rec
        is_compressed = self.default_compressed ^ bool(raw_size & 0x40000000)
        size = raw_size & 0x3FFFFFFF
        if size <= 0 or size > MAX_BSA_ENTRY_BYTES:
            return None
        if self._fp is None:
            self._fp = self.path.open("rb")
        self._fp.seek(f_off)
        payload = self._fp.read(size)
        if self.embed_names and payload:
            nlen = payload[0]
            payload = payload[1 + nlen :]
        if not is_compressed:
            return payload
        if len(payload) < 4:
            return None
        uncomp_size = struct.unpack_from("<I", payload, 0)[0]
        if uncomp_size > MAX_DECOMPRESSED_BYTES:
            return None
        comp = payload[4:]
        if self.version == 105:
            return decompress_lz4_frame(comp, max_out=MAX_DECOMPRESSED_BYTES)
        return decompress_zlib_bounded(comp, max_out=MAX_DECOMPRESSED_BYTES)

    def close(self) -> None:
        if self._fp is not None:
            try:
                self._fp.close()
            except Exception:
                pass
            self._fp = None


# ---------------------------------------------------------------------------
# Mod-Aware Skyrim VFS (Loose Files -> Mod BSAs -> Official BSAs)
# ---------------------------------------------------------------------------

def detect_steam_skyrim_data() -> Optional[Path]:
    candidates: List[Path] = []
    if os.name == "nt":
        try:
            import winreg
            with winreg.OpenKey(winreg.HKEY_CURRENT_USER, r"Software\Valve\Steam") as k:
                steam_path, _ = winreg.QueryValueEx(k, "SteamPath")
                if steam_path:
                    candidates.append(Path(steam_path) / "steamapps" / "common" / "Skyrim Special Edition" / "Data")
                    vdf = Path(steam_path) / "steamapps" / "libraryfolders.vdf"
                    if vdf.exists():
                        txt = vdf.read_text(encoding="utf-8", errors="ignore")
                        for m in re.finditer(r'"path"\s+"([^"]+)"', txt):
                            lib = Path(m.group(1).replace("\\\\", "\\"))
                            candidates.append(lib / "steamapps" / "common" / "Skyrim Special Edition" / "Data")
        except Exception:
            pass
    for p in candidates:
        if p.is_dir():
            return p
    return None


def resolve_asset_roots(server_dir: Path, extra_roots: Optional[Sequence[str]] = None) -> List[Path]:
    roots: List[Path] = []
    seen = set()

    def add(p: Optional[Path]) -> None:
        if not p:
            return
        try:
            rp = p.resolve()
        except Exception:
            return
        key = str(rp).lower()
        if key not in seen and rp.is_dir():
            seen.add(key)
            roots.append(rp)

    # 1. Explicit caller / env / config mod roots (highest priority for MO2 / staging overrides)
    if extra_roots:
        for r in extra_roots:
            if r:
                add(Path(r))
    env_dirs = os.environ.get("FROSTVEIL_ASSET_DIRS", "")
    if env_dirs:
        for part in env_dirs.split(os.pathsep):
            if part.strip():
                add(Path(part.strip()))
    # Read config OUTSIDE public webroot data/ so local assetRoots are never served over HTTP!
    cfg_path = server_dir / "studio-thumbs-config.json"
    if cfg_path.is_file():
        try:
            cfg = json.loads(cfg_path.read_text(encoding="utf-8"))
            for r in cfg.get("assetRoots", []):
                if isinstance(r, str) and r.strip():
                    add(Path(r.strip()))
        except Exception:
            pass

    # 2. Server data folder & steam runtime folder
    add(server_dir / "data")
    add(server_dir / "data" / "steam-runtime-1.6.1170")

    # 3. Local Skyrim SE Data directory (auto-discovered from Steam)
    add(detect_steam_skyrim_data())
    return roots


class SkyrimVFS:
    def __init__(self, roots: Sequence[Path]):
        self.roots = list(roots)
        self.bsas: List[BsaArchive] = []
        self._load_bsas()

    def _load_bsas(self) -> None:
        mod_bsas: List[Path] = []
        official_bsas: List[Path] = []
        seen = set()
        for root in self.roots:
            try:
                for p in sorted(root.glob("*.bsa")):
                    lname = p.name.lower()
                    if lname in seen:
                        continue
                    seen.add(lname)
                    # Skip audio/voices/shaders/animations BSAs for fast boot
                    if any(skip in lname for skip in ("sounds", "voices", "shaders", "animations")):
                        continue
                    if lname.startswith(OFFICIAL_BSA_PREFIXES):
                        official_bsas.append(p)
                    else:
                        mod_bsas.append(p)
            except Exception:
                continue
        # Mod BSAs first so mod overrides win over official BSAs
        for p in mod_bsas + official_bsas:
            try:
                arc = BsaArchive(p)
                if arc.files:
                    self.bsas.append(arc)
            except Exception:
                continue

    def read(self, rel_path: str) -> Optional[bytes]:
        if not rel_path or "\x00" in rel_path or ":" in rel_path:
            return None
        norm = normalize_asset_path(rel_path)
        if not norm or ".." in norm or norm.startswith("\\"):
            return None
        rel_os = norm.replace("\\", os.sep)
        if Path(rel_os).is_absolute():
            return None
        # Priority 1: Loose files (strictly confined inside each root via realpath/is_relative_to + size cap)
        for root in self.roots:
            cand = root / rel_os
            try:
                cand_res = cand.resolve(strict=True)
                if not cand_res.is_relative_to(root) or not cand_res.is_file():
                    continue
                if cand_res.stat().st_size > MAX_LOOSE_FILE_BYTES:
                    continue
                return cand_res.read_bytes()
            except Exception:
                pass
        # Priority 2 & 3: Mod BSAs then Official BSAs
        for arc in self.bsas:
            if arc.has(norm):
                try:
                    data = arc.read(norm)
                    if data is not None:
                        return data
                except Exception:
                    pass
        return None

    def close(self) -> None:
        for arc in self.bsas:
            arc.close()


# ---------------------------------------------------------------------------
# Skyrim ESM / ESP / ESL Binary Record Indexer
# ---------------------------------------------------------------------------

def parse_strings_table(blob: bytes) -> Dict[int, str]:
    if len(blob) < 8:
        return {}
    count, data_size = struct.unpack_from("<II", blob, 0)
    dir_end = 8 + count * 8
    if dir_end > len(blob):
        return {}
    out: Dict[int, str] = {}
    for i in range(count):
        str_id, rel_off = struct.unpack_from("<II", blob, 8 + i * 8)
        abs_off = dir_end + rel_off
        if abs_off >= len(blob):
            continue
        end = blob.find(b"\x00", abs_off)
        if end < 0:
            end = len(blob)
        txt = blob[abs_off:end].decode("utf-8", errors="ignore").strip()
        if txt:
            out[str_id] = txt
    return out


def iter_subrecords(payload: bytes):
    pos = 0
    n = len(payload)
    pending_xxxx = None
    while pos + 6 <= n:
        stype = payload[pos : pos + 4]
        slen = struct.unpack_from("<H", payload, pos + 4)[0]
        pos += 6
        if stype == b"XXXX" and slen == 4 and pos + 4 <= n:
            pending_xxxx = struct.unpack_from("<I", payload, pos)[0]
            pos += 4
            continue
        if pending_xxxx is not None:
            slen = pending_xxxx
            pending_xxxx = None
        if pos + slen > n:
            break
        yield stype, payload[pos : pos + slen]
        pos += slen


def decode_cstr(b: bytes) -> str:
    return b.split(b"\x00", 1)[0].decode("latin1", errors="ignore").strip()


@dataclass
class ArmorRec:
    form_id: int
    local_id: int
    plugin: str
    name: str
    edid: str
    bod2_mask: int
    world_model: str
    world_model_f: str
    arma_ids: List[int] = field(default_factory=list)
    playable: bool = True


@dataclass
class ArmaRec:
    form_id: int
    model_m: str
    model_f: str
    race_id: int
    txst_m: int = 0
    txst_f: int = 0


@dataclass
class WeaponRec:
    form_id: int
    local_id: int
    plugin: str
    name: str
    edid: str
    model: str
    playable: bool = True


@dataclass
class HeadpartRec:
    form_id: int
    edid: str
    model: str
    part_type: int
    flags: int
    txst_id: int = 0


@dataclass
class NpcRec:
    form_id: int
    local_id: int
    plugin: str
    name: str
    edid: str
    is_female: bool
    race_id: int
    hair_color_id: int
    skin_rgb: Optional[Tuple[int, int, int]]
    headpart_ids: List[int] = field(default_factory=list)


class EspIndex:
    """Indexes ARMO, ARMA, WEAP, NPC_, HDPT, TXST, CLFM across the entire Skyrim load order."""

    def __init__(self, load_order: Sequence[Path], vfs: SkyrimVFS, wanted_groups: Optional[set] = None):
        self.load_order = [p for p in load_order if p.is_file()]
        self.vfs = vfs
        self.wanted_groups = wanted_groups or {b"ARMO", b"ARMA", b"WEAP", b"NPC_", b"HDPT", b"TXST", b"CLFM"}
        self.plugin_index: Dict[str, int] = {}
        self.armors: Dict[int, ArmorRec] = {}
        self.armas: Dict[int, ArmaRec] = {}
        self.weapons: Dict[int, WeaponRec] = {}
        self.headparts: Dict[int, HeadpartRec] = {}
        self.npcs: Dict[int, NpcRec] = {}
        self.txsts: Dict[int, str] = {}  # TXST formId -> diffuse texture path
        self.colors: Dict[int, Tuple[int, int, int]] = {}  # CLFM formId -> RGB
        self.desc_to_id: Dict[str, int] = {}
        self._build()

    def _load_strings(self, plugin_name: str) -> Dict[int, str]:
        stem = Path(plugin_name).stem
        blob = self.vfs.read(f"strings\\{stem}_english.strings")
        return parse_strings_table(blob) if blob else {}

    def _build(self) -> None:
        # Assign load-order slot indices (standard 0..253, light ESL 0xFE000..)
        std_idx = 0
        esl_idx = 0
        plugin_slots: List[Tuple[Path, int, bool]] = []
        for p in self.load_order:
            is_esl = p.suffix.lower() == ".esl"
            if not is_esl:
                try:
                    with p.open("rb") as f:
                        hdr = f.read(24)
                        if len(hdr) >= 12 and hdr[:4] == b"TES4":
                            flags = struct.unpack_from("<I", hdr, 8)[0]
                            if flags & 0x0200:
                                is_esl = True
                except Exception:
                    pass
            if is_esl:
                slot = 0xFE000000 | (esl_idx << 12)
                esl_idx += 1
            else:
                slot = std_idx << 24
                std_idx += 1
            self.plugin_index[p.name.lower()] = slot
            plugin_slots.append((p, slot, is_esl))

        wanted_groups = self.wanted_groups
        for p, slot, is_esl in plugin_slots:
            self._parse_plugin(p, slot, is_esl, wanted_groups)

    def _map_fid(self, raw_fid: int, masters: List[str], self_slot: int, self_is_esl: bool) -> int:
        if raw_fid == 0:
            return 0
        idx = (raw_fid >> 24) & 0xFF
        local = raw_fid & 0x00FFFFFF
        if idx < len(masters):
            m_slot = self.plugin_index.get(masters[idx].lower())
            if m_slot is not None:
                if (m_slot >> 24) == 0xFE:
                    return m_slot | (local & 0xFFF)
                return m_slot | local
            return raw_fid
        if self_is_esl:
            return self_slot | (local & 0xFFF)
        return self_slot | local

    def _parse_plugin(self, path: Path, self_slot: int, self_is_esl: bool, wanted: set) -> None:
        data = path.read_bytes()
        n = len(data)
        if n < 24 or data[:4] != b"TES4":
            return
        tes4_size, tes4_flags = struct.unpack_from("<II", data, 4)
        localized = bool(tes4_flags & 0x80)
        strings = self._load_strings(path.name) if localized else {}
        masters: List[str] = []
        for stype, sdata in iter_subrecords(data[24 : 24 + tes4_size]):
            if stype == b"MAST":
                masters.append(decode_cstr(sdata))

        pos = 24 + tes4_size
        plugin_name = path.name
        while pos + 24 <= n:
            tag = data[pos : pos + 4]
            if tag == b"GRUP":
                gsize = struct.unpack_from("<I", data, pos + 4)[0]
                label = data[pos + 8 : pos + 12]
                gtype = struct.unpack_from("<I", data, pos + 12)[0]
                if gsize < 24:
                    break
                if gtype == 0 and label not in wanted:
                    pos += gsize
                    continue
                self._scan_group(data, pos + 24, min(n, pos + gsize), wanted, masters, self_slot, self_is_esl, plugin_name, localized, strings)
                pos += gsize
            else:
                rsize = struct.unpack_from("<I", data, pos + 4)[0]
                pos += 24 + rsize

    def _scan_group(
        self,
        data: bytes,
        start: int,
        end: int,
        wanted: set,
        masters: List[str],
        self_slot: int,
        self_is_esl: bool,
        plugin_name: str,
        localized: bool,
        strings: Dict[int, str],
    ) -> None:
        pos = start
        while pos + 24 <= end:
            tag = data[pos : pos + 4]
            if tag == b"GRUP":
                gsize = struct.unpack_from("<I", data, pos + 4)[0]
                if gsize < 24:
                    break
                pos += gsize
                continue
            rsize, rflags, raw_fid = struct.unpack_from("<III", data, pos + 4)
            rec_start = pos + 24
            rec_end = rec_start + rsize
            pos = rec_end
            if tag not in wanted or rec_end > end:
                continue
            payload = data[rec_start:rec_end]
            if rflags & 0x00040000:
                if len(payload) < 4:
                    continue
                try:
                    payload = decompress_zlib_bounded(payload[4:], max_out=16 * 1024 * 1024)
                except Exception:
                    continue

            fid = self._map_fid(raw_fid, masters, self_slot, self_is_esl)
            is_local_rec = ((raw_fid >> 24) & 0xFF) >= len(masters)
            local_id = (raw_fid & 0xFFF) if (is_local_rec and self_is_esl) else (raw_fid & 0xFFFFFF)
            rec_plugin = plugin_name if is_local_rec else (masters[(raw_fid >> 24) & 0xFF] if ((raw_fid >> 24) & 0xFF) < len(masters) else plugin_name)

            def read_full(b: bytes) -> str:
                if localized and len(b) == 4:
                    sid = struct.unpack_from("<I", b, 0)[0]
                    return strings.get(sid, "")
                return b.split(b"\x00", 1)[0].decode("utf-8", errors="ignore").strip()

            if tag == b"ARMO":
                edid = ""
                name = ""
                bod2_mask = 0
                mod2 = ""
                mod4 = ""
                armas: List[int] = []
                non_playable = bool(rflags & 0x00000004)
                for st, sd in iter_subrecords(payload):
                    if st == b"EDID":
                        edid = decode_cstr(sd)
                    elif st == b"FULL":
                        name = read_full(sd)
                    elif st in (b"BOD2", b"BODT") and len(sd) >= 4:
                        bod2_mask = struct.unpack_from("<I", sd, 0)[0]
                        if st == b"BODT" and len(sd) >= 8:
                            if sd[4] & 0x10:
                                non_playable = True
                        elif st == b"BOD2" and len(sd) >= 8:
                            pass
                    elif st == b"MOD2":
                        mod2 = decode_cstr(sd)
                    elif st == b"MOD4":
                        mod4 = decode_cstr(sd)
                    elif st == b"MODL" and len(sd) == 4:
                        armas.append(self._map_fid(struct.unpack_from("<I", sd, 0)[0], masters, self_slot, self_is_esl))
                self.armors[fid] = ArmorRec(
                    form_id=fid,
                    local_id=local_id,
                    plugin=rec_plugin,
                    name=name,
                    edid=edid,
                    bod2_mask=bod2_mask,
                    world_model=mod2,
                    world_model_f=mod4,
                    arma_ids=armas,
                    playable=not non_playable and bool(name),
                )
                self.desc_to_id[f"{local_id:x}:{rec_plugin.lower()}"] = fid

            elif tag == b"ARMA":
                mod2 = ""
                mod3 = ""
                race_id = 0
                txst_m = 0
                txst_f = 0
                for st, sd in iter_subrecords(payload):
                    if st == b"MOD2":
                        mod2 = decode_cstr(sd)
                    elif st == b"MOD3":
                        mod3 = decode_cstr(sd)
                    elif st == b"RNAM" and len(sd) == 4:
                        race_id = self._map_fid(struct.unpack_from("<I", sd, 0)[0], masters, self_slot, self_is_esl)
                    elif st == b"NAM0" and len(sd) == 4:
                        txst_m = self._map_fid(struct.unpack_from("<I", sd, 0)[0], masters, self_slot, self_is_esl)
                    elif st == b"NAM1" and len(sd) == 4:
                        txst_f = self._map_fid(struct.unpack_from("<I", sd, 0)[0], masters, self_slot, self_is_esl)
                self.armas[fid] = ArmaRec(form_id=fid, model_m=mod2, model_f=mod3, race_id=race_id, txst_m=txst_m, txst_f=txst_f)

            elif tag == b"WEAP":
                edid = ""
                name = ""
                model = ""
                non_playable = bool(rflags & 0x00000004)
                for st, sd in iter_subrecords(payload):
                    if st == b"EDID":
                        edid = decode_cstr(sd)
                    elif st == b"FULL":
                        name = read_full(sd)
                    elif st == b"MODL":
                        model = decode_cstr(sd)
                    elif st == b"DNAM" and len(sd) >= 36:
                        flags2 = struct.unpack_from("<I", sd, 32)[0]
                        if flags2 & 0x00000080:
                            non_playable = True
                self.weapons[fid] = WeaponRec(
                    form_id=fid,
                    local_id=local_id,
                    plugin=rec_plugin,
                    name=name,
                    edid=edid,
                    model=model,
                    playable=not non_playable and bool(name) and bool(model),
                )
                self.desc_to_id[f"{local_id:x}:{rec_plugin.lower()}"] = fid

            elif tag == b"HDPT":
                edid = ""
                model = ""
                part_type = 0
                hflags = 0
                txst_id = 0
                for st, sd in iter_subrecords(payload):
                    if st == b"EDID":
                        edid = decode_cstr(sd)
                    elif st == b"MODL":
                        model = decode_cstr(sd)
                    elif st == b"PNAM" and len(sd) >= 4:
                        part_type = struct.unpack_from("<I", sd, 0)[0]
                    elif st == b"DATA" and len(sd) >= 1:
                        hflags = sd[0]
                    elif st == b"TNAM" and len(sd) == 4:
                        txst_id = self._map_fid(struct.unpack_from("<I", sd, 0)[0], masters, self_slot, self_is_esl)
                self.headparts[fid] = HeadpartRec(form_id=fid, edid=edid, model=model, part_type=part_type, flags=hflags, txst_id=txst_id)

            elif tag == b"TXST":
                for st, sd in iter_subrecords(payload):
                    if st == b"TX00":
                        tpath = decode_cstr(sd)
                        if tpath:
                            self.txsts[fid] = tpath
                        break

            elif tag == b"CLFM":
                for st, sd in iter_subrecords(payload):
                    if st == b"CNAM" and len(sd) >= 3:
                        self.colors[fid] = (sd[0], sd[1], sd[2])
                        break

            elif tag == b"NPC_":
                edid = ""
                name = ""
                is_female = False
                race_id = 0
                hair_color_id = 0
                skin_rgb = None
                hparts: List[int] = []
                for st, sd in iter_subrecords(payload):
                    if st == b"EDID":
                        edid = decode_cstr(sd)
                    elif st == b"FULL":
                        name = read_full(sd)
                    elif st == b"ACBS" and len(sd) >= 4:
                        acbs_flags = struct.unpack_from("<I", sd, 0)[0]
                        is_female = bool(acbs_flags & 0x01)
                    elif st == b"RNAM" and len(sd) == 4:
                        race_id = self._map_fid(struct.unpack_from("<I", sd, 0)[0], masters, self_slot, self_is_esl)
                    elif st == b"HCLF" and len(sd) == 4:
                        hair_color_id = self._map_fid(struct.unpack_from("<I", sd, 0)[0], masters, self_slot, self_is_esl)
                    elif st == b"QNAM" and len(sd) >= 12:
                        r, g, b = struct.unpack_from("<fff", sd, 0)
                        skin_rgb = (int(max(0, min(255, r * 255))), int(max(0, min(255, g * 255))), int(max(0, min(255, b * 255))))
                    elif st == b"PNAM" and len(sd) == 4:
                        hparts.append(self._map_fid(struct.unpack_from("<I", sd, 0)[0], masters, self_slot, self_is_esl))
                self.npcs[fid] = NpcRec(
                    form_id=fid,
                    local_id=local_id,
                    plugin=rec_plugin,
                    name=name,
                    edid=edid,
                    is_female=is_female,
                    race_id=race_id,
                    hair_color_id=hair_color_id,
                    skin_rgb=skin_rgb,
                    headpart_ids=hparts,
                )
                self.desc_to_id[f"{local_id:x}:{rec_plugin.lower()}"] = fid

    def resolve_desc(self, desc: str) -> Optional[int]:
        parts = desc.strip().split(":", 1)
        if len(parts) != 2:
            return None
        key = f"{int(parts[0], 16):x}:{parts[1].lower()}"
        return self.desc_to_id.get(key)

    def resolve_item_nif(self, fid: int, slot: str) -> Tuple[Optional[str], Optional[str]]:
        """Returns (nif_path_with_meshes_prefix, override_diffuse_tex_or_none)."""
        if fid in self.weapons:
            w = self.weapons[fid]
            if w.model:
                return _ensure_meshes_prefix(w.model), None
            return None, None
        if fid in self.armors:
            a = self.armors[fid]
            # For accessories (rings/amulets), world ground model is nicely isolated;
            # For head/body/hands/feet/shields, prefer worn ARMA 3D mesh so it stands upright like a showcase!
            prefer_world = slot == "accessory"
            arma_candidates: List[Tuple[str, Optional[str]]] = []
            for aid in a.arma_ids:
                arma = self.armas.get(aid)
                if not arma:
                    continue
                mpath = arma.model_m or arma.model_f
                tx_id = arma.txst_m if arma.model_m else arma.txst_f
                tx_override = self.txsts.get(tx_id) if tx_id else None
                if mpath:
                    # Prefer non-beast race (Nord/Human default or 0x13746/0x19)
                    score = 0 if arma.race_id in (0x13746, 0x19, 0x13744, 0) else 1
                    arma_candidates.append((score, _ensure_meshes_prefix(mpath), tx_override))
            arma_candidates.sort(key=lambda x: x[0])

            world = a.world_model or a.world_model_f
            if prefer_world and world:
                return _ensure_meshes_prefix(world), None
            if arma_candidates:
                return arma_candidates[0][1], arma_candidates[0][2]
            if world:
                return _ensure_meshes_prefix(world), None
        return None, None


def _ensure_meshes_prefix(p: str) -> str:
    n = normalize_asset_path(p)
    return n if n.startswith("meshes\\") else "meshes\\" + n


def _ensure_textures_prefix(p: str) -> str:
    n = normalize_asset_path(p)
    return n if n.startswith("textures\\") else "textures\\" + n


# ---------------------------------------------------------------------------
# Skyrim SE & LE NIF Mesh Parser
# ---------------------------------------------------------------------------

@dataclass
class MeshPart:
    name: str
    vertices: np.ndarray      # (N, 3) float32
    normals: np.ndarray       # (N, 3) float32
    uvs: Optional[np.ndarray] # (N, 2) float32
    triangles: np.ndarray     # (M, 3) int32
    diffuse_tex: str = ""
    shader_type: int = 0
    shader_flags1: int = 0
    shader_flags2: int = 0
    tint_color: Optional[Tuple[float, float, float]] = None
    alpha_test: bool = False
    is_hair: bool = False
    is_skin: bool = False
    is_eyes: bool = False


class _Buf:
    __slots__ = ("data", "pos", "n")

    def __init__(self, data: bytes):
        self.data = data
        self.pos = 0
        self.n = len(data)

    def u8(self) -> int:
        v = self.data[self.pos]
        self.pos += 1
        return v

    def u16(self) -> int:
        v = struct.unpack_from("<H", self.data, self.pos)[0]
        self.pos += 2
        return v

    def u32(self) -> int:
        v = struct.unpack_from("<I", self.data, self.pos)[0]
        self.pos += 4
        return v

    def i32(self) -> int:
        v = struct.unpack_from("<i", self.data, self.pos)[0]
        self.pos += 4
        return v

    def f32(self) -> float:
        v = struct.unpack_from("<f", self.data, self.pos)[0]
        self.pos += 4
        return v

    def raw(self, k: int) -> bytes:
        s = self.data[self.pos : self.pos + k]
        self.pos += k
        return s

    def skip(self, k: int) -> None:
        self.pos += k

    def sized_str(self) -> str:
        k = self.u32()
        return self.raw(k).decode("latin1", errors="ignore")


def _parse_av_object_header(r: _Buf, strings: List[str]) -> Tuple[str, int, np.ndarray, np.ndarray, float]:
    name_idx = r.i32()
    name = strings[name_idx] if 0 <= name_idx < len(strings) else ""
    num_extra = r.u32()
    r.skip(num_extra * 4)
    r.skip(4)  # controller ref
    flags = r.u32()
    tx, ty, tz = struct.unpack_from("<fff", r.data, r.pos)
    r.pos += 12
    rot = np.frombuffer(r.data, dtype="<f4", count=9, offset=r.pos).reshape(3, 3).copy()
    r.pos += 36
    scale = r.f32()
    return name, flags, np.array([tx, ty, tz], dtype=np.float32), rot, float(scale)


def _decode_bstrishape_verts(raw_v: bytes, num_verts: int, vdesc: int) -> Tuple[np.ndarray, Optional[np.ndarray], Optional[np.ndarray]]:
    vsize = (vdesc & 0xF) * 4
    uv_off = ((vdesc >> 8) & 0xF) * 4
    norm_off = ((vdesc >> 16) & 0xF) * 4
    vflags = (vdesc >> 44) & 0xFFFF
    has_vert = bool(vflags & 0x001)
    has_uv = bool(vflags & 0x002)
    has_norm = bool(vflags & 0x008)
    full_prec = bool(vflags & 0x400) or (has_uv and uv_off >= 16) or (not has_uv and has_norm and norm_off >= 16)

    if vsize <= 0 or num_verts <= 0 or len(raw_v) < num_verts * vsize:
        return np.zeros((0, 3), dtype=np.float32), None, None

    arr = np.frombuffer(raw_v[: num_verts * vsize], dtype=np.uint8).reshape(num_verts, vsize)
    if has_vert:
        if full_prec and vsize >= 12:
            verts = arr[:, 0:12].copy().view("<f4").reshape(num_verts, 3)
        elif vsize >= 6:
            verts = arr[:, 0:6].copy().view("<f2").astype(np.float32).reshape(num_verts, 3)
        else:
            verts = np.zeros((num_verts, 3), dtype=np.float32)
    else:
        # BSDynamicTriShape omits VF_VERTEX in NiSkinPartition and provides float4 positions in dynamic data!
        verts = np.zeros((num_verts, 3), dtype=np.float32)

    uvs = None
    if has_uv and uv_off + 4 <= vsize:
        uvs = arr[:, uv_off : uv_off + 4].copy().view("<f2").astype(np.float32).reshape(num_verts, 2)

    normals = None
    if has_norm and norm_off + 3 <= vsize:
        nb = arr[:, norm_off : norm_off + 3].astype(np.float32)
        normals = (nb / 255.0) * 2.0 - 1.0
        nlen = np.linalg.norm(normals, axis=1, keepdims=True)
        normals = np.divide(normals, np.maximum(nlen, 1e-6))

    return verts, uvs, normals


def _parse_skin_partition_sse(br: _Buf, user_ver2: int) -> Tuple[np.ndarray, Optional[np.ndarray], Optional[np.ndarray], np.ndarray]:
    num_parts = br.u32()
    if num_parts == 0 or num_parts > 128:
        return np.zeros((0, 3), dtype=np.float32), None, None, np.zeros((0, 3), dtype=np.int32)
    if user_ver2 >= 100:
        data_size = br.u32()
        vsize = br.u32()
        vdesc = struct.unpack_from("<Q", br.data, br.pos)[0]
        br.pos += 8
        num_verts = (data_size // vsize) if vsize > 0 else 0
        vraw = br.raw(min(data_size, max(0, br.n - br.pos)))
        verts, uvs, normals = _decode_bstrishape_verts(vraw, num_verts, vdesc)
        all_tris: List[np.ndarray] = []
        for _ in range(num_parts):
            if br.pos + 10 > br.n:
                break
            nv = br.u16()
            nt = br.u16()
            nb = br.u16()
            nstrips = br.u16()
            nweights = br.u16()
            br.skip(nb * 2)  # bones
            has_vmap = br.u8()
            vmap = None
            if has_vmap:
                vmap = np.frombuffer(br.raw(nv * 2), dtype="<u2").astype(np.int32)
            has_vw = br.u8()
            if has_vw:
                br.skip(nv * nweights * 4)
            strip_lens = [br.u16() for _ in range(nstrips)]
            has_faces = br.u8()
            local_tris = None
            if has_faces:
                if nstrips > 0:
                    for sl in strip_lens:
                        strip = np.frombuffer(br.raw(sl * 2), dtype="<u2").astype(np.int32)
                        if len(strip) >= 3:
                            t_list = []
                            for k in range(len(strip) - 2):
                                a, b, c = strip[k], strip[k + 1], strip[k + 2]
                                if a != b and b != c and a != c:
                                    t_list.append((a, b, c) if (k & 1) == 0 else (a, c, b))
                            if t_list:
                                arr_t = np.array(t_list, dtype=np.int32)
                                all_tris.append(vmap[arr_t] if vmap is not None else arr_t)
                elif nt > 0:
                    local_tris = np.frombuffer(br.raw(nt * 6), dtype="<u2").astype(np.int32).reshape(nt, 3)
            has_bi = br.u8()
            if has_bi:
                br.skip(nv * nweights)
            # SSE v100 tail: unknownShort(2) + vertexDesc(8) + trueTriangles(nt*6 if nstrips==0)
            if br.pos + 10 <= br.n:
                _unk = br.u16()
                _pvdesc = struct.unpack_from("<Q", br.data, br.pos)[0]
                br.pos += 8
                if nt > 0 and nstrips == 0 and br.pos + nt * 6 <= br.n:
                    t_true = np.frombuffer(br.raw(nt * 6), dtype="<u2").astype(np.int32).reshape(nt, 3)
                    all_tris.append(t_true)
                elif local_tris is not None:
                    all_tris.append(vmap[local_tris] if vmap is not None else local_tris)
            elif local_tris is not None:
                all_tris.append(vmap[local_tris] if vmap is not None else local_tris)
        tris = np.concatenate(all_tris, axis=0) if all_tris else np.zeros((0, 3), dtype=np.int32)
        return verts, uvs, normals, tris
    return np.zeros((0, 3), dtype=np.float32), None, None, np.zeros((0, 3), dtype=np.int32)


def parse_nif_meshes(nif_bytes: bytes, override_diffuse: Optional[str] = None) -> List[MeshPart]:
    if not nif_bytes or len(nif_bytes) < 64:
        return []
    nl = nif_bytes.find(b"\n")
    if nl < 0 or nl > 80:
        return []
    r = _Buf(nif_bytes)
    r.pos = nl + 1
    try:
        version = r.u32()
        endian = r.u8()
        if endian != 1:
            return []
        user_ver = r.u32()
        num_blocks = r.u32()
        user_ver2 = r.u32()
        if num_blocks == 0 or num_blocks > 16384:
            return []
        # Export Info (3 shortstrings: author, process, export)
        for _ in range(3):
            slen = r.u8()
            r.skip(slen)
        num_block_types = r.u16()
        if num_block_types == 0 or num_block_types > 1024:
            return []
        block_types = [r.sized_str() for _ in range(num_block_types)]
        block_type_idx = [r.u16() for _ in range(num_blocks)]
        if any(idx >= num_block_types for idx in block_type_idx):
            return []
        block_sizes = [r.u32() for _ in range(num_blocks)]
        num_strings = r.u32()
        if num_strings > 65536:
            return []
        _max_str_len = r.u32()
        strings = [r.sized_str() for _ in range(num_strings)]
        num_groups = r.u32()
        if num_groups > 4096:
            return []
        r.skip(num_groups * 4)
    except Exception:
        return []

    # Record byte ranges for each block
    block_ranges: List[Tuple[str, int, int]] = []
    cur = r.pos
    for bi in range(num_blocks):
        btype = block_types[block_type_idx[bi]]
        bsize = block_sizes[bi]
        block_ranges.append((btype, cur, cur + bsize))
        cur += bsize

    # Pre-parse texture sets, lighting shader props, alpha props, skin data/partitions, NiTriShapeData, and scene graph nodes
    tex_sets: Dict[int, List[str]] = {}
    shaders: Dict[int, dict] = {}
    effect_shaders: set = set()
    alphas: Dict[int, bool] = {}
    skin_instances: Dict[int, Tuple[int, int]] = {}  # block_idx -> (skin_data_ref, skin_partition_ref)
    skin_inv_transforms: Dict[int, Tuple[np.ndarray, np.ndarray, float]] = {}  # skin_data_ref -> (inv_rot, inv_trans, inv_scale)
    skin_partitions: Dict[int, Tuple[np.ndarray, Optional[np.ndarray], Optional[np.ndarray], np.ndarray]] = {}
    tri_data: Dict[int, Tuple[np.ndarray, Optional[np.ndarray], Optional[np.ndarray], np.ndarray]] = {}
    node_children: Dict[int, Tuple[str, int, np.ndarray, np.ndarray, float, List[int]]] = {}
    shapes: Dict[int, dict] = {}

    for bi, (btype, bstart, bend) in enumerate(block_ranges):
        if bend > len(nif_bytes):
            continue
        br = _Buf(nif_bytes[bstart:bend])
        try:
            if btype == "BSShaderTextureSet":
                cnt = br.u32()
                paths = [br.sized_str() for _ in range(min(cnt, 16))]
                tex_sets[bi] = paths
            elif btype == "BSEffectShaderProperty":
                effect_shaders.add(bi)
            elif btype in ("NiSkinInstance", "BSDismemberSkinInstance"):
                data_ref = br.i32()
                part_ref = br.i32()
                if part_ref >= 0:
                    skin_instances[bi] = (data_ref, part_ref)
            elif btype == "NiSkinData":
                # NiSkinData starts with SkinTransform: Rotation(36B) + Translation(12B) + Scale(4B) = 52 bytes
                if br.n >= 52:
                    srot = np.frombuffer(br.data, dtype="<f4", count=9, offset=0).reshape(3, 3).copy()
                    strans = np.frombuffer(br.data, dtype="<f4", count=3, offset=36).copy()
                    sscale = float(struct.unpack_from("<f", br.data, 48)[0])
                    if np.all(np.isfinite(srot)) and np.all(np.isfinite(strans)) and math.isfinite(sscale) and abs(sscale) > 1e-4:
                        # Inverse transform puts vertices from skin-local space into common skeleton-root bind space!
                        inv_rot = srot.T
                        inv_scale = 1.0 / sscale
                        inv_trans = -(inv_rot @ strans) * inv_scale
                        skin_inv_transforms[bi] = (inv_rot, inv_trans, inv_scale)
            elif btype == "NiSkinPartition":
                skin_partitions[bi] = _parse_skin_partition_sse(br, user_ver2)
            elif btype == "BSLightingShaderProperty":
                shader_type = br.u32()
                _name_idx = br.i32()
                num_extra = br.u32()
                br.skip(num_extra * 4)
                _ctrl = br.i32()
                sf1 = br.u32()
                sf2 = br.u32()
                br.skip(16)  # uv offset (8), uv scale (8)
                tex_ref = br.i32()
                # Skip to tint color (varies by shader type, safe bounded check)
                tint = None
                if shader_type in (5, 6) and br.pos + 56 <= br.n:
                    tr, tg, tb = struct.unpack_from("<fff", br.data, br.n - 12)
                    if all(0.0 <= c <= 2.0 and math.isfinite(c) for c in (tr, tg, tb)):
                        tint = (min(1.0, tr), min(1.0, tg), min(1.0, tb))
                shaders[bi] = {
                    "type": shader_type,
                    "sf1": sf1,
                    "sf2": sf2,
                    "tex_ref": tex_ref,
                    "tint": tint,
                }
            elif btype == "NiAlphaProperty":
                alphas[bi] = True
            elif btype in ("NiNode", "BSFadeNode", "BSFaceGenNiNode", "NiBillboardNode", "BSOrderedNode"):
                name, flags, trans, rot, scale = _parse_av_object_header(br, strings)
                if user_ver2 <= 34:
                    num_props = br.u32()
                    br.skip(num_props * 4)
                _coll = br.i32()
                num_children = br.u32()
                children = [br.i32() for _ in range(min(num_children, 512))]
                node_children[bi] = (name, flags, trans, rot, scale, children)
            elif btype in ("BSTriShape", "BSDynamicTriShape", "BSSubIndexTriShape"):
                name, flags, trans, rot, scale = _parse_av_object_header(br, strings)
                _coll = br.i32()
                br.skip(16)  # bounding sphere center(12) + radius(4)
                skin_ref = br.i32()
                shader_ref = br.i32()
                alpha_ref = br.i32()
                vdesc = struct.unpack_from("<Q", br.data, br.pos)[0]
                br.pos += 8
                # SSE BSTriShape header: num_tris(u32 or u16+u16). In Skyrim SE (uv2==100):
                # BSTriShape has num_tris(u16) + num_verts(u16) + data_size(u32) on standard meshes,
                # while BSDynamicTriShape / some meshes have num_tris(u32) + num_verts(u16) + data_size(u32).
                dyn_verts = None
                verts = np.zeros((0, 3), dtype=np.float32)
                uvs = None
                normals = None
                tris = np.zeros((0, 3), dtype=np.int32)
                if btype == "BSDynamicTriShape":
                    # BSDynamicTriShape ALWAYS ends with: dyn_data_size(u32) + dyn_verts(num_verts * 16 bytes)
                    # Header before dyn_data_size: num_tris(u16) + num_verts(u16) + data_size(u32) [or u32+u16+u32]
                    # Read num_tris(u16), num_verts(u16), data_size(u32) and verify tail exact match!
                    rem_after_vdesc = br.n - br.pos
                    parsed_dyn = False
                    for hdr_fmt in ("<IHI", "<HHI"):
                        hsz = struct.calcsize(hdr_fmt)
                        if rem_after_vdesc >= hsz + 4:
                            nt_c, nv_c, ds_c = struct.unpack_from(hdr_fmt, br.data, br.pos)
                            dyn_off = br.pos + hsz + ds_c
                            if dyn_off + 4 <= br.n:
                                dyn_size = struct.unpack_from("<I", br.data, dyn_off)[0]
                                if nv_c > 0 and dyn_size == nv_c * 16 and dyn_off + 4 + dyn_size <= br.n:
                                    # Validated exact BSDynamicTriShape layout!
                                    if ds_c > 0:
                                        vraw_off = br.pos + hsz
                                        vsize = (vdesc & 0xF) * 4
                                        vbytes_len = nv_c * vsize
                                        if vbytes_len <= ds_c:
                                            verts, uvs, normals = _decode_bstrishape_verts(br.data[vraw_off : vraw_off + vbytes_len], nv_c, vdesc)
                                            traw = br.data[vraw_off + vbytes_len : vraw_off + ds_c]
                                            if len(traw) >= nt_c * 6 and nt_c > 0:
                                                tris = np.frombuffer(traw[: nt_c * 6], dtype="<u2").astype(np.int32).reshape(nt_c, 3)
                                    dyn = np.frombuffer(br.data, dtype="<f4", count=nv_c * 4, offset=dyn_off + 4).reshape(nv_c, 4)
                                    cand = dyn[:, :3].copy()
                                    if np.all(np.isfinite(cand)) and np.max(np.abs(cand)) > 1e-4:
                                        dyn_verts = cand
                                    parsed_dyn = True
                                    break
                    if not parsed_dyn and rem_after_vdesc >= 12:
                        # Fallback: scan for trailing dyn_size matching remaining bytes
                        for probe in range(br.pos + 6, min(br.n - 4, br.pos + 24), 2):
                            ds_val = struct.unpack_from("<I", br.data, probe)[0]
                            if ds_val >= 48 and ds_val % 16 == 0 and probe + 4 + ds_val == br.n:
                                nv_c = ds_val // 16
                                dyn = np.frombuffer(br.data, dtype="<f4", count=nv_c * 4, offset=probe + 4).reshape(nv_c, 4)
                                cand = dyn[:, :3].copy()
                                if np.all(np.isfinite(cand)) and np.max(np.abs(cand)) > 1e-4:
                                    dyn_verts = cand
                                break
                else:
                    num_tris = br.u16()
                    num_verts = br.u16()
                    data_size = br.u32()
                    # Check if data_size matches remaining bytes; if shifted by 2 bytes (u32 num_tris), recover cleanly
                    if data_size > 0 and br.pos + data_size != br.n and br.pos + 2 <= br.n:
                        nt32, nv16, ds32 = struct.unpack_from("<IHI", br.data, br.pos - 8)
                        if ds32 > 0 and br.pos - 8 + 10 + ds32 == br.n:
                            num_tris, num_verts, data_size = nt32, nv16, ds32
                            br.pos += 2
                    vsize = (vdesc & 0xF) * 4
                    if data_size > 0 and num_verts > 0:
                        vbytes_len = num_verts * vsize
                        vraw = br.raw(min(vbytes_len, max(0, br.n - br.pos)))
                        verts, uvs, normals = _decode_bstrishape_verts(vraw, num_verts, vdesc)
                        tlen = num_tris * 6
                        traw = br.raw(min(tlen, max(0, br.n - br.pos)))
                        if len(traw) >= 6:
                            tris = np.frombuffer(traw[: (len(traw) // 6) * 6], dtype="<u2").astype(np.int32).reshape(-1, 3)
                shapes[bi] = {
                    "kind": btype,
                    "name": name,
                    "flags": flags,
                    "trans": trans,
                    "rot": rot,
                    "scale": scale,
                    "skin_ref": skin_ref,
                    "shader_ref": shader_ref,
                    "alpha_ref": alpha_ref,
                    "verts": verts,
                    "dyn_verts": dyn_verts,
                    "uvs": uvs,
                    "normals": normals,
                    "tris": tris,
                }
            elif btype == "NiTriShape":
                name, flags, trans, rot, scale = _parse_av_object_header(br, strings)
                _coll = br.i32()
                data_ref = br.i32()
                skin_ref = br.i32()
                num_mats = br.u32()
                br.skip(num_mats * 8)
                br.skip(4)  # active mat
                br.skip(1)  # mat needs update
                shader_ref = br.i32()
                alpha_ref = br.i32()
                shapes[bi] = {
                    "kind": "NiTriShape",
                    "name": name,
                    "flags": flags,
                    "trans": trans,
                    "rot": rot,
                    "scale": scale,
                    "data_ref": data_ref,
                    "skin_ref": skin_ref,
                    "shader_ref": shader_ref,
                    "alpha_ref": alpha_ref,
                }
            elif btype == "NiTriShapeData":
                _grp = br.i32()
                num_verts = br.u16()
                _keep = br.u8()
                _comp = br.u8()
                has_verts = br.u8()
                verts = np.zeros((0, 3), dtype=np.float32)
                if has_verts and num_verts > 0:
                    verts = np.frombuffer(br.raw(num_verts * 12), dtype="<f4").reshape(num_verts, 3).copy()
                bs_vflags = br.u16()
                _mat_crc = br.u32()
                has_norms = br.u8()
                normals = None
                if has_norms and num_verts > 0:
                    normals = np.frombuffer(br.raw(num_verts * 12), dtype="<f4").reshape(num_verts, 3).copy()
                    if bs_vflags & 0x1000:
                        br.skip(num_verts * 24)  # tangents + bitangents
                br.skip(16)  # center + radius
                has_vcols = br.u8()
                if has_vcols:
                    br.skip(num_verts * 16)
                uv_sets = bs_vflags & 0x3F
                uvs = None
                if uv_sets > 0 and num_verts > 0:
                    uvs = np.frombuffer(br.raw(num_verts * 8), dtype="<f4").reshape(num_verts, 2).copy()
                    if uv_sets > 1:
                        br.skip((uv_sets - 1) * num_verts * 8)
                _cons = br.u16()
                _add = br.i32()
                num_tris = br.u16()
                _num_tri_pts = br.u32()
                has_tris = br.u8()
                tris = np.zeros((0, 3), dtype=np.int32)
                if has_tris and num_tris > 0:
                    tris = np.frombuffer(br.raw(num_tris * 6), dtype="<u2").astype(np.int32).reshape(num_tris, 3)
                tri_data[bi] = (verts, uvs, normals, tris)
        except Exception:
            continue

    # Walk scene graph from root(s) to collect world transforms for each shape
    referenced = set()
    for _, _, _, _, _, ch in node_children.values():
        for c in ch:
            if c >= 0:
                referenced.add(c)
    roots = [bi for bi in range(num_blocks) if bi not in referenced and (bi in node_children or bi in shapes)]
    if not roots:
        roots = [0]

    parts: List[MeshPart] = []
    visited_budget = [4096]

    def visit(bi: int, p_trans: np.ndarray, p_rot: np.ndarray, p_scale: float, depth: int = 0) -> None:
        if depth > 24 or bi < 0 or visited_budget[0] <= 0:
            return
        visited_budget[0] -= 1
        if bi in node_children:
            name, flags, t, rmat, sc, ch = node_children[bi]
            lname = name.lower()
            if (flags & 1) or "editormarker" in lname or lname == "marker" or lname == "scb" or "scabbard" in lname:
                return
            w_trans = p_trans + p_scale * (p_rot @ t)
            w_rot = p_rot @ rmat
            w_scale = p_scale * sc
            for c in ch:
                visit(c, w_trans, w_rot, w_scale, depth + 1)
            return
        if bi in shapes:
            sh = shapes[bi]
            name = sh["name"]
            lname = name.lower()
            if (sh["flags"] & 1) or "editormarker" in lname or "blood" in lname or lname == "scb" or "scabbard" in lname:
                return
            # Skip invisible effect/visor/cubemap overlay subshapes (e.g. helmet inner shadow masks)
            if sh.get("shader_ref", -1) in effect_shaders:
                return
            skin_data_ref = -1
            if sh["kind"] == "NiTriShape":
                td = tri_data.get(sh.get("data_ref", -1))
                if not td:
                    return
                verts, uvs, normals, tris = td
            else:
                verts, uvs, normals, tris = sh["verts"], sh["uvs"], sh["normals"], sh["tris"]
                # Skinned SSE BSTriShape / BSDynamicTriShape stores its vertices & trueTriangles in NiSkinPartition!
                if (len(verts) == 0 or len(tris) == 0) and sh.get("skin_ref", -1) >= 0:
                    s_info = skin_instances.get(sh["skin_ref"])
                    if s_info is not None:
                        skin_data_ref, pref = s_info
                        sp_data = skin_partitions.get(pref)
                        if sp_data is not None:
                            verts, uvs, normals, tris = sp_data
                # Apply morphed FaceGeom vertex positions from BSDynamicTriShape if matching vertex count
                dyn_v = sh.get("dyn_verts")
                if dyn_v is not None and len(dyn_v) == len(verts):
                    verts = dyn_v
                    normals = None  # recompute crisp normals from morphed geometry
            if len(verts) == 0 or len(tris) == 0:
                return
            # Filter out-of-range triangle indices safely
            valid_t = np.all((tris >= 0) & (tris < len(verts)), axis=1)
            tris = tris[valid_t]
            if len(tris) == 0:
                return

            # Align skinned BSTriShape subshapes into common skeleton-root bind space via inv(NiSkinData.skinTransform)!
            if sh.get("skin_ref", -1) >= 0:
                if sh["kind"] != "BSDynamicTriShape" and skin_data_ref in skin_inv_transforms:
                    irot, itrans, iscale = skin_inv_transforms[skin_data_ref]
                    w_verts = (verts.astype(np.float32, copy=False) @ irot.T) * iscale + itrans
                    w_rot = irot
                else:
                    w_verts = verts.astype(np.float32, copy=True)
                    w_rot = np.eye(3, dtype=np.float32)
            else:
                w_trans = p_trans + p_scale * (p_rot @ sh["trans"])
                w_rot = p_rot @ sh["rot"]
                w_scale = p_scale * sh["scale"]
                w_verts = (verts @ w_rot.T) * w_scale + w_trans

            if normals is not None and len(normals) == len(w_verts):
                w_norms = normals @ w_rot.T
            else:
                # Compute smooth vertex normals from triangle faces
                w_norms = _compute_vertex_normals(w_verts, tris)

            sh_info = shaders.get(sh.get("shader_ref", -1), {})
            tex_ref = sh_info.get("tex_ref", -1)
            tex_list = tex_sets.get(tex_ref, [])
            diffuse = override_diffuse or (tex_list[0] if tex_list else "")
            stype = sh_info.get("type", 0)
            is_hair = stype == 6 or "hair" in lname or "beard" in lname or "brow" in lname
            is_skin = stype == 5 or "head" in lname or "face" in lname or "mouth" in lname
            is_eyes = stype == 16 or "eye" in lname
            alpha_test = sh.get("alpha_ref", -1) in alphas

            parts.append(
                MeshPart(
                    name=name,
                    vertices=w_verts,
                    normals=w_norms,
                    uvs=uvs,
                    triangles=tris,
                    diffuse_tex=diffuse,
                    shader_type=stype,
                    shader_flags1=sh_info.get("sf1", 0),
                    shader_flags2=sh_info.get("sf2", 0),
                    tint_color=sh_info.get("tint"),
                    alpha_test=alpha_test,
                    is_hair=is_hair,
                    is_skin=is_skin,
                    is_eyes=is_eyes,
                )
            )

    eye3 = np.eye(3, dtype=np.float32)
    z3 = np.zeros(3, dtype=np.float32)
    for rt in roots:
        visit(rt, z3, eye3, 1.0)
    return parts


def _compute_vertex_normals(verts: np.ndarray, tris: np.ndarray) -> np.ndarray:
    v0 = verts[tris[:, 0]]
    v1 = verts[tris[:, 1]]
    v2 = verts[tris[:, 2]]
    fn = np.cross(v1 - v0, v2 - v0)
    vn = np.zeros_like(verts)
    np.add.at(vn, tris[:, 0], fn)
    np.add.at(vn, tris[:, 1], fn)
    np.add.at(vn, tris[:, 2], fn)
    lens = np.linalg.norm(vn, axis=1, keepdims=True)
    return np.divide(vn, np.maximum(lens, 1e-6))


# ---------------------------------------------------------------------------
# DDS Texture Loader (Pillow Native C BC1/BC3/BC7 Decoder + Cache)
# ---------------------------------------------------------------------------

class TextureCache:
    def __init__(self, vfs: SkyrimVFS, max_dim: int = 384):
        self.vfs = vfs
        self.max_dim = max_dim
        self._cache: Dict[str, Optional[np.ndarray]] = {}

    def get(self, tex_path: str) -> Optional[np.ndarray]:
        if not tex_path:
            return None
        key = _ensure_textures_prefix(tex_path)
        if key in self._cache:
            return self._cache[key]
        raw = self.vfs.read(key)
        if not raw:
            self._cache[key] = None
            return None
        try:
            img = Image.open(io.BytesIO(raw)).convert("RGBA")
            if max(img.width, img.height) > self.max_dim:
                img.thumbnail((self.max_dim, self.max_dim), Image.Resampling.BILINEAR)
            arr = np.asarray(img, dtype=np.float32) / 255.0
            self._cache[key] = arr
            return arr
        except Exception:
            self._cache[key] = None
            return None


# ---------------------------------------------------------------------------
# Studio-Lit Vectorized 3D Software Rasterizer (2x Supersampled -> 160x160 PNG)
# ---------------------------------------------------------------------------

def _rot_x(deg: float) -> np.ndarray:
    a = math.radians(deg)
    c, s = math.cos(a), math.sin(a)
    return np.array([[1, 0, 0], [0, c, -s], [0, s, c]], dtype=np.float32)


def _rot_y(deg: float) -> np.ndarray:
    a = math.radians(deg)
    c, s = math.cos(a), math.sin(a)
    return np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]], dtype=np.float32)


def _rot_z(deg: float) -> np.ndarray:
    a = math.radians(deg)
    c, s = math.cos(a), math.sin(a)
    return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]], dtype=np.float32)


def _studio_backdrop(size: int, portrait: bool = False) -> np.ndarray:
    """Rich Character Creator dark studio vignette gradient backdrop (float32 RGB 0..1)."""
    y, x = np.mgrid[0:size, 0:size].astype(np.float32) / float(size - 1)
    cx, cy = 0.50, 0.42 if portrait else 0.48
    dist = np.sqrt((x - cx) ** 2 + (y - cy) ** 2)
    glow = np.clip(1.0 - dist * 1.35, 0.0, 1.0) ** 1.4
    # Deep Frostveil charcoal-slate with subtle cool top spotlight
    base = np.array([0.075, 0.088, 0.108], dtype=np.float32)
    hi = np.array([0.215, 0.245, 0.295], dtype=np.float32) if portrait else np.array([0.195, 0.220, 0.265], dtype=np.float32)
    bg = base[None, None, :] + glow[:, :, None] * (hi - base)[None, None, :]
    # Subtle studio floor fade at very bottom
    floor_fade = np.clip((y - 0.78) / 0.22, 0.0, 1.0) * 0.035
    bg = np.clip(bg - floor_fade[:, :, None], 0.0, 1.0)
    return bg


def _skyrim_to_cam_basis() -> np.ndarray:
    """
    Skyrim NIF bind-pose character space:
      +Y = Forward (facing viewer), +X = Character's Left (viewer's right when facing viewer -> -X), +Z = Up.
    Wait: right-handed basis mapping (+Y -> +Zc toward viewer, +Z -> +Yc up, -X -> +Xc screen right):
      Xc = -X, Yc = Z, Zc = +Y  (det = +1, exact front-facing character view!).
    """
    return np.array([[-1.0, 0.0, 0.0], [0.0, 0.0, 1.0], [0.0, 1.0, 0.0]], dtype=np.float32)


def render_3d_thumbnail(
    parts: Sequence[MeshPart],
    tex_cache: TextureCache,
    out_size: int = 160,
    mode: str = "item",
    slot: str = "body",
    skin_rgb: Optional[Tuple[int, int, int]] = None,
    hair_rgb: Optional[Tuple[int, int, int]] = None,
    face_tint: Optional[np.ndarray] = None,
) -> Optional[Image.Image]:
    if not parts:
        return None

    # Filter extreme degenerate/empty parts and compute combined bounding box
    valid_parts = [p for p in parts if len(p.vertices) >= 3 and len(p.triangles) >= 1 and np.all(np.isfinite(p.vertices))]
    if not valid_parts:
        return None

    # In Skyrim worn meshes, sometimes an invisible body/underwear subshape is bundled; keep visible armor/head meshes
    all_v = np.concatenate([p.vertices for p in valid_parts], axis=0)
    vmin = np.percentile(all_v, 0.5, axis=0)
    vmax = np.percentile(all_v, 99.5, axis=0)
    center = (vmin + vmax) * 0.5
    extent = np.maximum(vmax - vmin, 1e-3)

    # Build rotation matrix from Skyrim world space to camera space
    basis = _skyrim_to_cam_basis()
    if mode == "portrait":
        # Classic 3/4 Character Creator face portrait angle (facing slightly right-of-viewer, eye level)
        cam_rot = _rot_x(-4.0) @ _rot_y(-16.0) @ basis
    elif slot in ("weapon-right", "weapon-left"):
        # Shields are wide & thin -> front 3/4; swords/axes/bows/staves -> crisp diagonal showcase!
        dims_sorted = np.sort(extent)
        is_shield = (dims_sorted[1] / max(dims_sorted[2], 1e-3)) > 0.45 and (dims_sorted[0] / max(dims_sorted[2], 1e-3)) < 0.35
        if is_shield:
            cam_rot = _rot_x(-10.0) @ _rot_y(-24.0) @ basis
        else:
            # Align longest principal axis to diagonal 42 deg on screen
            centered = all_v - center
            cov = (centered.T @ centered) / max(len(centered), 1)
            eigvals, eigvecs = np.linalg.eigh(cov)
            major = eigvecs[:, 2]
            mid = eigvecs[:, 1]
            minor = np.cross(major, mid)
            minor /= max(np.linalg.norm(minor), 1e-6)
            mid = np.cross(minor, major)
            pca_rot = np.vstack([major, mid, minor]).astype(np.float32)
            cam_rot = _rot_x(-14.0) @ _rot_y(-20.0) @ _rot_z(42.0) @ pca_rot
    elif slot == "head":
        cam_rot = _rot_x(-10.0) @ _rot_y(-24.0) @ basis
    elif slot == "body":
        cam_rot = _rot_x(-8.0) @ _rot_y(-20.0) @ basis
    elif slot in ("hands", "feet"):
        cam_rot = _rot_x(-18.0) @ _rot_y(-32.0) @ basis
    elif slot == "accessory":
        cam_rot = _rot_x(-28.0) @ _rot_y(-24.0) @ basis
    else:
        cam_rot = _rot_x(-12.0) @ _rot_y(-22.0) @ basis

    # Transform all vertices & normals into camera space
    transformed: List[Tuple[MeshPart, np.ndarray, np.ndarray]] = []
    cam_all_list = []
    for p in valid_parts:
        cv = (p.vertices - center) @ cam_rot.T
        cn = p.normals @ cam_rot.T
        cn_len = np.linalg.norm(cn, axis=1, keepdims=True)
        cn = np.divide(cn, np.maximum(cn_len, 1e-6))
        transformed.append((p, cv, cn))
        cam_all_list.append(cv)

    cam_all = np.concatenate(cam_all_list, axis=0)
    cmin = cam_all.min(axis=0)
    cmax = cam_all.max(axis=0)
    c_center = (cmin + cmax) * 0.5
    c_ext = np.maximum(cmax - cmin, 1e-3)

    # For portrait mode, zoom tightly onto the face+hair region (upper portion if neck/shoulders present)
    if mode == "portrait":
        # Re-center slightly above geometric midpoint to frame face + crown cleanly
        c_center[1] = cmin[1] + c_ext[1] * 0.54
        fill = 0.84
    else:
        fill = 0.78

    # Perspective camera setup (subtle telephoto FOV 34 deg avoids fish-eye distortion!)
    ss = out_size * 2
    max_span = float(max(c_ext[0], c_ext[1]))
    cam_dist = max(max_span * 2.9, float(c_ext[2]) * 1.6 + max_span * 1.5)
    focal = (ss * 0.5 * fill) * (cam_dist / max(max_span * 0.5, 1e-3))

    color_buf = _studio_backdrop(ss, portrait=(mode == "portrait"))
    z_buf = np.full((ss, ss), -1e9, dtype=np.float32)

    # 3-Point Studio Lighting in Camera Space (+X right, +Y up, +Z toward viewer)
    key_dir = np.array([0.48, 0.52, 0.71], dtype=np.float32)
    key_dir /= np.linalg.norm(key_dir)
    fill_dir = np.array([-0.62, 0.15, 0.77], dtype=np.float32)
    fill_dir /= np.linalg.norm(fill_dir)
    rim_dir = np.array([-0.55, 0.62, -0.56], dtype=np.float32)
    rim_dir /= np.linalg.norm(rim_dir)

    key_col = np.array([1.00, 0.96, 0.90], dtype=np.float32)
    fill_col = np.array([0.36, 0.42, 0.52], dtype=np.float32)
    rim_col = np.array([0.46, 0.62, 0.82], dtype=np.float32)
    amb_col = np.array([0.24, 0.25, 0.28], dtype=np.float32)

    # Render opaque parts first, alpha-tested parts (hair/fur/eyelashes) second
    ordered = sorted(transformed, key=lambda item: (1 if item[0].alpha_test else 0, 1 if item[0].is_hair else 0))

    for part, cv, cn in ordered:
        cv_s = cv - c_center
        z_cam = cam_dist - cv_s[:, 2]  # depth in front of camera (>0)
        z_cam = np.maximum(z_cam, 1e-3)
        sx = ss * 0.5 + (cv_s[:, 0] * focal) / z_cam
        sy = ss * 0.5 - (cv_s[:, 1] * focal) / z_cam
        sz = -z_cam  # larger sz = closer to camera

        # Per-vertex lighting (double-sided for thin cloth/hair)
        nd_key = np.maximum(np.sum(cn * key_dir, axis=1), 0.0)
        nd_fill = np.maximum(np.sum(cn * fill_dir, axis=1), 0.0)
        if part.is_hair or part.alpha_test:
            nd_key = np.maximum(nd_key, np.abs(np.sum(cn * key_dir, axis=1)) * 0.75)
        # Rim light via view fresnel (1 - |nz|)
        rim_f = np.clip(1.0 - np.abs(cn[:, 2]), 0.0, 1.0) ** 2.2
        nd_rim = np.maximum(np.sum(cn * rim_dir, axis=1) + 0.35, 0.0) * rim_f
        # Specular highlight
        half_v = key_dir + np.array([0.0, 0.0, 1.0], dtype=np.float32)
        half_v /= np.linalg.norm(half_v)
        spec_pow = 14.0 if (part.is_skin or part.is_hair) else 24.0
        spec_str = 0.16 if part.is_skin else (0.22 if part.is_hair else 0.32)
        spec = (np.maximum(np.sum(cn * half_v, axis=1), 0.0) ** spec_pow) * spec_str

        v_light = (
            amb_col[None, :]
            + nd_key[:, None] * key_col[None, :] * 0.88
            + nd_fill[:, None] * fill_col[None, :] * 0.65
            + nd_rim[:, None] * rim_col[None, :] * 0.70
        )
        v_spec = spec[:, None] * key_col[None, :]

        tex = tex_cache.get(part.diffuse_tex)
        uvs = part.uvs if (tex is not None and part.uvs is not None and len(part.uvs) == len(cv)) else None

        # Determine tint multiplier (skin/hair color)
        tint_mul = np.array([1.0, 1.0, 1.0], dtype=np.float32)
        if part.is_hair and hair_rgb is not None:
            tint_mul = np.array([hair_rgb[0] / 255.0, hair_rgb[1] / 255.0, hair_rgb[2] / 255.0], dtype=np.float32) * 1.45
        elif part.is_hair and part.tint_color is not None:
            tint_mul = np.array(part.tint_color, dtype=np.float32) * 1.35
        elif part.is_skin and skin_rgb is not None and face_tint is None:
            # Blend subtle natural skin tone without washing out texture detail
            sr = np.array([skin_rgb[0] / 255.0, skin_rgb[1] / 255.0, skin_rgb[2] / 255.0], dtype=np.float32)
            tint_mul = 0.45 + 0.70 * sr

        base_fallback = np.array([0.62, 0.64, 0.68], dtype=np.float32)
        if part.is_skin and skin_rgb is not None:
            base_fallback = np.array([skin_rgb[0] / 255.0, skin_rgb[1] / 255.0, skin_rgb[2] / 255.0], dtype=np.float32)
        elif part.is_hair and hair_rgb is not None:
            base_fallback = np.array([hair_rgb[0] / 255.0, hair_rgb[1] / 255.0, hair_rgb[2] / 255.0], dtype=np.float32)

        tris = part.triangles
        # Backface culling for closed opaque meshes (keep double-sided for cloth/hair/alpha)
        t0, t1, t2 = tris[:, 0], tris[:, 1], tris[:, 2]
        x0, y0 = sx[t0], sy[t0]
        x1, y1 = sx[t1], sy[t1]
        x2, y2 = sx[t2], sy[t2]
        area = (x1 - x0) * (y2 - y0) - (y1 - y0) * (x2 - x0)
        if part.is_hair or part.alpha_test or slot in ("body", "head"):
            keep = np.abs(area) > 0.05
        else:
            keep = np.abs(area) > 0.05
        idxs = np.nonzero(keep)[0]

        # Cap extreme high-poly mod meshes gently by stride if >28,000 tris so render stays <0.6s
        if len(idxs) > 28000:
            step = max(1, len(idxs) // 28000)
            idxs = idxs[::step]

        th = tex.shape[0] if tex is not None else 0
        tw = tex.shape[1] if tex is not None else 0
        use_ft = part.is_skin and face_tint is not None and uvs is not None
        fth = face_tint.shape[0] if use_ft else 0
        ftw = face_tint.shape[1] if use_ft else 0

        for ti in idxs:
            i0, i1, i2 = int(t0[ti]), int(t1[ti]), int(t2[ti])
            ax, ay, az = float(sx[i0]), float(sy[i0]), float(sz[i0])
            bx, by, bz = float(sx[i1]), float(sy[i1]), float(sz[i1])
            cx_, cy_, cz = float(sx[i2]), float(sy[i2]), float(sz[i2])

            min_x = max(0, int(math.floor(min(ax, bx, cx_))))
            max_x = min(ss - 1, int(math.ceil(max(ax, bx, cx_))))
            min_y = max(0, int(math.floor(min(ay, by, cy_))))
            max_y = min(ss - 1, int(math.ceil(max(ay, by, cy_))))
            if min_x > max_x or min_y > max_y:
                continue

            denom = (by - cy_) * (ax - cx_) + (cx_ - bx) * (ay - cy_)
            if abs(denom) < 1e-6:
                continue
            inv_d = 1.0 / denom

            px = np.arange(min_x, max_x + 1, dtype=np.float32) + 0.5
            py = np.arange(min_y, max_y + 1, dtype=np.float32) + 0.5
            gx, gy = np.meshgrid(px, py)

            w0 = ((by - cy_) * (gx - cx_) + (cx_ - bx) * (gy - cy_)) * inv_d
            w1 = ((cy_ - ay) * (gx - cx_) + (ax - cx_) * (gy - cy_)) * inv_d
            w2 = 1.0 - w0 - w1
            inside = (w0 >= -1e-4) & (w1 >= -1e-4) & (w2 >= -1e-4)
            if not np.any(inside):
                continue

            z_interp = w0 * az + w1 * bz + w2 * cz
            sub_z = z_buf[min_y : max_y + 1, min_x : max_x + 1]
            vis = inside & (z_interp > sub_z)
            if not np.any(vis):
                continue

            vy, vx = np.nonzero(vis)
            bw0 = w0[vy, vx]
            bw1 = w1[vy, vx]
            bw2 = w2[vy, vx]

            if uvs is not None:
                u = (bw0 * uvs[i0, 0] + bw1 * uvs[i1, 0] + bw2 * uvs[i2, 0]) % 1.0
                v = (bw0 * uvs[i0, 1] + bw1 * uvs[i1, 1] + bw2 * uvs[i2, 1]) % 1.0
                tx_i = np.clip((u * (tw - 1)).astype(np.int32), 0, tw - 1)
                ty_i = np.clip((v * (th - 1)).astype(np.int32), 0, th - 1)
                rgba = tex[ty_i, tx_i]
                alpha_vals = None
                if part.alpha_test or part.is_hair:
                    thresh = 0.22 if part.is_hair else 0.35
                    keep_a = rgba[:, 3] >= thresh
                    if not np.any(keep_a):
                        continue
                    vy, vx = vy[keep_a], vx[keep_a]
                    bw0, bw1, bw2 = bw0[keep_a], bw1[keep_a], bw2[keep_a]
                    rgba = rgba[keep_a]
                    u, v = u[keep_a], v[keep_a]
                    if part.is_hair:
                        alpha_vals = np.clip((rgba[:, 3] - 0.15) / 0.65, 0.25, 1.0)
                albedo = rgba[:, :3] * tint_mul[None, :]
                if use_ft:
                    ftx = np.clip((u * (ftw - 1)).astype(np.int32), 0, ftw - 1)
                    fty = np.clip((v * (fth - 1)).astype(np.int32), 0, fth - 1)
                    ft_rgb = face_tint[fty, ftx, :3]
                    # Skyrim FaceTint overlays onto base skin with soft multiply/overlay
                    albedo = np.clip(albedo * (0.42 + 1.22 * ft_rgb), 0.0, 1.0)
            else:
                alpha_vals = None
                albedo = np.broadcast_to(base_fallback, (len(vy), 3))

            light = bw0[:, None] * v_light[i0] + bw1[:, None] * v_light[i1] + bw2[:, None] * v_light[i2]
            spec_c = bw0[:, None] * v_spec[i0] + bw1[:, None] * v_spec[i1] + bw2[:, None] * v_spec[i2]
            shaded = np.clip(albedo * light + spec_c, 0.0, 1.0)

            sub_z[vy, vx] = z_interp[vy, vx]
            if alpha_vals is not None:
                prev_c = color_buf[min_y + vy, min_x + vx]
                color_buf[min_y + vy, min_x + vx] = shaded * alpha_vals[:, None] + prev_c * (1.0 - alpha_vals[:, None])
            else:
                color_buf[min_y + vy, min_x + vx] = shaded

    # Mild filmic contrast lift + sRGB polish
    rgb8 = np.clip(color_buf * 255.0 + 0.5, 0, 255).astype(np.uint8)
    img_hi = Image.fromarray(rgb8, mode="RGB")
    return img_hi.resize((out_size, out_size), Image.Resampling.LANCZOS)


def unpack_color_int(val: int) -> Tuple[int, int, int]:
    """SkyMP Appearance skinColor/hairColor uint32 -> (R, G, B) 0..255."""
    u = int(val) & 0xFFFFFFFF
    r = (u >> 16) & 0xFF
    g = (u >> 8) & 0xFF
    b = u & 0xFF
    if r == 0 and g == 0 and b == 0:
        return (198, 165, 142)
    return (r, g, b)


def render_npc_face_from_record(
    esp: EspIndex,
    vfs: SkyrimVFS,
    tex_cache: TextureCache,
    npc_fid: int,
    out_size: int = 160,
) -> Optional[Image.Image]:
    npc = esp.npcs.get(npc_fid)
    if not npc:
        return None
    # Priority 1: Official Skyrim SE pre-baked FaceGeom + FaceTint (exact in-game NPC face!)
    fg_path = f"meshes\\actors\\character\\facegendata\\facegeom\\{npc.plugin.lower()}\\{npc.local_id:08x}.nif"
    ft_path = f"textures\\actors\\character\\facegendata\\facetint\\{npc.plugin.lower()}\\{npc.local_id:08x}.dds"
    fg_bytes = vfs.read(fg_path)
    hair_rgb = esp.colors.get(npc.hair_color_id)
    if fg_bytes:
        parts = parse_nif_meshes(fg_bytes)
        if parts:
            ft_arr = tex_cache.get(ft_path)
            return render_3d_thumbnail(
                parts,
                tex_cache,
                out_size=out_size,
                mode="portrait",
                skin_rgb=npc.skin_rgb,
                hair_rgb=hair_rgb,
                face_tint=ft_arr,
            )

    # Priority 2: Assemble directly from NPC_'s HDPT headparts
    parts: List[MeshPart] = []
    for hid in npc.headpart_ids:
        hp = esp.headparts.get(hid)
        if not hp or not hp.model:
            continue
        raw = vfs.read(_ensure_meshes_prefix(hp.model))
        if not raw:
            continue
        ov_tex = esp.txsts.get(hp.txst_id) if hp.txst_id else None
        hp_parts = parse_nif_meshes(raw, override_diffuse=ov_tex)
        for p in hp_parts:
            if hp.part_type in (3, 4, 5):  # Hair / Facial Hair / Eyebrows
                p.is_hair = True
            elif hp.part_type == 1:  # Face
                p.is_skin = True
            elif hp.part_type == 2:  # Eyes
                p.is_eyes = True
            parts.append(p)
    if not parts:
        return None
    return render_3d_thumbnail(
        parts,
        tex_cache,
        out_size=out_size,
        mode="portrait",
        skin_rgb=npc.skin_rgb,
        hair_rgb=hair_rgb,
    )


def render_custom_appearance_portrait(
    esp: EspIndex,
    vfs: SkyrimVFS,
    tex_cache: TextureCache,
    appearance: dict,
    out_size: int = 160,
) -> Optional[Image.Image]:
    """Render a real 3D zoomed face/bust portrait from a SkyMP RaceMenu AppearanceProfile."""
    is_female = bool(appearance.get("isFemale", False))
    skin_rgb = unpack_color_int(appearance.get("skinColor", 0xC8A58C))
    hair_rgb = unpack_color_int(appearance.get("hairColor", 0x3A281A))
    headpart_ids = appearance.get("headpartIds") or []
    head_txst_id = int(appearance.get("headTextureSetId") or 0)
    head_tx_override = esp.txsts.get(head_txst_id) if head_txst_id else None

    parts: List[MeshPart] = []
    has_face_mesh = False
    for raw_hid in headpart_ids:
        try:
            hid = int(raw_hid)
        except Exception:
            continue
        hp = esp.headparts.get(hid)
        if not hp or not hp.model:
            continue
        raw = vfs.read(_ensure_meshes_prefix(hp.model))
        if not raw:
            continue
        ov_tex = head_tx_override if (hp.part_type == 1 and head_tx_override) else (esp.txsts.get(hp.txst_id) if hp.txst_id else None)
        hp_parts = parse_nif_meshes(raw, override_diffuse=ov_tex)
        for p in hp_parts:
            if hp.part_type in (3, 4, 5):
                p.is_hair = True
            elif hp.part_type == 1:
                p.is_skin = True
                has_face_mesh = True
            elif hp.part_type == 2:
                p.is_eyes = True
            parts.append(p)

    # Fallback base human head if custom appearance only carried hair/brow headparts
    if not has_face_mesh:
        base_head = "meshes\\actors\\character\\character assets\\femalehead.nif" if is_female else "meshes\\actors\\character\\character assets\\malehead.nif"
        raw = vfs.read(base_head)
        if raw:
            for p in parse_nif_meshes(raw, override_diffuse=head_tx_override):
                p.is_skin = True
                parts.insert(0, p)

    if not parts:
        return None
    return render_3d_thumbnail(
        parts,
        tex_cache,
        out_size=out_size,
        mode="portrait",
        skin_rgb=skin_rgb,
        hair_rgb=hair_rgb,
    )
