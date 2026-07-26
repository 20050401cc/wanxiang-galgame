from __future__ import annotations

import hashlib
import json
import os
import re
from dataclasses import dataclass
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
SOURCE = Path(os.environ.get("WANXIANG_NOVEL_SOURCE", ROOT.parent / "rebirth_system_xuanhuan_1m" / "exports" / "novel_full.txt"))
OUT = ROOT / "data" / "script.json"
MANIFEST_OUT = ROOT / "data" / "manifest.json"
CHAPTER_DIR = ROOT / "data" / "chapters"


def asset_relative(group: str, key: str) -> str:
    for extension in (".webp", ".png"):
        candidate = ROOT / "assets" / group / f"{key}{extension}"
        if candidate.exists():
            return f"assets/{group}/{key}{extension}"
    return f"assets/{group}/{key}.webp"

CHAPTER_RE = re.compile(r"^第[一二三四五六七八九十百千万零〇两\d]+章\s+(.+)$")
QUOTE_RE = re.compile(r"^[“\"].+[”\"]$")
OPEN_QUOTE_RE = re.compile(r"[“\"]")
INLINE_SPEECH_RE = re.compile(
    r"(?:"
    r"[：:]\s*[“\"]"
    r"|(?:道|说道|问道|问|答道|答|开口|喊道|喝道|吼道|笑道|冷笑|嗤笑|"
    r"低声|轻声|沉声|淡淡道|怒道|厉声|嘶声|朗声|传音|喃喃)"
    r"[^。！？；]{0,6}[：:]?\s*[“\"]"
    r"|[”\"]\s*[^。！？；]{0,14}"
    r"(?:道|说道|问道|问|答道|开口|喊道|喝道|吼道|笑道|低声|轻声|沉声)"
    r")"
)


BACKGROUND_RULES = [
    (
        "reverse_causality_space",
        re.compile(r"逆转因果|重生开始|绑定失败|备用方案|目标时间|宿主已死亡"),
    ),
    (
        "system_mission_panel",
        re.compile(r"任务|奖励|完成|领取|触发|结算|评级"),
    ),
    (
        "causality_debt_ledger",
        re.compile(r"因果点|因果|清算|债|债户|债主|旧账|清账"),
    ),
    (
        "shock_value_surge",
        re.compile(r"震惊值|显圣值|显圣|震惊|敬畏|信服"),
    ),
    (
        "system_interface",
        re.compile(r"【|系统|万象借势|震惊值|显圣值|因果点|任务|绑定"),
    ),
    (
        "return_zero_gate",
        re.compile(r"归零之门|天命退位|新秩序|众生自证|因果之主|拒绝成为新天命"),
    ),
    (
        "outer_heaven_battlefield",
        re.compile(r"天外战场|星墟古道|无光天幕|界外|诸神|诸界|天命军|战舰"),
    ),
    (
        "burial_emperor_plain",
        re.compile(r"葬帝原|埋骨|尸骨|失败救世者|上一纪元|墓|帝骨"),
    ),
    (
        "ancient_world_gate",
        re.compile(r"古界|古族|祖脉|血脉|传承|老祖|古界开门"),
    ),
    (
        "tianjiao_banquet",
        re.compile(r"天骄宴|九州天骄|天骄大会|赌盘|排名|天骄榜|万宗"),
    ),
    (
        "ancient_battlefield",
        re.compile(r"古战场|禁区|断天岭|黑碑林|血月湖|无声谷|战场|残骸"),
    ),
    (
        "sacrifice_hall",
        re.compile(r"鼎炉|祭台|祭火|镇魂钉|玄骨|圣殿|封帝祭坛|祭品|魂飞魄散"),
    ),
    (
        "rebirth_room",
        re.compile(r"夜雨|油灯|床边|药|床沿|窗外|大比前夜|小竹|屋内|木气"),
    ),
    (
        "qinglan_city_night",
        re.compile(r"城中|街|灯笼|雨夜"),
    ),
    (
        "lin_family_hall",
        re.compile(r"退婚|婚书|休书|信物|林家|林清雪"),
    ),
    (
        "lu_family_hall",
        re.compile(r"族堂|族老|账册|少主令|母亲遗物|二房|陆承远"),
    ),
    (
        "pill_pavilion",
        re.compile(r"丹阁|丹方|丹药|丹炉|炼丹|炸炉|丹会|药阁"),
    ),
    (
        "law_enforcement_hall",
        re.compile(r"执法殿|宗规|长老派系|反审判|违规证据|赔罪"),
    ),
    (
        "sect_trial_realm",
        re.compile(r"秘境|试炼|新人考核|源头|灵根|灵脉|灵草|山谷"),
    ),
    (
        "royal_court",
        re.compile(r"王朝|大乾|朝堂|皇室|女帝|登基|皇城|兵权"),
    ),
    (
        "sacred_judgement_hall",
        re.compile(r"圣地|神子|圣女|审判|天命碑|三十三天阙|太初道场|神子试炼"),
    ),
    (
        "qinglan_zong_gate",
        re.compile(r"青岚宗|山门|外门|内门|宗门|考核|祖地|威压阵|执法殿"),
    ),
    (
        "clan_stage",
        re.compile(r"陆家大比|演武场|族老|少主令|陆川|陆承远|青岚城|陆家"),
    ),
]

CHARACTER_RULES = {
    "lu_chenyuan": re.compile(r"陆沉渊|少主"),
    "lin_qingxue": re.compile(r"林清雪|清雪|未婚妻"),
    "qin_wuque": re.compile(r"秦无缺|无缺|天命圣子"),
    "yunheng_zhenren": re.compile(r"云衡真人|云衡|师尊|真人"),
    "xiaozhu": re.compile(r"小竹|丫鬟"),
    "shen_qingluan": re.compile(r"沈清鸾|圣女"),
    "lu_chuan": re.compile(r"陆川|堂弟"),
    "lu_chengyuan": re.compile(r"陆承远|二叔|二爷"),
}

SPEAKER_ALIASES = {
    "陆沉渊": re.compile(r"陆沉渊"),
    "林清雪": re.compile(r"林清雪|清雪"),
    "秦无缺": re.compile(r"秦无缺|无缺"),
    "云衡真人": re.compile(r"云衡真人|云衡"),
    "小竹": re.compile(r"小竹"),
    "沈清鸾": re.compile(r"沈清鸾"),
    "陆川": re.compile(r"陆川"),
    "陆承远": re.compile(r"陆承远"),
}

ADDRESSEE_ALIASES = {
    "陆沉渊": re.compile(r"^(?:陆沉渊|沉渊|陆师兄|堂兄|少主)[，,！!？?]"),
    "林清雪": re.compile(r"^(?:林清雪|清雪)[，,！!？?]"),
    "秦无缺": re.compile(r"^(?:秦无缺|无缺)[，,！!？?]"),
    "云衡真人": re.compile(r"^(?:云衡真人|云衡|师尊|真人)[，,！!？?]"),
    "小竹": re.compile(r"^(?:小竹)[，,！!？?]"),
    "沈清鸾": re.compile(r"^(?:沈清鸾|圣女)[，,！!？?]"),
    "陆川": re.compile(r"^(?:陆川|堂弟)[，,！!？?]"),
    "陆承远": re.compile(r"^(?:陆承远|二叔|二爷)[，,！!？?]"),
}

SPEAKER_ACTION_RE = re.compile(
    r"道|说|问|答|开口|喊|喝|吼|笑|冷哼|嗤笑|声音|语气|嘶声|低声|"
    r"轻声|沉声|怒|抬|看|望|盯|皱|点头|摇头|转身|走|站|伸手|垂眸|"
    r"挑眉|抬眼|闭眼|咬牙|沉默|咳|拍|起身|站起|坐"
)

PRONOUN_CONTINUITY_RE = re.compile(
    r"^(?:他|她)(?:又|却|只|便|忽然|缓缓|淡淡|冷冷|微微)?"
    r"(?:笑|开口|问|说|低声|沉声|冷声|喝|吼|抬|看|望|盯|皱|"
    r"点头|摇头|转身|伸手|垂眸|挑眉|闭|咬牙|沉默|一掌|挥|拍|压下|退|回)"
)

IDENTITY_CUE_RE = re.compile(r"是|正是|原来是|声音|还在|门外")
CONTINUATION_CUE_RE = re.compile(r"静了|安静|沉默|片刻|停顿|顿了顿|一瞬")
CROWD_CUE_RE = re.compile(
    r"(?:众人|人群|全场|满场|场下|弟子们|族人们|修士们|四周|周围|演武场)"
    r"[^。！？]{0,24}(?:议论|喊|惊呼|低呼|哄笑|低笑|窃窃私语|哗然|"
    r"沸腾|炸开|嘲笑|称赞|声音|响起|传来)"
    r"|有人[^。！？]{0,12}(?:道|说|喊|惊呼|开口)"
    r"|低笑声|议论声|哄笑|窃窃私语|一片哗然|一阵惊呼|一阵低呼|爆发出[^。！？]{0,8}笑"
)
SAME_SPEAKER_CUE_RE = re.compile(r"我替你答|继续道|又道|接着道|补充道|重复道|声音更|话音未落")

GENERIC_SPEAKER_RULES = (
    ("大族老", re.compile(r"大族老")),
    ("执事长老", re.compile(r"执事长老")),
    ("族老", re.compile(r"族老")),
    ("长老", re.compile(r"长老")),
    ("执事", re.compile(r"执事")),
    ("裁判", re.compile(r"裁判")),
    ("掌柜", re.compile(r"掌柜")),
    ("管事", re.compile(r"管事")),
    ("使者", re.compile(r"使者")),
    ("守卫", re.compile(r"守卫|侍卫")),
    ("少女", re.compile(r"少女")),
    ("老者", re.compile(r"老者")),
    ("男子", re.compile(r"男子")),
    ("女子", re.compile(r"女子")),
    ("弟子", re.compile(r"弟子")),
)


@dataclass
class Beat:
    id: str
    text: str
    kind: str
    speaker: str
    background: str
    characters: list[str]


def normalize_text(raw: str) -> str:
    raw = raw.replace("\ufeff", "")
    raw = raw.replace("\r\n", "\n").replace("\r", "\n")
    return raw.strip() + "\n"


def detect_background(text: str, current: str) -> str:
    for key, pattern in BACKGROUND_RULES:
        if pattern.search(text):
            return key
    return current or "key_art"


def detect_characters(text: str) -> list[str]:
    chars: list[str] = []
    for key, pattern in CHARACTER_RULES.items():
        if pattern.search(text):
            chars.append(key)
    return chars


def detect_kind(text: str) -> str:
    if text.startswith("【"):
        return "system"
    if QUOTE_RE.match(text) or INLINE_SPEECH_RE.search(text):
        return "dialogue"
    return "narration"


def known_speaker_scores(text: str) -> dict[str, float]:
    scores: dict[str, float] = {}
    for speaker, pattern in SPEAKER_ALIASES.items():
        best = 0.0
        matches = list(pattern.finditer(text))
        for match in matches:
            position = match.start()
            score = 2.0
            if position <= 4:
                score += 8.0
            elif position <= 16:
                score += 5.0
            following = text[match.end() : match.end() + 18]
            if SPEAKER_ACTION_RE.search(following):
                score += 5.0
            preceding = text[max(0, position - 5) : position]
            if re.search(r"看着|望向|盯着|对着|冲着|握住|抓住|扶住|抱住|拉住|向$", preceding):
                score -= 20.0
            best = max(best, score)
        if len(matches) == 1:
            best += 1.0
        if best > 0:
            scores[speaker] = best
    return scores


def strongest_known_speaker(text: str, threshold: float = 7.0) -> str:
    scores = known_speaker_scores(text)
    if not scores:
        return ""
    ranked = sorted(scores.items(), key=lambda item: item[1], reverse=True)
    if ranked[0][1] < threshold:
        return ""
    if len(ranked) > 1 and ranked[0][1] - ranked[1][1] < 2:
        return ""
    return ranked[0][0]


def generic_speaker(text: str, require_action: bool = True) -> str:
    if CROWD_CUE_RE.search(text):
        return "众人"
    if require_action and not SPEAKER_ACTION_RE.search(text):
        return ""
    for label, pattern in GENERIC_SPEAKER_RULES:
        if pattern.search(text):
            return label
    return ""


def detect_inline_speaker(text: str) -> str:
    quote = OPEN_QUOTE_RE.search(text)
    if quote is None:
        return ""

    attribution = re.sub(r"“[^”]*”|\"[^\"]*\"", " ", text)
    speaker = strongest_known_speaker(attribution, threshold=5.0)
    if speaker:
        return speaker
    speaker = generic_speaker(attribution)
    if speaker:
        return speaker

    prefix = text[: quote.start()]
    if prefix:
        speaker = strongest_known_speaker(prefix, threshold=5.0)
        if speaker:
            return speaker
        speaker = generic_speaker(prefix)
        if speaker:
            return speaker

    closing = max(text.rfind("”"), text.rfind('"'))
    if closing >= 0 and closing + 1 < len(text):
        suffix = text[closing + 1 :]
        speaker = strongest_known_speaker(suffix, threshold=5.0)
        if speaker:
            return speaker
        speaker = generic_speaker(suffix)
        if speaker:
            return speaker
    return ""


def quote_addressees(text: str) -> set[str]:
    quote_text = text.lstrip("“\"")
    addressees = {
        speaker
        for speaker, pattern in ADDRESSEE_ALIASES.items()
        if pattern.search(quote_text)
    }
    quote_content = text.strip().strip("“”\"").rstrip("。！？!?…")
    for speaker, pattern in SPEAKER_ALIASES.items():
        if pattern.fullmatch(quote_content):
            addressees.add(speaker)
    return addressees


def contextual_generic_speaker(
    paragraphs: list[str],
    index: int,
    inferred_speakers: list[str],
) -> str:
    previous = paragraphs[index - 1] if index > 0 else ""
    previous_two = paragraphs[index - 2] if index > 1 else ""
    following = paragraphs[index + 1] if index + 1 < len(paragraphs) else ""

    for context in (previous, following):
        speaker = generic_speaker(context)
        if speaker and speaker != "众人":
            return speaker

    if CROWD_CUE_RE.search(previous) or CROWD_CUE_RE.search(previous_two):
        return "众人"
    if inferred_speakers and inferred_speakers[-1] == "众人":
        return "众人"
    return ""


def infer_standalone_speaker(
    paragraphs: list[str],
    index: int,
    previous_speaker: str,
    last_focus: str,
    inferred_speakers: list[str],
) -> str:
    generic = contextual_generic_speaker(paragraphs, index, inferred_speakers)
    if generic:
        return generic
    scores: dict[str, float] = {}

    def add_scores(source: dict[str, float], factor: float) -> None:
        for speaker, score in source.items():
            scores[speaker] = scores.get(speaker, 0.0) + score * factor

    previous = paragraphs[index - 1] if index > 0 else ""
    previous_two = paragraphs[index - 2] if index > 1 else ""
    following = paragraphs[index + 1] if index + 1 < len(paragraphs) else ""
    following_two = paragraphs[index + 2] if index + 2 < len(paragraphs) else ""

    previous_kind = detect_kind(previous) if previous else "narration"
    if previous_kind != "dialogue":
        add_scores(known_speaker_scores(previous), 1.0)
        if not previous_two or detect_kind(previous_two) != "dialogue":
            add_scores(known_speaker_scores(previous_two), 0.58)

    if previous_speaker in SPEAKER_ALIASES:
        if PRONOUN_CONTINUITY_RE.search(previous):
            scores[previous_speaker] = scores.get(previous_speaker, 0.0) + 7.0
        elif previous and QUOTE_RE.match(previous):
            scores[previous_speaker] = scores.get(previous_speaker, 0.0) + 3.0
        elif CONTINUATION_CUE_RE.search(previous):
            scores[previous_speaker] = scores.get(previous_speaker, 0.0) + 6.0
        else:
            scores[previous_speaker] = scores.get(previous_speaker, 0.0) + 1.5
    if last_focus in SPEAKER_ALIASES:
        scores[last_focus] = scores.get(last_focus, 0.0) + 2.0
        if PRONOUN_CONTINUITY_RE.search(previous_two):
            scores[last_focus] = scores.get(last_focus, 0.0) + 5.0

    recent_other = next(
        (
            speaker
            for speaker in reversed(inferred_speakers[-10:])
            if speaker in SPEAKER_ALIASES and speaker != previous_speaker
        ),
        "",
    )
    previous_inline = detect_inline_speaker(previous) if previous else ""
    if SAME_SPEAKER_CUE_RE.search(previous) and previous_speaker in SPEAKER_ALIASES:
        scores[previous_speaker] = scores.get(previous_speaker, 0.0) + 8.0
    elif previous_inline == previous_speaker and recent_other:
        scores[recent_other] = scores.get(recent_other, 0.0) + 8.0
        scores[previous_speaker] = scores.get(previous_speaker, 0.0) - 3.0
    elif previous and QUOTE_RE.match(previous) and "？" in previous and recent_other:
        scores[recent_other] = scores.get(recent_other, 0.0) + 8.0
        scores[previous_speaker] = scores.get(previous_speaker, 0.0) - 2.0
    elif (
        previous
        and QUOTE_RE.match(previous)
        and len(previous) <= 14
        and inferred_speakers
        and inferred_speakers[-1] == previous_speaker
    ):
        scores[previous_speaker] = scores.get(previous_speaker, 0.0) + 3.0

    future_scores = known_speaker_scores(following)
    future_factor = 0.82 if IDENTITY_CUE_RE.search(following) and detect_kind(following) != "dialogue" else 0.12
    add_scores(future_scores, future_factor)
    if (
        following_two
        and not QUOTE_RE.match(following)
        and (IDENTITY_CUE_RE.search(following) or not future_scores)
    ):
        add_scores(known_speaker_scores(following_two), 0.6)

    for addressee in quote_addressees(paragraphs[index]):
        scores[addressee] = scores.get(addressee, 0.0) - 20.0

    ranked = sorted(scores.items(), key=lambda item: item[1], reverse=True)
    if ranked and ranked[0][1] >= 7.0:
        if len(ranked) == 1 or ranked[0][1] - ranked[1][1] >= 2.0:
            return ranked[0][0]
    return generic


def detect_speaker(
    text: str,
    kind: str,
    paragraphs: list[str],
    index: int,
    previous_speaker: str,
    last_focus: str,
    inferred_speakers: list[str],
) -> str:
    if kind == "system":
        return "万象借势系统"
    if kind != "dialogue":
        return ""
    inline = detect_inline_speaker(text)
    if inline:
        return inline
    return infer_standalone_speaker(
        paragraphs,
        index,
        previous_speaker,
        last_focus,
        inferred_speakers,
    )


def split_chapters(text: str) -> list[dict]:
    lines = [line.strip() for line in text.splitlines()]
    title = lines[0] if lines else "万象清算：重生后我让天命退位"
    author = lines[1] if len(lines) > 1 and lines[1].startswith("作者") else ""

    chapters: list[dict] = []
    current: dict | None = None
    buffer: list[str] = []

    def flush() -> None:
        nonlocal current, buffer
        if current is None:
            return
        paragraphs = [p for p in buffer if p]
        current["paragraphs"] = paragraphs
        chapters.append(current)
        buffer = []

    for i, line in enumerate(lines):
        if i < 2 and (line == title or line == author):
            continue
        match = CHAPTER_RE.match(line)
        if match:
            flush()
            current = {
                "id": f"ch{len(chapters) + 1:04d}",
                "index": len(chapters) + 1,
                "title": line,
            }
            continue
        if current is None:
            if line:
                current = {"id": "ch0000", "index": 0, "title": "序章"}
                buffer.append(line)
            continue
        buffer.append(line)
    flush()

    return [
        {
            "meta": {
                "title": title,
                "author": author.replace("作者：", "") if author else "",
            },
            "chapters": chapters,
        }
    ][0]


def build() -> dict:
    raw = SOURCE.read_text(encoding="utf-8")
    normalized = normalize_text(raw)
    source_hash = hashlib.sha256(normalized.encode("utf-8")).hexdigest()
    split = split_chapters(normalized)

    total_beats = 0
    dialogue_count = 0
    attributed_dialogue_count = 0
    last_bg = "key_art"
    processed_chapters = []

    for chapter in split["chapters"]:
        beats: list[Beat] = []
        paragraphs = chapter["paragraphs"]
        previous_speaker = ""
        last_focus = ""
        inferred_speakers: list[str] = []
        for paragraph_index, text in enumerate(paragraphs, start=1):
            bg = detect_background(text, last_bg)
            chars = detect_characters(text)
            kind = detect_kind(text)
            speaker = detect_speaker(
                text,
                kind,
                paragraphs,
                paragraph_index - 1,
                previous_speaker,
                last_focus,
                inferred_speakers,
            )
            beat = Beat(
                id=f"{chapter['id']}_b{paragraph_index:04d}",
                text=text,
                kind=kind,
                speaker=speaker,
                background=bg,
                characters=chars,
            )
            beats.append(beat)
            total_beats += 1
            if kind == "dialogue":
                dialogue_count += 1
                if speaker:
                    attributed_dialogue_count += 1
            last_bg = bg
            inferred_speakers.append(speaker)
            if speaker in SPEAKER_ALIASES:
                previous_speaker = speaker
                last_focus = speaker
            elif kind == "narration":
                focus = strongest_known_speaker(text)
                if focus:
                    last_focus = focus

        processed_chapters.append(
            {
                "id": chapter["id"],
                "index": chapter["index"],
                "title": chapter["title"],
                "beatCount": len(beats),
                "beats": [beat.__dict__ for beat in beats],
            }
        )

    payload = {
        "meta": {
            **split["meta"],
            "sourceFile": SOURCE.name,
            "sourceSha256": source_hash,
            "sourceCharacters": len(normalized),
            "chapterCount": len(processed_chapters),
            "beatCount": total_beats,
            "dialogueCount": dialogue_count,
            "attributedDialogueCount": attributed_dialogue_count,
            "restorationPolicy": "Every displayed story beat stores an exact paragraph from novel_full.txt; scene, speaker, and asset cues are additive metadata only.",
            "speakerInferencePolicy": "High-confidence attribution from inline tags and local action context; ambiguous dialogue remains anonymous instead of being forced onto a named character.",
        },
        "assets": {
            "backgrounds": {
                key: asset_relative("backgrounds", key)
                for key in (
                    "key_art", "sacrifice_hall", "rebirth_room", "qinglan_city_night", "lu_family_hall",
                    "lin_family_hall", "clan_stage", "qinglan_zong_gate", "law_enforcement_hall",
                    "sect_trial_realm", "pill_pavilion", "royal_court", "sacred_judgement_hall",
                    "tianjiao_banquet", "ancient_world_gate", "ancient_battlefield", "burial_emperor_plain",
                    "outer_heaven_battlefield", "return_zero_gate", "system_mission_panel", "causality_debt_ledger",
                    "shock_value_surge", "reverse_causality_space", "system_interface", "system_void",
                )
            },
            "characters": {
                key: asset_relative("characters", key)
                for key in (
                    "lu_chenyuan", "lin_qingxue", "qin_wuque", "yunheng_zhenren",
                    "xiaozhu", "shen_qingluan", "lu_chuan", "lu_chengyuan",
                )
            },
        },
        "chapters": processed_chapters,
    }
    return payload


if __name__ == "__main__":
    payload = build()
    OUT.parent.mkdir(parents=True, exist_ok=True)
    CHAPTER_DIR.mkdir(parents=True, exist_ok=True)

    OUT.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
    for old in CHAPTER_DIR.glob("*.json"):
        old.unlink()

    chapter_summaries = []
    for chapter in payload["chapters"]:
        chapter_path = CHAPTER_DIR / f"{chapter['id']}.json"
        chapter_path.write_text(json.dumps(chapter, ensure_ascii=False, indent=2), encoding="utf-8")
        chapter_summaries.append(
            {
                "id": chapter["id"],
                "index": chapter["index"],
                "title": chapter["title"],
                "beatCount": chapter["beatCount"],
                "path": f"data/chapters/{chapter['id']}.json",
            }
        )

    manifest = {
        "meta": payload["meta"],
        "assets": payload["assets"],
        "chapters": chapter_summaries,
    }
    MANIFEST_OUT.write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8")

    print(f"Wrote {OUT}")
    print(f"Wrote {MANIFEST_OUT}")
    print(f"Wrote {len(chapter_summaries)} chapter files to {CHAPTER_DIR}")
    print(f"chapters={payload['meta']['chapterCount']} beats={payload['meta']['beatCount']} sha256={payload['meta']['sourceSha256']}")
