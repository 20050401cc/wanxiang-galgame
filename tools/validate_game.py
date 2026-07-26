from __future__ import annotations

import hashlib
import json
import os
import struct
import sys
from pathlib import Path

from build_script import (
    background_run_stats,
    build,
    normalize_text,
    system_overlay_stats,
)


ROOT = Path(__file__).resolve().parents[1]
SCRIPT_PATH = ROOT / "data" / "script.json"
MANIFEST_PATH = ROOT / "data" / "manifest.json"
SOURCE_PATH = Path(os.environ.get("WANXIANG_NOVEL_SOURCE", ROOT.parent / "rebirth_system_xuanhuan_1m" / "exports" / "novel_full.txt"))

SPEAKER_REGRESSIONS = {
    "ch0001_b0003": "云衡真人",
    "ch0001_b0006": "云衡真人",
    "ch0001_b0016": "林清雪",
    "ch0001_b0020": "秦无缺",
    "ch0001_b0022": "秦无缺",
    "ch0001_b0035": "云衡真人",
    "ch0001_b0037": "云衡真人",
    "ch0001_b0081": "小竹",
    "ch0001_b0084": "陆沉渊",
    "ch0001_b0093": "陆沉渊",
    "ch0001_b0094": "小竹",
    "ch0001_b0162": "小竹",
}

BACKGROUND_REGRESSIONS = {
    "ch0001_b0001": "sacrifice_hall",
    "ch0001_b0009": "sacrifice_hall",
    "ch0001_b0012": "sacrifice_hall",
    "ch0001_b0042": "sacrifice_hall",
    "ch0001_b0044": "sacrifice_hall",
    "ch0001_b0052": "rebirth_room",
    "ch0001_b0055": "rebirth_room",
    "ch0001_b0059": "rebirth_room",
    "ch0001_b0064": "rebirth_room",
    "ch0001_b0087": "rebirth_room",
    "ch0001_b0101": "rebirth_room",
    "ch0001_b0154": "rebirth_room",
    "ch0001_b0171": "qinglan_city_night",
    "ch0002_b0001": "clan_stage",
    "ch0002_b0030": "clan_stage",
    "ch0002_b0106": "clan_stage",
    "ch0002_b0239": "clan_stage",
    "ch0015_b0001": "ancient_battlefield",
    "ch0015_b0002": "ancient_battlefield",
    "ch0020_b0001": "qinglan_zong_gate",
    "ch0020_b0002": "qinglan_zong_gate",
    "ch0021_b0001": "qinglan_zong_gate",
    "ch0021_b0002": "qinglan_zong_gate",
    "ch0050_b0001": "qinglan_zong_gate",
    "ch0090_b0001": "royal_court",
    "ch0130_b0001": "sacred_judgement_hall",
}

OVERLAY_REGRESSIONS = {
    "ch0001_b0001": "",
    "ch0001_b0042": "system_interface",
    "ch0001_b0044": "reverse_causality_space",
    "ch0001_b0049": "",
    "ch0001_b0052": "",
    "ch0001_b0100": "system_interface",
    "ch0001_b0112": "system_interface",
    "ch0001_b0113": "system_interface",
    "ch0001_b0116": "system_interface",
    "ch0001_b0117": "",
    "ch0001_b0120": "",
    "ch0001_b0123": "system_mission_panel",
    "ch0001_b0128": "system_mission_panel",
    "ch0001_b0129": "",
    "ch0001_b0130": "shock_value_surge",
    "ch0001_b0133": "shock_value_surge",
    "ch0001_b0134": "",
    "ch0001_b0151": "system_mission_panel",
    "ch0001_b0153": "system_mission_panel",
    "ch0001_b0154": "",
}

SYSTEM_OVERLAYS = {
    "system_mission_panel",
    "causality_debt_ledger",
    "shock_value_surge",
    "reverse_causality_space",
    "system_interface",
    "system_void",
}


def read_image_info(path: Path) -> dict:
    with path.open("rb") as fh:
        header = fh.read(32)
    if header[:8] == b"\x89PNG\r\n\x1a\n":
        width, height, bit_depth, color_type = struct.unpack(">IIBB", header[16:26])
        return {
            "width": width,
            "height": height,
            "bitDepth": bit_depth,
            "colorType": color_type,
            "hasAlpha": color_type in (4, 6),
            "format": "PNG",
        }
    if header[:4] == b"RIFF" and header[8:12] == b"WEBP":
        raw = path.read_bytes()
        chunk = raw[12:16]
        if chunk == b"VP8X":
            return {
                "width": 1 + int.from_bytes(raw[24:27], "little"),
                "height": 1 + int.from_bytes(raw[27:30], "little"),
                "bitDepth": None,
                "colorType": "VP8X",
                "hasAlpha": bool(raw[20] & 0x10),
                "format": "WEBP",
            }
        if chunk == b"VP8 ":
            frame = raw.find(b"\x9d\x01\x2a", 20)
            if frame < 0:
                raise ValueError(f"{path} has no readable VP8 frame header")
            return {
                "width": int.from_bytes(raw[frame + 3:frame + 5], "little") & 0x3FFF,
                "height": int.from_bytes(raw[frame + 5:frame + 7], "little") & 0x3FFF,
                "bitDepth": None,
                "colorType": "VP8",
                "hasAlpha": False,
                "format": "WEBP",
            }
        if chunk == b"VP8L" and raw[20:21] == b"/":
            bits = int.from_bytes(raw[21:25], "little")
            return {
                "width": 1 + (bits & 0x3FFF),
                "height": 1 + ((bits >> 14) & 0x3FFF),
                "bitDepth": None,
                "colorType": "VP8L",
                "hasAlpha": False,
                "format": "WEBP",
            }
        raise ValueError(f"{path} has an unsupported WEBP chunk: {chunk!r}")
    raise ValueError(f"{path} is not a supported PNG or WEBP image")


def sha256_normalized(path: Path) -> str:
    text = normalize_text(path.read_text(encoding="utf-8"))
    return hashlib.sha256(text.encode("utf-8")).hexdigest()


def fail(message: str) -> None:
    print(f"FAIL: {message}")
    raise SystemExit(1)


def main() -> None:
    if not MANIFEST_PATH.exists():
        fail(f"manifest missing: {MANIFEST_PATH}")
    if not SCRIPT_PATH.exists():
        fail(f"script missing: {SCRIPT_PATH}")

    data = json.loads(MANIFEST_PATH.read_text(encoding="utf-8"))
    full_script = json.loads(SCRIPT_PATH.read_text(encoding="utf-8"))
    source_available = SOURCE_PATH.exists()
    rebuilt = build() if source_available else None

    if source_available and data["meta"]["sourceSha256"] != sha256_normalized(SOURCE_PATH):
        fail("manifest sourceSha256 does not match current source novel")
    if source_available and data["meta"]["sourceSha256"] != rebuilt["meta"]["sourceSha256"]:
        fail("rebuilt source hash mismatch")
    if full_script["meta"]["sourceSha256"] != data["meta"]["sourceSha256"]:
        fail("full script sourceSha256 does not match manifest")
    if data["meta"]["chapterCount"] != len(data["chapters"]):
        fail("chapterCount does not match chapters array")
    if data["meta"]["chapterCount"] != 430:
        fail(f"expected 430 chapters, got {data['meta']['chapterCount']}")

    text_count = 0
    dialogue_count = 0
    attributed_dialogue_count = 0
    observed_regressions: dict[str, str] = {}
    observed_backgrounds: dict[str, str] = {}
    observed_overlays: dict[str, str] = {}
    loaded_chapters: list[dict] = []
    for chapter_index, summary in enumerate(data["chapters"]):
        chapter_path = ROOT / summary["path"]
        if not chapter_path.exists():
            fail(f"chapter file missing: {summary['path']}")
        chapter = json.loads(chapter_path.read_text(encoding="utf-8"))
        rebuilt_chapter = rebuilt["chapters"][chapter_index] if rebuilt else None
        if rebuilt_chapter and (summary["id"] != rebuilt_chapter["id"] or chapter["id"] != rebuilt_chapter["id"]):
            fail(f"chapter id mismatch at {chapter_index + 1}")
        if rebuilt_chapter and summary["title"] != rebuilt_chapter["title"]:
            fail(f"manifest chapter title mismatch at {chapter_index + 1}")
        if rebuilt_chapter and chapter["title"] != rebuilt_chapter["title"]:
            fail(f"chapter title mismatch at {chapter_index + 1}")
        if chapter["beatCount"] != len(chapter["beats"]):
            fail(f"beatCount mismatch in {chapter['title']}")
        if summary["beatCount"] != chapter["beatCount"]:
            fail(f"manifest beatCount mismatch in {chapter['title']}")
        if rebuilt_chapter and chapter["beatCount"] != rebuilt_chapter["beatCount"]:
            fail(f"rebuilt beat count mismatch in {chapter['title']}")
        if full_script["chapters"][chapter_index] != chapter:
            fail(f"full script and chapter file differ at {chapter['title']}")
        loaded_chapters.append(chapter)
        for beat_index, beat in enumerate(chapter["beats"]):
            if rebuilt_chapter and beat != rebuilt_chapter["beats"][beat_index]:
                fail(f"beat metadata mismatch at chapter {chapter_index + 1}, beat {beat_index + 1}")
            if not isinstance(beat.get("speaker"), str):
                fail(f"speaker must be a string at chapter {chapter_index + 1}, beat {beat_index + 1}")
            if not isinstance(beat.get("background"), str):
                fail(f"background must be a string at chapter {chapter_index + 1}, beat {beat_index + 1}")
            if not isinstance(beat.get("overlay"), str):
                fail(f"overlay must be a string at chapter {chapter_index + 1}, beat {beat_index + 1}")
            if beat["background"] in SYSTEM_OVERLAYS:
                fail(f"system visual leaked into physical background at {beat['id']}")
            if beat["overlay"] and beat["overlay"] not in SYSTEM_OVERLAYS:
                fail(f"unknown system overlay at {beat['id']}: {beat['overlay']}")
            if beat["kind"] == "dialogue":
                dialogue_count += 1
                if beat["speaker"]:
                    attributed_dialogue_count += 1
            if beat["id"] in SPEAKER_REGRESSIONS:
                observed_regressions[beat["id"]] = beat["speaker"]
            if beat["id"] in BACKGROUND_REGRESSIONS:
                observed_backgrounds[beat["id"]] = beat["background"]
            if beat["id"] in OVERLAY_REGRESSIONS:
                observed_overlays[beat["id"]] = beat["overlay"]
            text_count += 1

    if text_count != data["meta"]["beatCount"]:
        fail("beatCount does not match actual total")
    if data["meta"].get("dialogueCount") != dialogue_count:
        fail("dialogueCount does not match actual dialogue total")
    if data["meta"].get("attributedDialogueCount") != attributed_dialogue_count:
        fail("attributedDialogueCount does not match actual attributed dialogue total")
    for beat_id, expected_speaker in SPEAKER_REGRESSIONS.items():
        if observed_regressions.get(beat_id) != expected_speaker:
            fail(
                f"speaker regression at {beat_id}: "
                f"expected {expected_speaker}, got {observed_regressions.get(beat_id, '<missing>')}"
            )
    for beat_id, expected_background in BACKGROUND_REGRESSIONS.items():
        if observed_backgrounds.get(beat_id) != expected_background:
            fail(
                f"background regression at {beat_id}: "
                f"expected {expected_background}, got {observed_backgrounds.get(beat_id, '<missing>')}"
            )
    for beat_id, expected_overlay in OVERLAY_REGRESSIONS.items():
        if observed_overlays.get(beat_id) != expected_overlay:
            fail(
                f"overlay regression at {beat_id}: "
                f"expected {expected_overlay or '<none>'}, got {observed_overlays.get(beat_id, '<missing>') or '<none>'}"
            )

    background_metrics = background_run_stats(loaded_chapters)
    overlay_metrics = system_overlay_stats(loaded_chapters)
    expected_background_metrics = (
        data["meta"].get("backgroundTransitionCount"),
        data["meta"].get("backgroundRunCount"),
        data["meta"].get("singleBeatBackgroundRunCount"),
    )
    expected_overlay_metrics = (
        data["meta"].get("systemOverlayBeatCount"),
        data["meta"].get("systemOverlayRunCount"),
        data["meta"].get("singleBeatSystemOverlayRunCount"),
    )
    if background_metrics != expected_background_metrics:
        fail(f"background metrics mismatch: expected {expected_background_metrics}, got {background_metrics}")
    if overlay_metrics != expected_overlay_metrics:
        fail(f"system overlay metrics mismatch: expected {expected_overlay_metrics}, got {overlay_metrics}")
    if background_metrics[0] > 250:
        fail(f"physical scene transitions are too noisy: {background_metrics[0]}")
    if background_metrics[2] != 0:
        fail(f"single-beat physical scene runs detected: {background_metrics[2]}")
    if overlay_metrics[0] <= 0 or overlay_metrics[1] <= 0:
        fail("system overlay cues are missing")

    checked_assets: list[str] = []
    for group, assets in data["assets"].items():
        for asset_id, relative in assets.items():
            path = ROOT / relative
            if not path.exists():
                fail(f"asset missing: {relative}")
            if path.stat().st_size <= 0:
                fail(f"asset is empty: {relative}")
            info = read_image_info(path)
            if info["width"] < 900 or info["height"] < 900:
                fail(f"asset resolution too small: {relative} {info['width']}x{info['height']}")
            if group == "characters" and not info["hasAlpha"]:
                fail(f"character sprite is not transparent: {relative}")
            checked_assets.append(f"{relative} {info['width']}x{info['height']} {info['format']}")

    if source_available:
        print("OK: source hash, manifest, per-chapter files, exact text/metadata mapping, speaker/scene regressions, and image assets verified")
    else:
        print(f"WARN: source novel not found at {SOURCE_PATH}; packaged script and image assets verified")
    print(f"chapters={data['meta']['chapterCount']} beats={data['meta']['beatCount']} sha256={data['meta']['sourceSha256']}")
    print(f"dialogues={dialogue_count} attributed={attributed_dialogue_count} anonymous={dialogue_count - attributed_dialogue_count}")
    print(
        "scene_transitions="
        f"{background_metrics[0]} scene_runs={background_metrics[1]} "
        f"single_beat_scene_runs={background_metrics[2]} "
        f"system_overlay_beats={overlay_metrics[0]} overlay_runs={overlay_metrics[1]}"
    )
    for asset in checked_assets:
        print(f"asset={asset}")


if __name__ == "__main__":
    try:
        main()
    except SystemExit:
        raise
    except Exception as exc:
        print(f"FAIL: {exc}")
        sys.exit(1)
