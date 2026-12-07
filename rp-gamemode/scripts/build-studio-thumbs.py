#!/usr/bin/env python3
"""
Batch & On-Demand 3D Model Thumbnail Builder for Frostveil NPC Live Studio.

Usage:
  # Full batch build (all curated vanilla items + all Vanilla NPC templates + all modded ARMO/WEAP in loadOrder)
  python scripts/build-studio-thumbs.py

  # Single on-demand item render (invoked by server thumb-service.ts for newly equipped/bag modded items)
  python scripts/build-studio-thumbs.py --single-item "800:CustomMod.esp" --out ".../items/800_custommod_esp.png"
"""

from __future__ import annotations

import argparse
import json
import os
import re
import sys
import time
from pathlib import Path
from typing import Dict, List, Optional, Tuple

SCRIPT_DIR = Path(__file__).resolve().parent
sys.path.insert(0, str(SCRIPT_DIR))

from studio_3d_core import (  # noqa: E402
    OFFICIAL_PLUGINS,
    EspIndex,
    SkyrimVFS,
    TextureCache,
    _ensure_meshes_prefix,
    parse_nif_meshes,
    render_3d_thumbnail,
    render_custom_appearance_portrait,
    render_npc_face_from_record,
    resolve_asset_roots,
    thumb_key_for_desc,
)

SLOT_HEAD = 0x00000001 | 0x00000002 | 0x00001000 | 0x00000800
SLOT_BODY = 0x00000004
SLOT_HANDS = 0x00000008 | 0x00000010
SLOT_FEET = 0x00000080 | 0x00000100
SLOT_SHIELD = 0x00000200


def classify_armor_slot(mask: int) -> str:
    if mask & SLOT_SHIELD:
        return "weapon-left"
    if mask & SLOT_BODY:
        return "body"
    if mask & SLOT_HEAD:
        return "head"
    if mask & SLOT_HANDS:
        return "hands"
    if mask & SLOT_FEET:
        return "feet"
    return "accessory"


def parse_curated_seeds(item_catalog_ts: Path) -> List[Tuple[str, str]]:
    """Extract (desc, slot) from CURATED_SEEDS in src/modules/npc/item-catalog.ts."""
    if not item_catalog_ts.is_file():
        return []
    txt = item_catalog_ts.read_text(encoding="utf-8")
    out: List[Tuple[str, str]] = []
    for m in re.finditer(r"desc:\s*'([^']+)'[^}]*?slot:\s*'([^']+)'", txt):
        out.append((m.group(1), m.group(2)))
    return out


def parse_vanilla_templates(vanilla_templates_ts: Path) -> List[Tuple[str, str]]:
    """Extract (templateId, baseDesc) from RAW_STUDIO_TEMPLATES."""
    if not vanilla_templates_ts.is_file():
        return []
    txt = vanilla_templates_ts.read_text(encoding="utf-8")
    out: List[Tuple[str, str]] = []
    for m in re.finditer(r"id:\s*(STUDIO_CUSTOM_TEMPLATE|'([^']+)')[\s\S]*?base:\s*'([^']+)'", txt):
        tid = "studio-custom" if m.group(1) == "STUDIO_CUSTOM_TEMPLATE" else m.group(2)
        out.append((tid, m.group(3)))
    return out


def read_load_order(server_dir: Path, override_paths: Optional[List[str]] = None) -> List[Path]:
    if override_paths:
        return [Path(p) for p in override_paths if Path(p).is_file()]
    settings_path = server_dir / "server-settings.json"
    if not settings_path.is_file():
        return []
    cfg = json.loads(settings_path.read_text(encoding="utf-8"))
    out: List[Path] = []
    for entry in cfg.get("loadOrder", []):
        p = Path(entry)
        if not p.is_absolute():
            p = (server_dir / entry).resolve()
        if p.is_file():
            out.append(p)
    return out


def atomic_save_png(img, out_path: Path) -> None:
    out_path.parent.mkdir(parents=True, exist_ok=True)
    tmp = out_path.with_suffix(f".tmp.{os.getpid()}.png")
    try:
        img.save(tmp, format="PNG", optimize=True)
        os.replace(tmp, out_path)
    finally:
        try:
            if tmp.exists():
                tmp.unlink()
        except Exception:
            pass


def render_single_item_desc(
    esp: EspIndex,
    vfs: SkyrimVFS,
    tex_cache: TextureCache,
    desc: str,
    slot_hint: str,
    out_path: Path,
    size: int = 160,
) -> bool:
    fid = esp.resolve_desc(desc)
    if fid is None:
        return False
    slot = slot_hint
    if not slot:
        if fid in esp.weapons:
            slot = "weapon-right"
        elif fid in esp.armors:
            slot = classify_armor_slot(esp.armors[fid].bod2_mask)
        else:
            slot = "body"
    nif_path, tx_override = esp.resolve_item_nif(fid, slot)
    if not nif_path:
        return False
    raw = vfs.read(nif_path)
    if not raw:
        return False
    parts = parse_nif_meshes(raw, override_diffuse=tx_override)
    if not parts:
        return False
    img = render_3d_thumbnail(parts, tex_cache, out_size=size, mode="item", slot=slot)
    if img is None:
        return False
    atomic_save_png(img, out_path)
    return True


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--server-dir", default=str((SCRIPT_DIR.parent.parent / "build" / "dist" / "server").resolve()))
    ap.add_argument("--out-dir", default="")
    ap.add_argument("--size", type=int, default=160)
    ap.add_argument("--force", action="store_true")
    ap.add_argument("--asset-root", action="append", default=[])
    ap.add_argument("--single-item", default="")
    ap.add_argument("--single-slot", default="")
    ap.add_argument("--out", default="")
    args = ap.parse_args()

    server_dir = Path(args.server_dir).resolve()
    out_dir = Path(args.out_dir).resolve() if args.out_dir else (server_dir / "data" / "studio-thumbs")
    size = max(64, min(256, int(args.size)))

    asset_roots = resolve_asset_roots(server_dir, args.asset_root)
    load_order = read_load_order(server_dir)
    if not load_order:
        print("[studio-thumbs] ERROR: no ESM/ESP files found in server-settings.json loadOrder", file=sys.stderr)
        return 1

    t0 = time.time()
    vfs = SkyrimVFS(asset_roots)
    wanted = {b"ARMO", b"ARMA", b"WEAP", b"TXST"} if args.single_item else None
    esp = EspIndex(load_order, vfs, wanted_groups=wanted)
    tex_cache = TextureCache(vfs, max_dim=384)

    try:
        # On-demand single item mode (fast path for newly discovered mod items)
        if args.single_item:
            if not args.out:
                print("[studio-thumbs] ERROR: --out required with --single-item", file=sys.stderr)
                return 2
            out_target = Path(args.out).resolve()
            allowed_root = (out_dir / "items").resolve()
            if out_target.suffix.lower() != ".png" or not out_target.is_relative_to(allowed_root):
                print("[studio-thumbs] ERROR: --out must be a .png inside studio-thumbs/items", file=sys.stderr)
                return 2
            try:
                ok = render_single_item_desc(esp, vfs, tex_cache, args.single_item, args.single_slot, out_target, size=size)
            except Exception:
                ok = False
            return 0 if ok else 3

        items_dir = out_dir / "items"
        templates_dir = out_dir / "templates"
        npcs_dir = out_dir / "npcs"
        items_dir.mkdir(parents=True, exist_ok=True)
        templates_dir.mkdir(parents=True, exist_ok=True)
        npcs_dir.mkdir(parents=True, exist_ok=True)

        # 1. Render all Vanilla & Custom NPC Template Portraits (zoomed 3D faces)
        templates_manifest: Dict[str, str] = {}
        templates = parse_vanilla_templates(SCRIPT_DIR.parent / "src" / "modules" / "npc" / "vanilla-templates.ts")
        rendered_tpl = 0
        for tid, base_desc in templates:
            out_png = templates_dir / f"{tid}.png"
            if out_png.is_file() and not args.force:
                templates_manifest[tid] = f"templates/{tid}.png"
                continue
            img = None
            if tid == "studio-custom":
                # Clean default studio bust portrait (Nord female RaceMenu showcase with hair, eyes & brows)
                img = render_custom_appearance_portrait(
                    esp,
                    vfs,
                    tex_cache,
                    {
                        "isFemale": True,
                        "skinColor": 0xDFC4AE,
                        "hairColor": 0x4A3424,
                        "headpartIds": [0x51623, 0xEAA75, 0xEAA6D, 0x40228, 0xE4DA4],
                    },
                    out_size=size,
                )
                if img is None:
                    # Fallback to Ysolda FaceGeom if headpart IDs differ
                    fid = esp.resolve_desc("13bab:Skyrim.esm")
                    if fid:
                        img = render_npc_face_from_record(esp, vfs, tex_cache, fid, out_size=size)
            else:
                fid = esp.resolve_desc(base_desc)
                if fid is not None:
                    img = render_npc_face_from_record(esp, vfs, tex_cache, fid, out_size=size)
            if img is not None:
                atomic_save_png(img, out_png)
                templates_manifest[tid] = f"templates/{tid}.png"
                rendered_tpl += 1
            else:
                print(f"[studio-thumbs] warn: could not render template {tid} ({base_desc})")

        # 2. Collect Curated Vanilla Catalog + Auto-Discovered Mod ARMO/WEAP from non-vanilla plugins
        seeds = parse_curated_seeds(SCRIPT_DIR.parent / "src" / "modules" / "npc" / "item-catalog.ts")
        seen_keys = set()
        work_items: List[Tuple[str, str]] = []
        for desc, slot in seeds:
            k = thumb_key_for_desc(desc)
            if k not in seen_keys:
                seen_keys.add(k)
                work_items.append((desc, slot))

        mod_items_catalog: List[dict] = []
        # Auto-discover playable ARMO & WEAP from all non-official ESP/ESL plugins in loadOrder!
        for fid, a in esp.armors.items():
            if a.plugin.lower() in OFFICIAL_PLUGINS or not a.playable:
                continue
            desc = f"{a.local_id:x}:{a.plugin}"
            slot = classify_armor_slot(a.bod2_mask)
            mod_items_catalog.append(
                {
                    "desc": desc,
                    "name": a.name[:64],
                    "slot": slot,
                    "category": Path(a.plugin).stem[:32],
                }
            )
            k = thumb_key_for_desc(desc)
            if k not in seen_keys and len(work_items) < 600:
                seen_keys.add(k)
                work_items.append((desc, slot))

        for fid, w in esp.weapons.items():
            if w.plugin.lower() in OFFICIAL_PLUGINS or not w.playable:
                continue
            desc = f"{w.local_id:x}:{w.plugin}"
            mod_items_catalog.append(
                {
                    "desc": desc,
                    "name": w.name[:64],
                    "slot": "weapon-right",
                    "category": Path(w.plugin).stem[:32],
                }
            )
            k = thumb_key_for_desc(desc)
            if k not in seen_keys and len(work_items) < 600:
                seen_keys.add(k)
                work_items.append((desc, "weapon-right"))

        # 3. Render 3D thumbnails for all items
        items_manifest: Dict[str, str] = {}
        rendered_items = 0
        failed_items = 0
        for desc, slot in work_items:
            key = thumb_key_for_desc(desc)
            out_png = items_dir / f"{key}.png"
            if out_png.is_file() and not args.force:
                items_manifest[key] = f"items/{key}.png"
                continue
            try:
                ok = render_single_item_desc(esp, vfs, tex_cache, desc, slot, out_png, size=size)
            except Exception as exc:
                print(f"[studio-thumbs] warn: failed {desc}: {exc}", file=sys.stderr)
                ok = False
            if ok:
                items_manifest[key] = f"items/{key}.png"
                rendered_items += 1
            else:
                failed_items += 1

        manifest = {
            "version": 1,
            "builtAt": int(time.time()),
            "size": size,
            "templates": templates_manifest,
            "items": items_manifest,
            "modItems": mod_items_catalog[:1500],
        }
        manifest_path = out_dir / "manifest.json"
        tmp_m = out_dir / f"manifest.tmp.{os.getpid()}.json"
        try:
            tmp_m.write_text(json.dumps(manifest, indent=2), encoding="utf-8")
            os.replace(tmp_m, manifest_path)
        finally:
            try:
                if tmp_m.exists():
                    tmp_m.unlink()
            except Exception:
                pass

        elapsed = time.time() - t0
        print(
            f"[studio-thumbs] DONE in {elapsed:.1f}s: "
            f"templates={len(templates_manifest)} (new={rendered_tpl}), "
            f"items={len(items_manifest)} (new={rendered_items}, miss={failed_items}), "
            f"modCatalog={len(mod_items_catalog)}, bsas={len(vfs.bsas)}"
        )
        return 0
    finally:
        vfs.close()


if __name__ == "__main__":
    raise SystemExit(main())
