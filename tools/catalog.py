#!/usr/bin/env python3
"""Validate the parts catalogue and keep 3MF print settings in sync.

Usage:
  python3 tools/catalog.py check
  python3 tools/catalog.py sync-settings

Standard library only: works on a bare checkout without installing packages.
"""

from __future__ import annotations

import argparse
import json
import math
import os
import re
import struct
import sys
import xml.etree.ElementTree as ET
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PARTS = ROOT / "parts"
INDEX = PARTS / "index.json"

SETTING_KEYS = {
    "profile": "Profile",
    "layer": "Layer height",
    "first_layer": "First layer",
    "nozzle": "Nozzle",
    "walls": "Walls",
    "shells": "Top / bottom shells",
    "infill": "Infill",
    "supports": "Supports",
    "material": "Material",
    "plate": "Build plate",
}


def fmt_mm(v) -> str:
    try:
        return ("%.2f" % float(v)) + " mm"
    except Exception:
        return str(v)


def friendly_filament(s: str) -> str:
    m = re.match(r"Bambu(.+?)@", s)
    x = m.group(1) if m else s
    x = re.sub(r"(?<=[A-Z])(?=[A-Z][a-z])|(?<=[a-z])(?=[A-Z])", " ", x).strip()
    return x


def extract_3mf_settings(path: Path) -> dict:
    with zipfile.ZipFile(path) as z:
        cfg = json.loads(z.read("Metadata/project_settings.config"))
        ms = z.read("Metadata/model_settings.config").decode("utf-8", "replace")

    used = []
    for m in re.finditer(r'<metadata key="extruder" value="(\d+)"', ms):
        e = int(m.group(1))
        if e not in used:
            used.append(e)
    if not used:
        used = [1]

    types = cfg.get("filament_type", [])
    sets = cfg.get("filament_settings_id", [])
    mats = []
    for e in used:
        i = e - 1
        if i < len(sets):
            name = friendly_filament(sets[i])
        elif i < len(types):
            name = types[i]
        else:
            continue
        if name not in mats:
            mats.append(name)

    support = cfg.get("enable_support", "0") in ("1", 1, True)
    if support:
        st = cfg.get("support_type", "tree(auto)")
        sup = "tree" if "tree" in st else st
        if cfg.get("support_on_build_plate_only", "0") in ("1", 1, True):
            sup += " (build plate only)"
    else:
        sup = "off"

    profile = cfg.get("print_settings_id", "")
    profile = re.sub(r"^(\d+(?:\.\d+)?)mm\s*", r"\1 mm ", profile)
    profile = re.sub(r"@BBL\s*", "@ BBL ", profile)

    nozzle = cfg.get("nozzle_diameter", [""])
    if isinstance(nozzle, list):
        nozzle = nozzle[0] if nozzle else ""
    bed = cfg.get("curr_bed_type", "")
    bed = {
        "TexturedPEIPlate": "Textured PEI Plate",
        "CoolPlate": "Cool plate",
        "EngineeringPlate": "Engineering plate",
        "HighTempPlate": "High temp plate",
    }.get(bed, bed)

    infill = cfg.get("sparse_infill_density", "")
    pattern = cfg.get("sparse_infill_pattern", "")
    return {
        "profile": profile,
        "layer": fmt_mm(cfg.get("layer_height")),
        "first_layer": fmt_mm(cfg.get("initial_layer_print_height")),
        "nozzle": fmt_mm(nozzle) if nozzle else "",
        "walls": str(cfg.get("wall_loops", "")),
        "shells": f"{cfg.get('top_shell_layers', '?')} top / {cfg.get('bottom_shell_layers', '?')} bottom",
        "infill": f"{infill} {pattern}".strip(),
        "supports": sup,
        "material": " + ".join(mats),
        "plate": bed,
    }


def stl_bounds(path: Path):
    data = path.read_bytes()
    if len(data) < 84:
        raise ValueError("too short")
    n = struct.unpack_from("<I", data, 80)[0]
    if 84 + n * 50 != len(data):
        raise ValueError("not a binary STL of the expected size")
    mn = [math.inf] * 3
    mx = [-math.inf] * 3
    off = 84
    for _ in range(n):
        # normal is 12 bytes, then 3 vertices
        v = struct.unpack_from("<9f", data, off + 12)
        for k in range(0, 9, 3):
            for j in range(3):
                x = v[k + j]
                if x < mn[j]:
                    mn[j] = x
                if x > mx[j]:
                    mx[j] = x
        off += 50
    return mn, mx


def iter_versions(index):
    for model in index.get("models", []):
        for version in model.get("versions", []):
            yield model, version


def run_check(index) -> int:
    errors = []
    warnings = []
    if index.get("schema") != 2:
        errors.append(f"schema should be 2, found {index.get('schema')!r}")
    models = index.get("models", [])
    if not models:
        errors.append("no models")
    seen_models = set()
    seen_versions = set()
    seen_aliases = set()
    version_count = 0

    for model in models:
        mid = model.get("id")
        if not mid:
            errors.append("model without id")
            continue
        if mid in seen_models:
            errors.append(f"duplicate model id {mid}")
        seen_models.add(mid)
        if not model.get("name"):
            errors.append(f"{mid}: missing name")
        versions = model.get("versions") or []
        if not versions:
            errors.append(f"{mid}: no versions")
        defaults = [v for v in versions if v.get("default")]
        if len(defaults) > 1:
            errors.append(f"{mid}: more than one default version")
        for v in versions:
            version_count += 1
            vid = v.get("id")
            key = f"{mid}/{vid}"
            if not vid:
                errors.append(f"{mid}: version without id")
                continue
            if key in seen_versions:
                errors.append(f"duplicate version {key}")
            seen_versions.add(key)
            if not v.get("version"):
                warnings.append(f"{key}: no display version")
            if not v.get("name"):
                errors.append(f"{key}: missing name")
            files = v.get("files") or []
            if not files:
                errors.append(f"{key}: no files")
            primaries = [f for f in files if f.get("primary")]
            if len(primaries) != 1:
                errors.append(f"{key}: expected exactly one primary file, found {len(primaries)}")
            for f in files:
                rel = f.get("file", "")
                path = PARTS / rel
                if not path.is_file():
                    errors.append(f"{key}: missing file parts/{rel}")
                elif f.get("type") == "3mf":
                    try:
                        with zipfile.ZipFile(path) as z:
                            z.read("3D/3dmodel.model")
                    except Exception as e:
                        errors.append(f"{key}: invalid 3MF {rel}: {e}")
            prev = v.get("preview")
            if prev and not (PARTS / prev).is_file():
                errors.append(f"{key}: missing preview parts/{prev}")
            primary = primaries[0] if len(primaries) == 1 else next((f for f in files if f.get("type") == "stl"), None)
            if primary and (PARTS / primary.get("file", "")).is_file() and primary.get("type") == "stl":
                p = PARTS / primary["file"]
                try:
                    mn, mx = stl_bounds(p)
                    ext = [mx[i] - mn[i] for i in range(3)]
                    size = v.get("size")
                    if not (isinstance(size, list) and len(size) == 3):
                        errors.append(f"{key}: size must be [X,Y,Z]")
                    else:
                        for i, label in enumerate(("X", "Y", "Z")):
                            if abs(ext[i] - float(size[i])) > 0.25:
                                errors.append(
                                    f"{key}: STL {label} extent {ext[i]:.2f} mm != declared size {size[i]} mm"
                                )
                    if abs(mn[2]) > 0.05:
                        warnings.append(f"{key}: STL bed min Z is {mn[2]:.3f} mm (expected 0)")
                except Exception as e:
                    errors.append(f"{key}: could not read STL {primary['file']}: {e}")
            for alias in v.get("aliases") or []:
                if alias in seen_aliases:
                    errors.append(f"{key}: duplicate alias {alias}")
                seen_aliases.add(alias)
                if alias in seen_models:
                    errors.append(f"{key}: alias {alias} collides with a model id")
        # end versions
    # expected settings match 3MF
    for model, v in iter_versions(index):
        key = f"{model['id']}/{v.get('id')}"
        f3 = next((f for f in v.get("files", []) if f.get("type") == "3mf"), None)
        if f3 and (PARTS / f3["file"]).is_file():
            try:
                got = extract_3mf_settings(PARTS / f3["file"])
                if v.get("settings") != got:
                    errors.append(f"{key}: catalog settings differ from 3MF (run sync-settings)")
            except Exception as e:
                errors.append(f"{key}: could not extract 3MF settings: {e}")
        elif not f3 and v.get("settings"):
            warnings.append(f"{key}: settings present without a 3MF file")

    print(f"models: {len(models)}  versions: {version_count}  aliases: {len(seen_aliases)}")
    for w in warnings:
        print("WARN ", w)
    for e in errors:
        print("ERROR", e)
    if errors:
        print(f"FAILED: {len(errors)} error(s)")
        return 1
    print("OK: catalogue, files, previews, STL bounds and 3MF settings are consistent")
    return 0


def run_sync(index) -> int:
    changed = 0
    for model, v in iter_versions(index):
        f3 = next((f for f in v.get("files", []) if f.get("type") == "3mf"), None)
        if f3 and (PARTS / f3["file"]).is_file():
            new = extract_3mf_settings(PARTS / f3["file"])
            if v.get("settings") != new:
                v["settings"] = new
                changed += 1
        elif v.get("settings") is not None:
            v.pop("settings", None)
            changed += 1
    with INDEX.open("w", encoding="utf-8") as fh:
        json.dump(index, fh, ensure_ascii=False, indent=2)
        fh.write("\n")
    print(f"updated settings on {changed} version(s)")
    return 0


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("command", choices=["check", "sync-settings"])
    args = ap.parse_args()
    with INDEX.open(encoding="utf-8") as fh:
        index = json.load(fh)
    if args.command == "check":
        return run_check(index)
    return run_sync(index)


if __name__ == "__main__":
    sys.exit(main())
