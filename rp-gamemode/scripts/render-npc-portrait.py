#!/usr/bin/env python3
"""
Single-NPC Live Custom RaceMenu 3D Zoomed Face Portrait Worker.

Invoked safely via execFile (never shell) by src/modules/npc/thumb-service.ts.
Reads a temporary JSON spec file, renders a 160x160 3D head+hair portrait using the
NPC's real headpartIds + skinColor + hairColor, and writes atomically to outputPath.
"""

from __future__ import annotations

import json
import os
import sys
from pathlib import Path

SCRIPT_DIR = Path(__file__).resolve().parent
sys.path.insert(0, str(SCRIPT_DIR))

from studio_3d_core import (  # noqa: E402
    EspIndex,
    SkyrimVFS,
    TextureCache,
    render_custom_appearance_portrait,
    resolve_asset_roots,
)


def main() -> int:
    if len(sys.argv) != 2:
        print("Usage: render-npc-portrait.py <spec.json>", file=sys.stderr)
        return 2
    spec_path = Path(sys.argv[1]).resolve()
    if not spec_path.is_file():
        return 2
    spec = json.loads(spec_path.read_text(encoding="utf-8"))
    server_dir = Path(spec["serverDir"]).resolve()
    out_path = Path(spec["outputPath"]).resolve()
    allowed_npcs_dir = (server_dir / "data" / "studio-thumbs" / "npcs").resolve()
    if out_path.suffix.lower() != ".png" or not out_path.is_relative_to(allowed_npcs_dir):
        return 2
    appearance = spec.get("appearance") or {}
    size = max(64, min(256, int(spec.get("size", 160))))

    settings_path = server_dir / "server-settings.json"
    load_order = []
    if settings_path.is_file():
        cfg = json.loads(settings_path.read_text(encoding="utf-8"))
        for entry in cfg.get("loadOrder", []):
            p = Path(entry)
            if not p.is_absolute():
                p = (server_dir / entry).resolve()
            if p.is_file():
                load_order.append(p)
    if not load_order:
        return 3

    roots = resolve_asset_roots(server_dir, spec.get("assetRoots"))
    vfs = SkyrimVFS(roots)
    try:
        # Fast group filter: portrait rendering only needs HDPT & TXST records (~10x faster than full ESM scan)
        esp = EspIndex(load_order, vfs, wanted_groups={b"HDPT", b"TXST"})
        tex_cache = TextureCache(vfs, max_dim=384)
        img = render_custom_appearance_portrait(esp, vfs, tex_cache, appearance, out_size=size)
        if img is None:
            return 4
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
        return 0
    finally:
        vfs.close()


if __name__ == "__main__":
    raise SystemExit(main())
