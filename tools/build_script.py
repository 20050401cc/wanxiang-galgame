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


SYSTEM_BACKGROUND_RULES = [
    (
        "reverse_causality_space",
        re.compile(r"逆转因果|重生开始|绑定失败|备用方案|目标时间|宿主已死亡"),
    ),
    (
        "system_mission_panel",
        re.compile(r"任务|奖励|完成|领取|触发|结算|评级|礼包|获得："),
    ),
    (
        "causality_debt_ledger",
        re.compile(r"因果点|因果债|债册|债户|债主|清账"),
    ),
    (
        "shock_value_surge",
        re.compile(r"震惊值|显圣值|显圣护体|公开显圣"),
    ),
]

SYSTEM_VISUAL_RE = re.compile(
    r"^(?:【|系统(?:声音|提示|界面)|那道声音|冰冷机械音|眼前浮现|光幕|面板)"
    r"|脑海(?:中|里).{0,12}(?:声音|提示)|盯着那行|数据面板"
)
SYSTEM_SHORT_CONTINUATION_RE = re.compile(
    r"震惊值|显圣值|显圣护体|公开显圣|因果点|任务|奖励|礼包|系统"
)

CHAPTER_BACKGROUND_RULES = [
    ("sacrifice_hall", re.compile(r"重生大比前夜")),
    ("rebirth_room", re.compile(r"三日破境")),
    ("clan_stage", re.compile(r"一指惊全场|族规如刀|生死台开")),
    ("lu_family_hall", re.compile(r"祠堂验骨|祖祠反审|家宴争锋|二房清账")),
    ("lin_family_hall", re.compile(r"退婚上门|我休了你")),
    ("pill_pavilion", re.compile(r"药阁账册|丹炉将炸|丹会封神")),
    ("qinglan_city_night", re.compile(r"黑市废矿|夜杀追兵")),
    (
        "qinglan_zong_gate",
        re.compile(
            r"招新之前|山门受辱|入门三关|外门杂役|杂役院立规矩|外门挑战榜|"
            r"贡献殿打脸|剑台一鸣|拒绝拜师|外门第一战|新人问剑|断剑有灵"
        ),
    ),
    ("law_enforcement_hall", re.compile(r"宗规审判|宗门问罪|旧案再开|执法殿前|一令压堂")),
    ("sect_trial_realm", re.compile(r"秘境名额|秘境开启|入境第一杀|赤月妖潮|灵泉争夺|绝境显圣")),
    (
        "ancient_battlefield",
        re.compile(r"玄骨灵髓|古棺传承|禁区围猎|前世残影|赤月核心|逆命一剑|以阵开天"),
    ),
    ("royal_court", re.compile(r"帝都风雪|朝堂反审|女帝初醒|世家跪令")),
    (
        "sacred_judgement_hall",
        re.compile(r"圣地会审|天碑留名|神子破防|圣女作证|一剑清场|盲女赠剑|云衡来信"),
    ),
    ("tianjiao_banquet", re.compile(r"万宗低眉|天骄围猎|九州赌局|誓碑倒转|宴上清算|赌盘翻天")),
    ("ancient_world_gate", re.compile(r"祖地裂门|古界认主|祖脉反噬|老祖失声|血债成碑")),
    ("burial_emperor_plain", re.compile(r"尸骨开口")),
    (
        "outer_heaven_battlefield",
        re.compile(r"星墟立军|伪神落座|系统真名|司命断线|战场归账|万界作证|旧敌反噬"),
    ),
    ("return_zero_gate", re.compile(r"源海开门|天命退位|众生自证")),
]

PHYSICAL_SCENE_RULES = [
    (
        "return_zero_gate",
        re.compile(r"归零之门|源海之门|天命之门"),
    ),
    (
        "outer_heaven_battlefield",
        re.compile(r"天外战场|星墟古道|无光天幕|界外战场|天命军阵|战舰"),
    ),
    (
        "burial_emperor_plain",
        re.compile(r"葬帝原|帝墓|埋骨之地"),
    ),
    (
        "ancient_world_gate",
        re.compile(r"古界之门|古界入口|古族祖地|祖脉深处"),
    ),
    (
        "tianjiao_banquet",
        re.compile(r"天骄宴|九州宴|宴会大殿|宴厅"),
    ),
    (
        "ancient_battlefield",
        re.compile(r"古战场|断天岭|黑碑林|血月湖|无声谷|禁区入口"),
    ),
    (
        "sacrifice_hall",
        re.compile(r"鼎炉|祭台|祭火|镇魂钉|封帝祭坛"),
    ),
    (
        "rebirth_room",
        re.compile(r"窗外夜雨|屋内|房中|床边|床沿|卧房"),
    ),
    (
        "qinglan_city_night",
        re.compile(r"青岚城(?:长街|街道|城门)|长街|黑市|矿区|雨夜中，青岚城"),
    ),
    (
        "lin_family_hall",
        re.compile(r"林家(?:大厅|厅堂|族堂|府邸|大门|门前)"),
    ),
    (
        "lu_family_hall",
        re.compile(r"陆家(?:祠堂|祖祠|族堂|议事厅|大厅|族库)|祖祠|族堂"),
    ),
    (
        "pill_pavilion",
        re.compile(r"丹阁|药阁|丹房|炼丹房|丹会会场"),
    ),
    (
        "law_enforcement_hall",
        re.compile(r"执法殿|问罪殿|审判堂"),
    ),
    (
        "sect_trial_realm",
        re.compile(r"赤月秘境|秘境入口|秘境深处|试炼之地|灵泉|山谷"),
    ),
    (
        "royal_court",
        re.compile(r"大乾朝堂|朝堂|皇宫|皇城|帝都"),
    ),
    (
        "sacred_judgement_hall",
        re.compile(r"圣地(?:大殿|审判厅)|天命碑前|三十三天阙|太初道场"),
    ),
    (
        "qinglan_zong_gate",
        re.compile(r"青岚宗(?:山门|外门|内门)|山门前|宗门广场|外门广场|贡献殿|杂役院"),
    ),
    (
        "clan_stage",
        re.compile(r"陆家演武场|演武场|擂台|比武台|生死台|剑台"),
    ),
]

SCENE_TRANSITION_RE = re.compile(
    r"来到|抵达|踏入|走进|进入|回到|返回|赶到|赶往|前往|去往|奔向|"
    r"走向|降临|出现在|推开.{0,6}门|踏上|落在"
)
NON_SCENE_REFERENCE_RE = re.compile(
    r"没有|不是|并非|想起|回忆|前世|曾经|曾在|曾于|传闻|听说|仿佛|"
    r"如同|像是|地图|账册|记录|写着|标着|提及|提起|关于|有关|来自|"
    r"出自|留下|带着|仍带|方向|传来|看见他|见他|证明|昨夜|昨日|"
    r"前日|三日前|数日前|先前|此前|当年|上一场|明日|后日|三日后"
)
SCENE_OPENING_PREFIX_RE = re.compile(
    r"^(?:(?:此时|这时|与此同时|片刻后|半个时辰后|一炷香后|不久后|"
    r"随后|很快|次日|翌日|当天|清晨|黄昏|入夜|夜色中|雨夜中)"
    r"[，,\s]*)?$"
)
LOCATION_SUFFIX_RE = re.compile(
    r"^(?:之)?(?:中|内|里|外|前|后|上|下|旁|边|深处|入口|东侧|"
    r"西侧|南侧|北侧|中央|尽头)"
)
SOURCE_LOCATION_RE = re.compile(
    r"(?:从|离开|走出|逃出|撤出|送出|来自|出自|带着|留下|关于|"
    r"有关|提到|说起|想起|看见|望见|听见|传来).{0,10}$"
)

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
    overlay: str
    characters: list[str]


def normalize_text(raw: str) -> str:
    raw = raw.replace("\ufeff", "")
    raw = raw.replace("\r\n", "\n").replace("\r", "\n")
    return raw.strip() + "\n"


def chapter_background(title: str, current: str, opening: str = "") -> str:
    for key, pattern in CHAPTER_BACKGROUND_RULES:
        if pattern.search(title):
            return key
    opening_candidates: list[tuple[int, int, int, str]] = []
    opening_text = re.split(r"[。！？；]", opening, maxsplit=1)[0][:160]
    for rule_index, (key, pattern) in enumerate(PHYSICAL_SCENE_RULES):
        match = pattern.search(opening_text)
        if match:
            opening_candidates.append(
                (match.start(), -len(match.group()), rule_index, key)
            )
    if opening_candidates:
        return min(opening_candidates)[3]
    return current or "key_art"


def classify_system_background(text: str) -> str:
    for key, pattern in SYSTEM_BACKGROUND_RULES:
        if pattern.search(text):
            return key
    return "system_interface"


def detect_system_background(text: str, kind: str) -> str:
    stripped = text.strip()
    is_visual = kind == "system" or bool(SYSTEM_VISUAL_RE.search(stripped))
    if not is_visual:
        return ""
    return classify_system_background(stripped)


def detect_physical_background(text: str, current: str, kind: str) -> str:
    if kind != "narration":
        return current

    scene_text = "。".join(re.split(r"[。！？；]", text, maxsplit=2)[:2])[:220]
    if NON_SCENE_REFERENCE_RE.search(scene_text):
        return current

    candidates: list[tuple[int, int, str]] = []
    for rule_index, (key, pattern) in enumerate(PHYSICAL_SCENE_RULES):
        for match in pattern.finditer(scene_text):
            prefix = scene_text[: match.start()]
            segment_prefix = re.split(r"[。！？；]", prefix)[-1].strip()
            nearby_prefix = prefix[-24:]
            suffix = scene_text[match.end() : match.end() + 8]
            if SOURCE_LOCATION_RE.search(nearby_prefix):
                continue

            destination = bool(SCENE_TRANSITION_RE.search(nearby_prefix))
            scene_opening = bool(SCENE_OPENING_PREFIX_RE.fullmatch(segment_prefix))
            if not destination and not scene_opening:
                continue

            score = 100 if destination else 50
            if LOCATION_SUFFIX_RE.search(suffix):
                score += 20
            if key == current:
                score += 5
            score += min(len(match.group()), 8)
            candidates.append((score, -rule_index, key))

    if not candidates:
        return current
    return max(candidates)[2]


def background_run_stats(chapters: list[dict]) -> tuple[int, int, int]:
    backgrounds = [
        beat["background"]
        for chapter in chapters
        for beat in chapter["beats"]
    ]
    if not backgrounds:
        return 0, 0, 0

    run_count = 1
    single_beat_run_count = 0
    current = backgrounds[0]
    run_length = 1
    for background in backgrounds[1:]:
        if background == current:
            run_length += 1
            continue
        if run_length == 1:
            single_beat_run_count += 1
        run_count += 1
        current = background
        run_length = 1
    if run_length == 1:
        single_beat_run_count += 1
    return run_count - 1, run_count, single_beat_run_count


def system_overlay_stats(chapters: list[dict]) -> tuple[int, int, int]:
    overlay_beat_count = 0
    run_count = 0
    single_beat_run_count = 0
    active_overlay = ""
    run_length = 0

    for chapter in chapters:
        for beat in chapter["beats"]:
            overlay = beat["overlay"]
            if overlay:
                overlay_beat_count += 1
            if overlay and overlay == active_overlay:
                run_length += 1
                continue
            if active_overlay:
                run_count += 1
                if run_length == 1:
                    single_beat_run_count += 1
            active_overlay = overlay
            run_length = 1 if overlay else 0

    if active_overlay:
        run_count += 1
        if run_length == 1:
            single_beat_run_count += 1
    return overlay_beat_count, run_count, single_beat_run_count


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
    physical_bg = "key_art"
    processed_chapters = []

    for chapter in split["chapters"]:
        beats: list[Beat] = []
        paragraphs = chapter["paragraphs"]
        physical_bg = chapter_background(
            chapter["title"],
            physical_bg,
            paragraphs[0] if paragraphs else "",
        )
        active_system_bg = ""
        previous_speaker = ""
        last_focus = ""
        inferred_speakers: list[str] = []
        for paragraph_index, text in enumerate(paragraphs, start=1):
            kind = detect_kind(text)
            system_bg = detect_system_background(text, kind)
            next_text = paragraphs[paragraph_index] if paragraph_index < len(paragraphs) else ""
            next_system_bg = (
                detect_system_background(next_text, detect_kind(next_text))
                if next_text
                else ""
            )
            if (
                not system_bg
                and next_system_bg
                and len(text) <= 80
                and (
                    active_system_bg
                    or kind == "dialogue"
                    or SYSTEM_SHORT_CONTINUATION_RE.search(text)
                )
            ):
                system_bg = (
                    classify_system_background(text)
                    if SYSTEM_SHORT_CONTINUATION_RE.search(text)
                    else active_system_bg or next_system_bg
                )
            if system_bg:
                if not active_system_bg or system_bg == "reverse_causality_space":
                    active_system_bg = system_bg
                overlay = active_system_bg
            else:
                active_system_bg = ""
                physical_bg = detect_physical_background(text, physical_bg, kind)
                overlay = ""

            chars = detect_characters(text)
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
                background=physical_bg,
                overlay=overlay,
                characters=chars,
            )
            beats.append(beat)
            total_beats += 1
            if kind == "dialogue":
                dialogue_count += 1
                if speaker:
                    attributed_dialogue_count += 1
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

    (
        background_transition_count,
        background_run_count,
        single_beat_background_run_count,
    ) = background_run_stats(processed_chapters)
    (
        system_overlay_beat_count,
        system_overlay_run_count,
        single_beat_system_overlay_run_count,
    ) = system_overlay_stats(processed_chapters)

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
            "backgroundTransitionCount": background_transition_count,
            "backgroundRunCount": background_run_count,
            "singleBeatBackgroundRunCount": single_beat_background_run_count,
            "systemOverlayBeatCount": system_overlay_beat_count,
            "systemOverlayRunCount": system_overlay_run_count,
            "singleBeatSystemOverlayRunCount": single_beat_system_overlay_run_count,
            "restorationPolicy": "Every displayed story beat stores an exact paragraph from novel_full.txt; scene, speaker, and asset cues are additive metadata only.",
            "speakerInferencePolicy": "High-confidence attribution from inline tags and local action context; ambiguous dialogue remains anonymous instead of being forced onto a named character.",
            "sceneDirectionPolicy": "Chapter-level physical locations persist until explicit scene movement; system visuals render as a separate temporary overlay without replacing the remembered location.",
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
