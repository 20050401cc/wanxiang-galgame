const SAVE_KEY = "wanxiang-galgame-save-v5";
const SAVE_SLOTS_KEY = "wanxiang-galgame-save-slots-v1";
const READ_PROGRESS_KEY = "wanxiang-galgame-read-progress-v1";
const BUILD_ID = "20260727-procedural-audio";

const app = document.querySelector("#app");
const background = document.querySelector("#background");
const backgroundNext = document.querySelector("#backgroundNext");
const systemOverlay = document.querySelector("#systemOverlay");
const atmosphere = document.querySelector("#atmosphere");
const sceneFlash = document.querySelector("#sceneFlash");
const titleScreen = document.querySelector("#titleScreen");
const titleMeta = document.querySelector("#titleMeta");
const titleChapterCount = document.querySelector("#titleChapterCount");
const titleBeatCount = document.querySelector("#titleBeatCount");
const chapterLabel = document.querySelector("#chapterLabel");
const progressLabel = document.querySelector("#progressLabel");
const progressFill = document.querySelector("#progressFill");
const speaker = document.querySelector("#speaker");
const kindLabel = document.querySelector("#kindLabel");
const sceneContext = document.querySelector("#sceneContext");
const textPageLabel = document.querySelector("#textPageLabel");
const beatIndex = document.querySelector("#beatIndex");
const storyText = document.querySelector("#storyText");
const nextBtnLabel = document.querySelector("#nextBtnLabel");
const charLu = document.querySelector("#charLu");
const charLin = document.querySelector("#charLin");
const charQin = document.querySelector("#charQin");
const charYun = document.querySelector("#charYun");
const charXiaozhu = document.querySelector("#charXiaozhu");
const charShen = document.querySelector("#charShen");
const charLuChuan = document.querySelector("#charLuChuan");
const charLuChengyuan = document.querySelector("#charLuChengyuan");
const chapterPanel = document.querySelector("#chapterPanel");
const logPanel = document.querySelector("#logPanel");
const savePanel = document.querySelector("#savePanel");
const chapterList = document.querySelector("#chapterList");
const textLog = document.querySelector("#textLog");
const logStats = document.querySelector("#logStats");
const sourceInfo = document.querySelector("#sourceInfo");
const saveSlots = document.querySelector("#saveSlots");
const chapterSearch = document.querySelector("#chapterSearch");
const chapterStats = document.querySelector("#chapterStats");
const settingsPanel = document.querySelector("#settingsPanel");
const hudActions = document.querySelector("#hudActions");
const moreBtn = document.querySelector("#moreBtn");
const toast = document.querySelector("#toast");
const fontSizeRange = document.querySelector("#fontSizeRange");
const fontSizeValue = document.querySelector("#fontSizeValue");
const textSpeedRange = document.querySelector("#textSpeedRange");
const textSpeedValue = document.querySelector("#textSpeedValue");
const autoScaleRange = document.querySelector("#autoScaleRange");
const autoScaleValue = document.querySelector("#autoScaleValue");
const ambientVolumeRange = document.querySelector("#ambientVolumeRange");
const ambientVolumeValue = document.querySelector("#ambientVolumeValue");
const audioMutedToggle = document.querySelector("#audioMutedToggle");
const audioStatus = document.querySelector("#audioStatus");
const soundBtn = document.querySelector("#soundBtn");
const reduceMotionToggle = document.querySelector("#reduceMotionToggle");
const paginateTextToggle = document.querySelector("#paginateTextToggle");

const state = {
  data: null,
  chapterIndex: 0,
  beatIndex: 0,
  textPages: [],
  textPageIndex: 0,
  titleVisible: true,
  auto: false,
  autoTimer: null,
  revealTimer: null,
  revealGeneration: 0,
  revealCharacters: [],
  revealIndex: 0,
  textRevealComplete: true,
  currentBackground: "",
  currentOverlay: "",
  activeBackground: background,
  chapter: null,
  chapterCache: new Map(),
  readProgress: {},
  loadingChapter: false,
  toastTimer: null,
  settings: {
    fontSize: 20,
    textSpeed: 2,
    autoScale: 1,
    ambientVolume: 22,
    audioMuted: false,
    reduceMotion: false,
    paginateText: true,
  },
};

const fallbackBackgrounds = {
  system_void: "key_art",
};

const sceneNames = {
  key_art: "命运裂隙",
  sacrifice_hall: "祭火台",
  rebirth_room: "重生雨夜",
  qinglan_city_night: "青岚城",
  lu_family_hall: "陆家族堂",
  lin_family_hall: "林家退婚厅",
  clan_stage: "家族演武场",
  qinglan_zong_gate: "青岚宗山门",
  law_enforcement_hall: "执法殿",
  sect_trial_realm: "赤月秘境",
  pill_pavilion: "丹阁",
  royal_court: "大乾朝堂",
  sacred_judgement_hall: "圣地审判厅",
  tianjiao_banquet: "九州天骄宴",
  ancient_world_gate: "古界之门",
  ancient_battlefield: "古战场",
  burial_emperor_plain: "葬帝原",
  outer_heaven_battlefield: "天外战场",
  return_zero_gate: "归零之门",
  system_mission_panel: "系统任务界面",
  causality_debt_ledger: "因果债册",
  shock_value_surge: "显圣值涌动",
  reverse_causality_space: "逆转因果空间",
  system_interface: "系统界面",
  system_void: "系统虚空",
};

const ambienceLabels = {
  embers: "祭火余烬",
  rain: "雨夜檐声",
  wind: "荒原风声",
  hall: "幽殿回声",
  cosmic: "因果低鸣",
  quiet: "静夜底噪",
};

const ambienceSceneGroups = {
  embers: new Set(["sacrifice_hall", "pill_pavilion"]),
  rain: new Set(["rebirth_room", "qinglan_city_night"]),
  hall: new Set([
    "lu_family_hall",
    "lin_family_hall",
    "law_enforcement_hall",
    "royal_court",
    "sacred_judgement_hall",
    "tianjiao_banquet",
  ]),
  wind: new Set([
    "clan_stage",
    "qinglan_zong_gate",
    "sect_trial_realm",
    "ancient_world_gate",
    "ancient_battlefield",
    "burial_emperor_plain",
    "outer_heaven_battlefield",
  ]),
  cosmic: new Set([
    "key_art",
    "return_zero_gate",
    "system_mission_panel",
    "causality_debt_ledger",
    "shock_value_surge",
    "reverse_causality_space",
    "system_interface",
    "system_void",
  ]),
};

const audioState = {
  context: null,
  masterGain: null,
  noiseBuffer: null,
  desiredBase: "cosmic",
  desiredOverlay: "",
  layers: {
    base: null,
    overlay: null,
  },
  activated: false,
  unavailable: false,
};

const characterElements = {
  lu_chenyuan: charLu,
  lin_qingxue: charLin,
  qin_wuque: charQin,
  yunheng_zhenren: charYun,
  xiaozhu: charXiaozhu,
  shen_qingluan: charShen,
  lu_chuan: charLuChuan,
  lu_chengyuan: charLuChengyuan,
};

const speakerCharacterKeys = {
  陆沉渊: "lu_chenyuan",
  林清雪: "lin_qingxue",
  秦无缺: "qin_wuque",
  云衡真人: "yunheng_zhenren",
  小竹: "xiaozhu",
  沈清鸾: "shen_qingluan",
  陆川: "lu_chuan",
  陆承远: "lu_chengyuan",
};

const characterFocusPatterns = {
  lu_chenyuan: /陆沉渊|少主/,
  lin_qingxue: /林清雪|清雪/,
  qin_wuque: /秦无缺|无缺|天命圣子/,
  yunheng_zhenren: /云衡真人|云衡|师尊/,
  xiaozhu: /小竹/,
  shen_qingluan: /沈清鸾/,
  lu_chuan: /陆川/,
  lu_chengyuan: /陆承远|二叔|二爷/,
};

function q(id) {
  return document.querySelector(id);
}

function ambienceForScene(sceneKey = "") {
  for (const [mood, scenes] of Object.entries(ambienceSceneGroups)) {
    if (scenes.has(sceneKey)) return mood;
  }
  return "quiet";
}

function createNoiseBuffer(context) {
  const duration = 4;
  const buffer = context.createBuffer(1, context.sampleRate * duration, context.sampleRate);
  const data = buffer.getChannelData(0);
  let previous = 0;
  for (let index = 0; index < data.length; index += 1) {
    const white = Math.random() * 2 - 1;
    previous = previous * 0.985 + white * 0.015;
    data[index] = white * 0.68 + previous * 0.32;
  }
  return buffer;
}

function createNoiseLayer(group, options = {}) {
  const context = audioState.context;
  if (!context || !audioState.noiseBuffer) return [];
  const source = context.createBufferSource();
  const filter = context.createBiquadFilter();
  const gain = context.createGain();
  source.buffer = audioState.noiseBuffer;
  source.loop = true;
  filter.type = options.filterType || "bandpass";
  filter.frequency.value = options.frequency || 1000;
  filter.Q.value = options.q || 0.7;
  gain.gain.value = options.gain || 0.03;
  source.connect(filter);
  filter.connect(gain);
  gain.connect(group);

  const sources = [source];
  if (options.modRate && options.modDepth) {
    const lfo = context.createOscillator();
    const lfoGain = context.createGain();
    lfo.frequency.value = options.modRate;
    lfoGain.gain.value = options.modDepth;
    lfo.connect(lfoGain);
    lfoGain.connect(gain.gain);
    lfo.start();
    sources.push(lfo);
  }
  source.start(0, Math.random() * audioState.noiseBuffer.duration);
  return sources;
}

function createToneLayer(group, options = {}) {
  const context = audioState.context;
  if (!context) return [];
  const tone = context.createOscillator();
  const gain = context.createGain();
  tone.type = options.type || "sine";
  tone.frequency.value = options.frequency || 80;
  gain.gain.value = options.gain || 0.01;
  tone.connect(gain);
  gain.connect(group);

  const sources = [tone];
  if (options.modRate && options.modDepth) {
    const lfo = context.createOscillator();
    const lfoGain = context.createGain();
    lfo.frequency.value = options.modRate;
    lfoGain.gain.value = options.modDepth;
    lfo.connect(lfoGain);
    lfoGain.connect(gain.gain);
    lfo.start();
    sources.push(lfo);
  }
  tone.start();
  return sources;
}

function createAmbienceLayer(mood) {
  const context = audioState.context;
  if (!context || !audioState.masterGain) return null;
  const group = context.createGain();
  const sources = [];
  group.gain.value = 0;
  group.connect(audioState.masterGain);

  if (mood === "rain") {
    sources.push(...createNoiseLayer(group, {
      frequency: 3400,
      q: 0.58,
      gain: 0.11,
      modRate: 0.17,
      modDepth: 0.018,
    }));
    sources.push(...createNoiseLayer(group, {
      filterType: "lowpass",
      frequency: 360,
      gain: 0.025,
      modRate: 0.09,
      modDepth: 0.007,
    }));
  } else if (mood === "embers") {
    sources.push(...createNoiseLayer(group, {
      frequency: 2300,
      q: 0.9,
      gain: 0.045,
      modRate: 3.7,
      modDepth: 0.014,
    }));
    sources.push(...createToneLayer(group, {
      type: "triangle",
      frequency: 62,
      gain: 0.008,
      modRate: 0.21,
      modDepth: 0.003,
    }));
  } else if (mood === "wind") {
    sources.push(...createNoiseLayer(group, {
      frequency: 680,
      q: 0.52,
      gain: 0.074,
      modRate: 0.08,
      modDepth: 0.024,
    }));
    sources.push(...createToneLayer(group, {
      frequency: 48,
      gain: 0.006,
      modRate: 0.12,
      modDepth: 0.002,
    }));
  } else if (mood === "hall") {
    sources.push(...createNoiseLayer(group, {
      filterType: "lowpass",
      frequency: 430,
      gain: 0.023,
      modRate: 0.07,
      modDepth: 0.006,
    }));
    sources.push(...createToneLayer(group, {
      frequency: 98,
      gain: 0.011,
      modRate: 0.05,
      modDepth: 0.003,
    }));
    sources.push(...createToneLayer(group, {
      frequency: 147,
      gain: 0.005,
      modRate: 0.04,
      modDepth: 0.0015,
    }));
  } else if (mood === "cosmic") {
    sources.push(...createNoiseLayer(group, {
      filterType: "lowpass",
      frequency: 920,
      gain: 0.019,
      modRate: 0.11,
      modDepth: 0.006,
    }));
    sources.push(...createToneLayer(group, {
      frequency: 55,
      gain: 0.011,
      modRate: 0.08,
      modDepth: 0.003,
    }));
    sources.push(...createToneLayer(group, {
      frequency: 82.4,
      gain: 0.008,
      modRate: 0.13,
      modDepth: 0.002,
    }));
  } else {
    sources.push(...createNoiseLayer(group, {
      filterType: "lowpass",
      frequency: 520,
      gain: 0.014,
      modRate: 0.06,
      modDepth: 0.004,
    }));
  }

  return { mood, group, sources };
}

function rampAudioParam(param, target, duration = 0.7) {
  const context = audioState.context;
  if (!context) return;
  const now = context.currentTime;
  if (typeof param.cancelAndHoldAtTime === "function") {
    param.cancelAndHoldAtTime(now);
  } else {
    const current = param.value;
    param.cancelScheduledValues(now);
    param.setValueAtTime(current, now);
  }
  param.linearRampToValueAtTime(target, now + Math.max(0.01, duration));
}

function retireAmbienceLayer(layer, duration = 0.7) {
  const context = audioState.context;
  if (!context || !layer) return;
  const stopAt = context.currentTime + duration + 0.08;
  rampAudioParam(layer.group.gain, 0, duration);
  for (const source of layer.sources) {
    try {
      source.stop(stopAt);
    } catch {
      // The source may already be scheduled to stop after a rapid scene change.
    }
  }
  window.setTimeout(() => {
    try {
      layer.group.disconnect();
    } catch {
      // The page may have closed while the crossfade was finishing.
    }
  }, Math.ceil((duration + 0.12) * 1000));
}

function switchAmbienceLayer(layerName, mood) {
  if (!audioState.context || !audioState.masterGain) return;
  const current = audioState.layers[layerName];
  if (current?.mood === mood) return;
  if (current) retireAmbienceLayer(current);
  audioState.layers[layerName] = null;
  if (!mood) return;

  const next = createAmbienceLayer(mood);
  if (!next) return;
  audioState.layers[layerName] = next;
  rampAudioParam(next.group.gain, layerName === "overlay" ? 0.42 : 1, 0.85);
}

function syncAmbienceLayers() {
  if (!audioState.context || !audioState.masterGain) return;
  switchAmbienceLayer("base", audioState.desiredBase);
  switchAmbienceLayer("overlay", audioState.desiredOverlay);
}

function audioSceneLabel() {
  const base = ambienceLabels[audioState.desiredBase] || ambienceLabels.quiet;
  return audioState.desiredOverlay ? `${base} + 系统低鸣` : base;
}

function updateAudioUi() {
  const muted = state.settings.audioMuted;
  const contextState = audioState.context?.state || "idle";
  const status = audioState.unavailable
    ? "unavailable"
    : muted
      ? "muted"
      : audioState.activated
        ? contextState
        : "idle";
  document.documentElement.dataset.audioState = status;
  app.dataset.audioBase = audioState.desiredBase;
  app.dataset.audioOverlay = audioState.desiredOverlay;
  ambientVolumeRange.value = String(state.settings.ambientVolume);
  ambientVolumeValue.textContent = `${state.settings.ambientVolume}%`;
  audioMutedToggle.checked = muted;
  soundBtn.disabled = audioState.unavailable;
  soundBtn.classList.toggle("is-active", !muted && contextState === "running");
  soundBtn.textContent = muted ? "静音" : "声景";
  soundBtn.setAttribute("aria-pressed", String(!muted));
  soundBtn.title = muted ? "恢复环境声（M）" : "静音环境声（M）";

  if (audioState.unavailable) {
    audioStatus.textContent = "当前浏览器不支持程序化环境声；阅读功能不受影响。";
  } else if (muted) {
    audioStatus.textContent = `${audioSceneLabel()} · 已静音`;
  } else if (!audioState.activated) {
    audioStatus.textContent = `${audioSceneLabel()} · 进入剧情后播放`;
  } else if (contextState === "running") {
    audioStatus.textContent = `${audioSceneLabel()} · 音量 ${state.settings.ambientVolume}%`;
  } else {
    audioStatus.textContent = `${audioSceneLabel()} · 等待浏览器音频授权`;
  }
}

function setAudioMasterLevel(immediate = false) {
  if (!audioState.masterGain) {
    updateAudioUi();
    return;
  }
  const target = state.settings.audioMuted ? 0 : state.settings.ambientVolume / 100;
  rampAudioParam(audioState.masterGain.gain, target, immediate ? 0.01 : 0.16);
  updateAudioUi();
}

function ensureAudioContext() {
  if (audioState.context || audioState.unavailable) return audioState.context;
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) {
    audioState.unavailable = true;
    updateAudioUi();
    return null;
  }
  try {
    audioState.context = new AudioContextClass({ latencyHint: "playback" });
    audioState.masterGain = audioState.context.createGain();
    audioState.noiseBuffer = createNoiseBuffer(audioState.context);
    audioState.masterGain.gain.value = 0;
    audioState.masterGain.connect(audioState.context.destination);
    audioState.context.onstatechange = updateAudioUi;
    return audioState.context;
  } catch {
    audioState.unavailable = true;
    updateAudioUi();
    return null;
  }
}

async function activateAudio() {
  if (state.settings.audioMuted) {
    updateAudioUi();
    return false;
  }
  const context = ensureAudioContext();
  if (!context) return false;
  audioState.activated = true;
  syncAmbienceLayers();
  setAudioMasterLevel();
  if (context.state === "suspended") {
    try {
      await context.resume();
    } catch {
      updateAudioUi();
      return false;
    }
  }
  syncAmbienceLayers();
  setAudioMasterLevel();
  updateAudioUi();
  return context.state === "running";
}

function setAudioBackground(sceneKey) {
  audioState.desiredBase = ambienceForScene(sceneKey);
  app.dataset.audioBase = audioState.desiredBase;
  syncAmbienceLayers();
  updateAudioUi();
}

function setAudioOverlay(overlayKey) {
  audioState.desiredOverlay = overlayKey ? "cosmic" : "";
  app.dataset.audioOverlay = audioState.desiredOverlay;
  syncAmbienceLayers();
  updateAudioUi();
}

function chapterSummary(index = state.chapterIndex) {
  return state.data.chapters[index];
}

function currentChapter() {
  return state.chapter;
}

function currentBeat() {
  return currentChapter()?.beats[state.beatIndex];
}

function assetPath(kind, key) {
  if (kind === "backgrounds") {
    const mapped = state.data.assets.backgrounds[key] || state.data.assets.backgrounds[fallbackBackgrounds[key]];
    return mapped || state.data.assets.backgrounds.key_art;
  }
  return state.data.assets.characters[key];
}

function setBackground(key) {
  const bgKey = key === "system_void" ? "key_art" : key;
  setAudioBackground(bgKey);
  const src = assetPath("backgrounds", bgKey);
  if (!src || state.currentBackground === src) {
    if (state.activeBackground.complete && state.activeBackground.naturalWidth > 0) {
      state.activeBackground.classList.add("is-ready", "is-active");
    }
    return;
  }
  state.currentBackground = src;
  const current = state.activeBackground;
  const target = current === background ? backgroundNext : background;
  target.classList.remove("is-ready", "is-active");
  target.onload = () => {
    target.classList.add("is-ready", "is-active");
    current.classList.remove("is-active", "is-ready");
    state.activeBackground = target;
    stageScene();
  };
  target.src = src;
  setAtmosphere(bgKey);
}

function setSystemOverlay(key) {
  const overlayKey = key || "";
  app.dataset.overlay = overlayKey;
  if (!overlayKey) {
    setAudioOverlay("");
    state.currentOverlay = "";
    systemOverlay.classList.remove("is-active");
    return;
  }

  const src = assetPath("backgrounds", overlayKey);
  if (!src) {
    setAudioOverlay("");
    state.currentOverlay = "";
    systemOverlay.classList.remove("is-active");
    return;
  }
  setAudioOverlay(overlayKey);
  if (state.currentOverlay === overlayKey && systemOverlay.complete && systemOverlay.naturalWidth > 0) {
    systemOverlay.classList.add("is-active");
    return;
  }
  if (systemOverlay.getAttribute("src") === src && systemOverlay.complete && systemOverlay.naturalWidth > 0) {
    state.currentOverlay = overlayKey;
    systemOverlay.classList.add("is-active");
    return;
  }

  state.currentOverlay = overlayKey;
  systemOverlay.classList.remove("is-active");
  systemOverlay.onload = () => {
    if (state.currentOverlay === overlayKey) {
      systemOverlay.classList.add("is-active");
    }
  };
  systemOverlay.src = src;
}

function stageScene() {
  if (state.settings.reduceMotion) return;
  sceneFlash.classList.remove("is-playing");
  void sceneFlash.offsetWidth;
  sceneFlash.classList.add("is-playing");
}

function setAtmosphere(backgroundKey) {
  const effect = backgroundKey.includes("rebirth_room") || backgroundKey.includes("city_night")
    ? "rain"
    : backgroundKey.includes("battlefield") || backgroundKey.includes("burial")
      ? "ash"
      : backgroundKey.includes("system") || backgroundKey.includes("reverse_causality") || backgroundKey.includes("return_zero")
        ? "cosmic"
        : "dust";
  atmosphere.dataset.effect = effect;
  atmosphere.innerHTML = "";
  const count = state.settings.reduceMotion ? 0 : effect === "rain" ? 18 : effect === "cosmic" ? 12 : 10;
  for (let index = 0; index < count; index += 1) {
    const particle = document.createElement("i");
    particle.style.setProperty("--particle-x", `${(index * 37) % 100}%`);
    particle.style.setProperty("--particle-delay", `${(index % 7) * -0.7}s`);
    particle.style.setProperty("--particle-duration", `${4 + (index % 5)}s`);
    atmosphere.appendChild(particle);
  }
}

function addCharacterScore(scores, key, score) {
  if (!key || !characterElements[key] || score <= 0) return;
  scores.set(key, (scores.get(key) || 0) + score);
}

function focusedCharacters(beat) {
  const firstClause = beat.text.split(/[，。！？；：]/, 1)[0].replace(/^[“"【]/, "");
  const focused = [];
  for (const [key, pattern] of Object.entries(characterFocusPatterns)) {
    if (pattern.test(firstClause)) focused.push(key);
  }
  return focused;
}

function stagedCharacters() {
  const chapter = currentChapter();
  if (!chapter) return [];
  const scores = new Map();
  const start = Math.max(0, state.beatIndex - 4);
  const end = state.beatIndex;

  for (let index = start; index <= end; index += 1) {
    const beat = chapter.beats[index];
    const distance = Math.abs(index - state.beatIndex);
    const speakerKey = speakerCharacterKeys[beat.speaker];
    addCharacterScore(scores, speakerKey, distance === 0 ? 100 : 26 - distance * 4);
    for (const key of focusedCharacters(beat)) {
      addCharacterScore(scores, key, distance === 0 ? 18 : 13 - distance * 2);
    }
    if (distance === 0) {
      for (const key of beat.characters || []) {
        addCharacterScore(scores, key, 3);
      }
    }
  }

  const limit = window.matchMedia("(max-width: 760px)").matches ? 2 : 3;
  return [...scores.entries()]
    .filter(([, score]) => score >= 8)
    .sort((left, right) => right[1] - left[1])
    .slice(0, limit)
    .map(([key]) => key);
}

function setCharacters(beat) {
  const visibleCharacters = new Set(stagedCharacters());
  const activeCharacter = speakerCharacterKeys[beat.speaker] || "";
  for (const [key, element] of Object.entries(characterElements)) {
    const visible = visibleCharacters.has(key);
    if (visible && !element.src) {
      const src = assetPath("characters", key);
      if (src) element.src = src;
    }
    element.classList.toggle("is-visible", visible);
    element.classList.toggle("is-speaking", visible && key === activeCharacter);
    element.classList.toggle("is-supporting", visible && Boolean(activeCharacter) && key !== activeCharacter);
  }
}

function kindName(kind) {
  if (kind === "dialogue") return "对白";
  if (kind === "system") return "系统";
  return "原文";
}

function sceneName(backgroundKey) {
  return sceneNames[backgroundKey] || "天命未明";
}

const textSpeedLabels = ["即时", "快速", "标准", "舒缓"];
const textSpeedDelays = [0, 11, 22, 36];

function currentTextPage() {
  return state.textPages[state.textPageIndex] || currentBeat()?.text || "";
}

function loadReadProgress() {
  try {
    const parsed = JSON.parse(localStorage.getItem(READ_PROGRESS_KEY) || "{}");
    const storedChapters = parsed?.chapters;
    if (!storedChapters || typeof storedChapters !== "object" || Array.isArray(storedChapters)) {
      return {};
    }
    const progress = {};
    for (const chapter of state.data.chapters) {
      const readCount = Number(storedChapters[chapter.id]);
      if (!Number.isInteger(readCount) || readCount <= 0) continue;
      progress[chapter.id] = Math.min(chapter.beatCount, readCount);
    }
    return progress;
  } catch {
    return {};
  }
}

function writeReadProgress() {
  try {
    localStorage.setItem(READ_PROGRESS_KEY, JSON.stringify({
      version: 1,
      chapters: state.readProgress,
      updatedAt: new Date().toISOString(),
    }));
  } catch {
    // Reading must continue even if private mode or storage quotas block persistence.
  }
}

function chapterReadCount(chapter) {
  return Math.max(0, Math.min(chapter.beatCount, Number(state.readProgress[chapter.id]) || 0));
}

function markCurrentBeatRead() {
  const chapter = currentChapter();
  if (!chapter || state.textPageIndex < state.textPages.length - 1) return;
  const readCount = Math.min(chapter.beatCount, state.beatIndex + 1);
  if (readCount <= chapterReadCount(chapter)) return;
  state.readProgress[chapter.id] = readCount;
  writeReadProgress();
  updateChapterProgressItem(state.chapterIndex);
}

function cancelTextRevealAnimation() {
  window.clearTimeout(state.revealTimer);
  state.revealTimer = null;
  state.revealGeneration += 1;
  storyText.classList.remove("is-revealing");
}

function updateNextButtonLabel() {
  if (!state.textRevealComplete) {
    nextBtnLabel.textContent = "显示全文";
    q("#nextBtn").title = "显示当前页全文";
    return;
  }
  const hasNextPage = state.textPageIndex < state.textPages.length - 1;
  nextBtnLabel.textContent = hasNextPage ? "下一页" : "下一句";
  q("#nextBtn").title = hasNextPage ? "下一页" : "下一句";
}

function revealDelayAfter(character) {
  const baseDelay = textSpeedDelays[state.settings.textSpeed] || 0;
  if (/[。！？!?…]/.test(character)) return baseDelay * 7;
  if (/[，、；：,:;]/.test(character)) return baseDelay * 3;
  return baseDelay;
}

function finishTextReveal({ schedule = true } = {}) {
  cancelTextRevealAnimation();
  const fullText = currentTextPage();
  state.revealCharacters = Array.from(fullText);
  state.revealIndex = state.revealCharacters.length;
  state.textRevealComplete = true;
  storyText.textContent = fullText;
  storyText.setAttribute("aria-label", fullText);
  app.dataset.textReveal = "complete";
  markCurrentBeatRead();
  updateNextButtonLabel();
  if (schedule && state.auto) scheduleAuto();
}

function startTextReveal({ animate = true, schedule = true, startIndex = 0 } = {}) {
  cancelTextRevealAnimation();
  const fullText = currentTextPage();
  const characters = Array.from(fullText);
  state.revealCharacters = characters;
  state.revealIndex = Math.max(0, Math.min(Number(startIndex) || 0, characters.length));
  storyText.setAttribute("aria-label", fullText);

  const shouldAnimate = (
    animate
    && !state.settings.reduceMotion
    && state.settings.textSpeed > 0
    && state.revealIndex < characters.length
  );
  if (!shouldAnimate) {
    finishTextReveal({ schedule });
    return;
  }

  state.textRevealComplete = false;
  app.dataset.textReveal = "active";
  storyText.classList.add("is-revealing");
  storyText.textContent = characters.slice(0, state.revealIndex).join("");
  updateNextButtonLabel();
  const generation = state.revealGeneration;

  const revealNext = () => {
    if (generation !== state.revealGeneration) return;
    state.revealIndex += 1;
    storyText.textContent = characters.slice(0, state.revealIndex).join("");
    if (state.revealIndex >= characters.length) {
      finishTextReveal({ schedule });
      return;
    }
    state.revealTimer = window.setTimeout(
      revealNext,
      revealDelayAfter(characters[state.revealIndex - 1]),
    );
  };

  revealNext();
}

function naturalPageEnd(characters, start, fit) {
  if (fit >= characters.length) return characters.length;
  const minimum = start + Math.max(1, Math.floor((fit - start) * 0.58));
  const strongBreak = /[。！？；…】]/;
  const closingQuote = /[”’」』]/;
  const weakBreak = /[，、：]/;

  for (let index = fit - 1; index >= minimum; index -= 1) {
    if (strongBreak.test(characters[index])) return index + 1;
    if (
      closingQuote.test(characters[index])
      && index > start
      && strongBreak.test(characters[index - 1])
    ) {
      return index + 1;
    }
  }
  for (let index = fit - 1; index >= minimum; index -= 1) {
    if (weakBreak.test(characters[index])) return index + 1;
  }
  return fit;
}

function paginateStoryText(text) {
  const fullText = String(text || "");
  cancelTextRevealAnimation();
  storyText.classList.toggle("is-paged", state.settings.paginateText);
  if (!state.settings.paginateText || !fullText) return [fullText];

  const characters = Array.from(fullText);
  const pages = [];
  storyText.classList.add("is-measuring");

  try {
    if (storyText.clientWidth <= 0 || storyText.clientHeight <= 0) {
      return [fullText];
    }

    let start = 0;
    while (start < characters.length) {
      let low = start + 1;
      let high = characters.length;
      let fit = start;

      while (low <= high) {
        const middle = Math.floor((low + high) / 2);
        storyText.textContent = characters.slice(start, middle).join("");
        const fits = (
          storyText.scrollHeight <= storyText.clientHeight + 1
          && storyText.scrollWidth <= storyText.clientWidth + 1
        );
        if (fits) {
          fit = middle;
          low = middle + 1;
        } else {
          high = middle - 1;
        }
      }

      if (fit <= start) fit = start + 1;
      const end = naturalPageEnd(characters, start, fit);
      pages.push(characters.slice(start, end).join(""));
      start = end;
    }
  } finally {
    storyText.classList.remove("is-measuring");
  }

  return pages.length > 0 && pages.join("") === fullText ? pages : [fullText];
}

function currentPageStartOffset() {
  return state.textPages
    .slice(0, state.textPageIndex)
    .reduce((total, page) => total + Array.from(page).length, 0);
}

function pageIndexForOffset(pages, offset) {
  let consumed = 0;
  for (let index = 0; index < pages.length; index += 1) {
    const pageLength = Array.from(pages[index]).length;
    if (offset < consumed + pageLength) return index;
    consumed += pageLength;
  }
  return Math.max(0, pages.length - 1);
}

async function waitForStoryLayout() {
  if (document.fonts?.ready) {
    await document.fonts.ready.catch(() => {});
  }
  await new Promise((resolve) => {
    window.requestAnimationFrame(() => window.requestAnimationFrame(resolve));
  });
}

function renderTextPage({ persist = true, schedule = true, reveal = true } = {}) {
  const chapter = currentChapter();
  if (!chapter) return;

  window.clearTimeout(state.autoTimer);
  const pageCount = Math.max(1, state.textPages.length);
  state.textPageIndex = Math.max(0, Math.min(state.textPageIndex, pageCount - 1));
  storyText.scrollTop = 0;
  textPageLabel.textContent = pageCount > 1
    ? `${state.textPageIndex + 1}/${pageCount}`
    : "";
  app.dataset.textPage = String(state.textPageIndex + 1);
  app.dataset.textPages = String(pageCount);

  const chapterProgress = (
    state.beatIndex + (state.textPageIndex + 1) / pageCount
  ) / Math.max(1, chapter.beatCount);
  progressFill.style.width = `${Math.min(100, chapterProgress * 100)}%`;
  progressLabel.textContent = (
    `${chapter.index}章 · ${state.beatIndex + 1} / ${chapter.beatCount}`
    + (pageCount > 1 ? ` · ${state.textPageIndex + 1} / ${pageCount}页` : "")
  );

  startTextReveal({ animate: reveal, schedule });
  if (persist) save(false);
}

function repaginateCurrentBeat() {
  const beat = currentBeat();
  if (!beat) return;
  const offset = currentPageStartOffset();
  state.textPages = paginateStoryText(beat.text);
  state.textPageIndex = pageIndexForOffset(state.textPages, offset);
  renderTextPage({ reveal: false });
}

function setControlsDisabled(disabled) {
  for (const selector of ["#startBtn", "#continueBtn", "#nextBtn", "#prevBtn", "#autoBtn", "#chapterBtn", "#logBtn", "#settingsBtn", "#saveBtn", "#soundBtn", "#moreBtn"]) {
    const button = q(selector);
    if (button) button.disabled = disabled;
  }
  for (const button of saveSlots.querySelectorAll("button")) {
    button.disabled = disabled;
  }
}

async function loadChapter(index) {
  const safeIndex = Math.max(0, Math.min(index, state.data.chapters.length - 1));
  const summary = chapterSummary(safeIndex);
  if (state.chapterCache.has(summary.id)) {
    return state.chapterCache.get(summary.id);
  }

  state.loadingChapter = true;
  setControlsDisabled(true);
  cancelTextRevealAnimation();
  state.textRevealComplete = true;
  app.dataset.textReveal = "complete";
  progressLabel.textContent = `读取第 ${summary.index} 章中...`;
  storyText.textContent = "正在读取本章原文。";
  storyText.setAttribute("aria-label", "正在读取本章原文。");

  try {
    const response = await fetch(`${summary.path}?v=${BUILD_ID}`);
    if (!response.ok) throw new Error(`章节加载失败 ${summary.title}: HTTP ${response.status}`);
    const chapter = await response.json();
    if (chapter.id !== summary.id || chapter.beatCount !== summary.beatCount || !Array.isArray(chapter.beats)) {
      throw new Error(`章节数据校验失败：${summary.title}`);
    }
    state.chapterCache.set(summary.id, chapter);
    return chapter;
  } finally {
    state.loadingChapter = false;
    setControlsDisabled(false);
  }
}

async function goToChapter(index, beatIndex = 0, textPageIndex = 0, textPageOffset = null) {
  const chapter = await loadChapter(index);
  state.loadingChapter = true;
  setControlsDisabled(true);
  try {
    state.chapterIndex = Math.max(0, Math.min(index, state.data.chapters.length - 1));
    state.chapter = chapter;
    state.beatIndex = Math.max(0, Math.min(beatIndex, chapter.beats.length - 1));
    showTitle(false);
    await waitForStoryLayout();
    renderBeat(textPageIndex, textPageOffset);
    preloadAround(state.chapterIndex);
  } finally {
    state.loadingChapter = false;
    setControlsDisabled(false);
  }
}

function preloadAround(index) {
  for (const nextIndex of [index + 1, index - 1]) {
    if (nextIndex < 0 || nextIndex >= state.data.chapters.length) continue;
    const summary = chapterSummary(nextIndex);
    if (state.chapterCache.has(summary.id)) continue;
    fetch(`${summary.path}?v=${BUILD_ID}`)
      .then((response) => (response.ok ? response.json() : null))
      .then((chapter) => {
        if (chapter?.id === summary.id) state.chapterCache.set(summary.id, chapter);
      })
      .catch(() => {});
  }
}

function renderBeat(requestedTextPage = 0, requestedTextOffset = null) {
  const chapter = currentChapter();
  const beat = currentBeat();
  if (!chapter || !beat) return;
  window.clearTimeout(state.autoTimer);

  setBackground(beat.background);
  setSystemOverlay(beat.overlay);
  setCharacters(beat);
  app.dataset.beatKind = beat.kind;
  app.dataset.background = beat.background || "key_art";
  chapterLabel.textContent = chapter.title;
  beatIndex.textContent = String(state.beatIndex + 1).padStart(3, "0");
  speaker.textContent = beat.speaker || (beat.kind === "dialogue" ? "？？？" : "旁白");
  sceneContext.textContent = sceneName(beat.background);
  kindLabel.textContent = beat.overlay ? "系统显影" : kindName(beat.kind);
  storyText.classList.toggle("system", beat.kind === "system");
  state.textPages = paginateStoryText(beat.text);
  state.textPageIndex = Number.isInteger(requestedTextOffset)
    ? pageIndexForOffset(state.textPages, requestedTextOffset)
    : Math.max(
      0,
      Math.min(Number(requestedTextPage) || 0, state.textPages.length - 1),
    );
  renderTextPage({ persist: false });
  markActiveChapter();
  save(false);
  if (logPanel.classList.contains("is-open")) renderLog();
}

async function nextBeat() {
  if (state.loadingChapter || !state.chapter) return;
  window.clearTimeout(state.autoTimer);
  if (!state.textRevealComplete) {
    finishTextReveal();
    return;
  }
  if (state.textPageIndex < state.textPages.length - 1) {
    state.textPageIndex += 1;
    renderTextPage();
    return;
  }
  const chapter = currentChapter();
  if (state.beatIndex < chapter.beats.length - 1) {
    state.beatIndex += 1;
    renderBeat(0);
  } else if (state.chapterIndex < state.data.chapters.length - 1) {
    await goToChapter(state.chapterIndex + 1, 0, 0);
  } else if (state.auto) {
    state.auto = false;
    q("#autoBtn").classList.remove("is-active");
    q("#autoBtn").textContent = "自动";
    window.clearTimeout(state.autoTimer);
  }
}

async function prevBeat() {
  if (state.loadingChapter || !state.chapter) return;
  window.clearTimeout(state.autoTimer);
  if (state.textPageIndex > 0) {
    state.textPageIndex -= 1;
    renderTextPage();
    return;
  }
  if (state.beatIndex > 0) {
    state.beatIndex -= 1;
    renderBeat(Number.MAX_SAFE_INTEGER);
  } else if (state.chapterIndex > 0) {
    const previousIndex = state.chapterIndex - 1;
    const previous = await loadChapter(previousIndex);
    await goToChapter(previousIndex, previous.beats.length - 1, Number.MAX_SAFE_INTEGER);
  }
}

function showTitle(show) {
  state.titleVisible = show;
  titleScreen.classList.toggle("is-hidden", !show);
}

function showToast(message) {
  window.clearTimeout(state.toastTimer);
  toast.textContent = message;
  toast.classList.add("is-visible");
  state.toastTimer = window.setTimeout(() => toast.classList.remove("is-visible"), 2200);
}

function saveSnapshot() {
  const chapter = currentChapter();
  const beat = currentBeat();
  return {
    version: 5,
    chapterIndex: state.chapterIndex,
    beatIndex: state.beatIndex,
    textPageIndex: state.textPageIndex,
    textPageOffset: currentPageStartOffset(),
    chapterTitle: chapter?.title || chapterSummary()?.title || "",
    excerpt: beat?.text || "",
    settings: { ...state.settings },
    time: new Date().toISOString(),
  };
}

function save(forceToast = true) {
  localStorage.setItem(SAVE_KEY, JSON.stringify(saveSnapshot()));
  if (forceToast && state.chapter) {
    showToast(`进度已保存 · 第 ${state.chapter.index} 章 · 第 ${state.beatIndex + 1} 段`);
  }
}

function loadSave() {
  try {
    const raw = localStorage.getItem(SAVE_KEY)
      || localStorage.getItem("wanxiang-galgame-save-v4")
      || localStorage.getItem("wanxiang-galgame-save-v3")
      || localStorage.getItem("wanxiang-galgame-save-v2")
      || localStorage.getItem("wanxiang-galgame-save-v1");
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!Number.isInteger(parsed.chapterIndex) || !Number.isInteger(parsed.beatIndex)) return null;
    return parsed;
  } catch {
    return null;
  }
}

function loadSaveSlots() {
  try {
    const parsed = JSON.parse(localStorage.getItem(SAVE_SLOTS_KEY) || "[]");
    if (!Array.isArray(parsed)) return [null, null, null];
    return [0, 1, 2].map((index) => {
      const slot = parsed[index];
      return slot && Number.isInteger(slot.chapterIndex) && Number.isInteger(slot.beatIndex)
        ? slot
        : null;
    });
  } catch {
    return [null, null, null];
  }
}

function writeSaveSlots(slots) {
  localStorage.setItem(SAVE_SLOTS_KEY, JSON.stringify(slots));
}

function formatSaveTime(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "时间未知";
  return new Intl.DateTimeFormat("zh-CN", {
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(date);
}

function saveToSlot(index) {
  if (!state.chapter) return;
  const slots = loadSaveSlots();
  slots[index] = saveSnapshot();
  writeSaveSlots(slots);
  renderSaveSlots();
  showToast(`存档 ${index + 1} 已记录`);
}

async function loadFromSlot(index) {
  const slot = loadSaveSlots()[index];
  if (!slot) return;
  restoreSavedSettings(slot);
  await goToChapter(
    slot.chapterIndex,
    slot.beatIndex,
    slot.textPageIndex || 0,
    Number.isInteger(slot.textPageOffset) ? slot.textPageOffset : null,
  );
  savePanel.classList.remove("is-open");
  showToast(`已读取存档 ${index + 1}`);
}

function renderSaveSlots() {
  saveSlots.innerHTML = "";
  const slots = loadSaveSlots();
  slots.forEach((slot, index) => {
    const item = document.createElement("article");
    item.className = `save-slot${slot ? "" : " is-empty"}`;

    const heading = document.createElement("div");
    heading.className = "save-slot-heading";
    const label = document.createElement("strong");
    label.textContent = `存档 ${String(index + 1).padStart(2, "0")}`;
    const time = document.createElement("time");
    time.textContent = slot ? formatSaveTime(slot.time) : "空槽位";
    heading.append(label, time);

    const title = document.createElement("h3");
    title.textContent = slot?.chapterTitle || "尚未记录剧情节点";
    const excerpt = document.createElement("p");
    excerpt.textContent = slot?.excerpt || "在想保留的位置打开存档面板，点击“记录当前”。";

    const actions = document.createElement("div");
    actions.className = "save-slot-actions";
    const writeButton = document.createElement("button");
    writeButton.type = "button";
    writeButton.textContent = slot ? "覆盖当前" : "记录当前";
    writeButton.addEventListener("click", () => saveToSlot(index));
    const loadButton = document.createElement("button");
    loadButton.type = "button";
    loadButton.textContent = "读取";
    loadButton.disabled = !slot;
    loadButton.addEventListener("click", () => void loadFromSlot(index));
    actions.append(writeButton, loadButton);

    item.append(heading, title, excerpt, actions);
    saveSlots.appendChild(item);
  });
}

function applySettings(nextSettings = {}) {
  const requestedTextSpeed = Number(nextSettings.textSpeed ?? state.settings.textSpeed);
  const textSpeed = Number.isFinite(requestedTextSpeed)
    ? Math.max(0, Math.min(3, Math.round(requestedTextSpeed)))
    : state.settings.textSpeed;
  const requestedAmbientVolume = Number(nextSettings.ambientVolume ?? state.settings.ambientVolume);
  const ambientVolume = Number.isFinite(requestedAmbientVolume)
    ? Math.max(0, Math.min(100, Math.round(requestedAmbientVolume)))
    : state.settings.ambientVolume;
  state.settings = {
    ...state.settings,
    ...nextSettings,
    fontSize: Math.max(16, Math.min(28, Number(nextSettings.fontSize ?? state.settings.fontSize))),
    textSpeed,
    autoScale: Math.max(0.7, Math.min(1.5, Number(nextSettings.autoScale ?? state.settings.autoScale))),
    ambientVolume,
    audioMuted: Boolean(nextSettings.audioMuted ?? state.settings.audioMuted),
    reduceMotion: Boolean(nextSettings.reduceMotion ?? state.settings.reduceMotion),
    paginateText: Boolean(nextSettings.paginateText ?? state.settings.paginateText),
  };
  document.documentElement.style.setProperty("--story-size", `${state.settings.fontSize}px`);
  document.documentElement.dataset.reduceMotion = state.settings.reduceMotion ? "true" : "false";
  fontSizeRange.value = String(state.settings.fontSize);
  fontSizeValue.textContent = `${state.settings.fontSize}px`;
  textSpeedRange.value = String(state.settings.textSpeed);
  textSpeedValue.textContent = textSpeedLabels[state.settings.textSpeed];
  autoScaleRange.value = String(state.settings.autoScale);
  autoScaleValue.textContent = state.settings.autoScale < 0.9 ? "快" : state.settings.autoScale > 1.1 ? "慢" : "标准";
  reduceMotionToggle.checked = state.settings.reduceMotion;
  paginateTextToggle.checked = state.settings.paginateText;
  setAudioMasterLevel();
  if (state.currentBackground) setAtmosphere(app.dataset.background || "key_art");
}

function restoreSavedSettings(saved) {
  if (saved?.settings) applySettings(saved.settings);
}

function autoDelayMs() {
  const textLength = currentTextPage().length;
  const readingTime = 1500 + Math.min(9000, textLength * 75);
  return Math.round(readingTime * state.settings.autoScale);
}

function scheduleAuto() {
  window.clearTimeout(state.autoTimer);
  if (!state.auto || !state.chapter || !state.textRevealComplete) return;
  state.autoTimer = window.setTimeout(() => {
    void nextBeat();
  }, autoDelayMs());
}

async function continueFromSave() {
  const saved = loadSave();
  restoreSavedSettings(saved);
  void activateAudio();
  if (saved) {
    const index = Math.min(saved.chapterIndex, state.data.chapters.length - 1);
    await goToChapter(
      index,
      saved.beatIndex,
      saved.textPageIndex || 0,
      Number.isInteger(saved.textPageOffset) ? saved.textPageOffset : null,
    );
  } else {
    await goToChapter(0, 0, 0);
  }
}

function readProgressTotals() {
  return state.data.chapters.reduce((totals, chapter) => {
    const readCount = chapterReadCount(chapter);
    totals.beats += readCount;
    if (readCount >= chapter.beatCount) totals.chapters += 1;
    return totals;
  }, { beats: 0, chapters: 0 });
}

function renderChapterStats(visibleCount = null) {
  const totals = readProgressTotals();
  const query = chapterSearch.value.trim();
  if (query) {
    chapterStats.textContent = (
      `匹配 ${visibleCount ?? chapterList.querySelectorAll(".chapter-item").length}`
      + ` / ${state.data.chapters.length} 章 · 已读 ${totals.beats.toLocaleString("zh-CN")} 段`
    );
    return;
  }
  chapterStats.textContent = (
    `共 ${state.data.chapters.length} 章 · 已读 ${totals.beats.toLocaleString("zh-CN")}`
    + ` / ${state.data.meta.beatCount.toLocaleString("zh-CN")} 段 · 完成 ${totals.chapters} 章`
  );
}

function applyChapterProgress(item, chapter) {
  const readCount = chapterReadCount(chapter);
  const isComplete = readCount >= chapter.beatCount;
  const stateName = isComplete ? "complete" : readCount > 0 ? "reading" : "unread";
  const label = isComplete ? "已读完" : readCount > 0 ? `${readCount} / ${chapter.beatCount}` : "未读";
  const percent = chapter.beatCount > 0 ? (readCount / chapter.beatCount) * 100 : 0;
  item.dataset.readState = stateName;
  item.querySelector(".chapter-item-progress").textContent = label;
  item.querySelector(".chapter-progress-fill").style.width = `${Math.min(100, percent)}%`;
  item.setAttribute("aria-label", `${chapter.index}. ${chapter.title}，${label}`);
}

function updateChapterProgressItem(chapterIndex) {
  const chapter = state.data.chapters[chapterIndex];
  const item = chapterList.querySelector(`.chapter-item[data-index="${chapterIndex}"]`);
  if (chapter && item) applyChapterProgress(item, chapter);
  renderChapterStats();
}

function renderChapterList() {
  chapterList.innerHTML = "";
  const query = chapterSearch.value.trim().toLocaleLowerCase();
  const visibleChapters = state.data.chapters.filter((chapter) => {
    if (!query) return true;
    return `${chapter.index} ${chapter.title}`.toLocaleLowerCase().includes(query);
  });

  for (const chapter of visibleChapters) {
    const item = document.createElement("button");
    item.type = "button";
    item.className = "chapter-item";
    item.dataset.index = String(chapter.index - 1);

    const title = document.createElement("span");
    title.className = "chapter-item-title";
    title.textContent = `${chapter.index}. ${chapter.title}`;
    const progress = document.createElement("span");
    progress.className = "chapter-item-progress";
    const track = document.createElement("span");
    track.className = "chapter-progress-track";
    track.setAttribute("aria-hidden", "true");
    const fill = document.createElement("span");
    fill.className = "chapter-progress-fill";
    track.appendChild(fill);
    item.append(title, progress, track);
    applyChapterProgress(item, chapter);

    item.addEventListener("click", async () => {
      chapterPanel.classList.remove("is-open");
      await goToChapter(chapter.index - 1, 0);
    });
    chapterList.appendChild(item);
  }
  markActiveChapter();
  renderChapterStats(visibleChapters.length);
}

function markActiveChapter() {
  for (const item of chapterList.querySelectorAll(".chapter-item")) {
    item.classList.toggle("is-active", Number(item.dataset.index) === state.chapterIndex);
  }
  renderChapterStats();
}

function renderLog() {
  const chapter = currentChapter();
  if (!chapter) {
    textLog.innerHTML = "";
    logStats.textContent = "尚未进入正文";
    return;
  }
  const start = Math.max(0, state.beatIndex - 79);
  const beats = chapter.beats.slice(start, state.beatIndex + 1);
  const pageStatus = state.textPages.length > 1
    ? ` · 当前段 ${state.textPageIndex + 1}/${state.textPages.length}页`
    : "";
  logStats.textContent = `第 ${chapter.index} 章 · 最近 ${beats.length} 段${pageStatus} · 点击可回到对应位置`;
  textLog.innerHTML = "";

  beats.forEach((beat, offset) => {
    const index = start + offset;
    const item = document.createElement("button");
    item.type = "button";
    item.className = `log-item${index === state.beatIndex ? " is-current" : ""}`;
    const meta = document.createElement("span");
    meta.className = "log-meta";
    const who = document.createElement("strong");
    who.textContent = beat.speaker || (beat.kind === "dialogue" ? "？？？" : kindName(beat.kind));
    const position = document.createElement("small");
    position.textContent = String(index + 1).padStart(3, "0");
    meta.append(who, position);
    const text = document.createElement("span");
    text.className = "log-text";
    text.textContent = beat.text;
    item.append(meta, text);
    item.addEventListener("click", async () => {
      logPanel.classList.remove("is-open");
      await goToChapter(state.chapterIndex, index);
    });
    textLog.appendChild(item);
  });

  if (logPanel.classList.contains("is-open")) {
    window.requestAnimationFrame(() => {
      textLog.scrollTop = textLog.scrollHeight;
    });
  }
}

function renderSourceInfo() {
  const meta = state.data.meta;
  sourceInfo.innerHTML = [
    `原文：${escapeHtml(meta.sourceFile)}`,
    `SHA-256：${escapeHtml(meta.sourceSha256)}`,
    `章节：${meta.chapterCount} · 段落：${meta.beatCount} · 字符：${meta.sourceCharacters}`,
    `对白：${meta.dialogueCount ?? "—"} · 已识别说话人：${meta.attributedDialogueCount ?? "—"}`,
    `加载方式：轻量目录 + 单章懒加载`,
  ].join("<br />");
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function toggleAuto() {
  state.auto = !state.auto;
  q("#autoBtn").classList.toggle("is-active", state.auto);
  q("#autoBtn").textContent = state.auto ? "暂停" : "自动";
  if (state.auto) {
    scheduleAuto();
  } else {
    window.clearTimeout(state.autoTimer);
  }
}

function closeMobileActions() {
  hudActions.classList.remove("is-expanded");
  moreBtn.setAttribute("aria-expanded", "false");
  moreBtn.textContent = "菜单";
}

function closePanels(except = null) {
  for (const panel of [chapterPanel, logPanel, savePanel, settingsPanel]) {
    if (panel !== except) panel.classList.remove("is-open");
  }
}

function openPanel(panel) {
  closePanels(panel);
  panel.classList.add("is-open");
  closeMobileActions();
}

function togglePanel(panel) {
  const willOpen = !panel.classList.contains("is-open");
  closePanels(willOpen ? panel : null);
  panel.classList.toggle("is-open", willOpen);
  closeMobileActions();
}

async function setAudioMuted(muted, announce = true) {
  applySettings({ audioMuted: muted });
  save(false);
  if (!muted) {
    const started = await activateAudio();
    if (announce) {
      showToast(started ? `环境声已恢复 · ${audioSceneLabel()}` : "浏览器暂未允许播放环境声");
    }
  } else if (announce) {
    showToast("环境声已静音");
  }
}

function wireControls() {
  q("#startBtn").addEventListener("click", () => {
    void activateAudio();
    void goToChapter(0, 0);
  });
  q("#continueBtn").addEventListener("click", () => {
    void continueFromSave();
  });
  q("#nextBtn").addEventListener("click", () => {
    void nextBeat();
  });
  q("#prevBtn").addEventListener("click", () => {
    void prevBeat();
  });
  q("#autoBtn").addEventListener("click", toggleAuto);
  q("#chapterBtn").addEventListener("click", () => openPanel(chapterPanel));
  q("#logBtn").addEventListener("click", () => {
    renderLog();
    openPanel(logPanel);
    window.requestAnimationFrame(() => {
      textLog.scrollTop = textLog.scrollHeight;
    });
  });
  q("#settingsBtn").addEventListener("click", () => openPanel(settingsPanel));
  soundBtn.addEventListener("click", () => {
    closeMobileActions();
    void setAudioMuted(!state.settings.audioMuted);
  });
  q("#saveBtn").addEventListener("click", () => {
    renderSaveSlots();
    openPanel(savePanel);
  });
  moreBtn.addEventListener("click", () => {
    const expanded = !hudActions.classList.contains("is-expanded");
    hudActions.classList.toggle("is-expanded", expanded);
    moreBtn.setAttribute("aria-expanded", String(expanded));
    moreBtn.textContent = expanded ? "收起" : "菜单";
  });
  q("#closeChapterBtn").addEventListener("click", () => chapterPanel.classList.remove("is-open"));
  q("#closeLogBtn").addEventListener("click", () => logPanel.classList.remove("is-open"));
  q("#closeSaveBtn").addEventListener("click", () => savePanel.classList.remove("is-open"));
  q("#closeSettingsBtn").addEventListener("click", () => settingsPanel.classList.remove("is-open"));
  chapterSearch.addEventListener("input", renderChapterList);
  fontSizeRange.addEventListener("input", () => {
    applySettings({ fontSize: Number(fontSizeRange.value) });
    if (state.chapter) {
      repaginateCurrentBeat();
    } else {
      save(false);
    }
  });
  textSpeedRange.addEventListener("input", () => {
    const revealIndex = state.revealIndex;
    applySettings({ textSpeed: Number(textSpeedRange.value) });
    if (state.chapter && !state.textRevealComplete) {
      startTextReveal({ startIndex: revealIndex });
    } else if (state.auto) {
      scheduleAuto();
    }
    save(false);
  });
  autoScaleRange.addEventListener("input", () => {
    applySettings({ autoScale: Number(autoScaleRange.value) });
    if (state.auto) scheduleAuto();
    save(false);
  });
  ambientVolumeRange.addEventListener("input", () => {
    applySettings({ ambientVolume: Number(ambientVolumeRange.value) });
    save(false);
  });
  audioMutedToggle.addEventListener("change", () => {
    void setAudioMuted(audioMutedToggle.checked, false);
  });
  reduceMotionToggle.addEventListener("change", () => {
    const revealIndex = state.revealIndex;
    applySettings({ reduceMotion: reduceMotionToggle.checked });
    if (state.chapter && !state.textRevealComplete) {
      startTextReveal({ startIndex: revealIndex });
    }
    save(false);
  });
  paginateTextToggle.addEventListener("change", () => {
    applySettings({ paginateText: paginateTextToggle.checked });
    if (state.chapter) {
      repaginateCurrentBeat();
    } else {
      save(false);
    }
  });
  q("#fullBtn").addEventListener("click", () => {
    closeMobileActions();
    if (document.fullscreenElement) {
      void document.exitFullscreen();
    } else {
      void document.documentElement.requestFullscreen().catch(() => {
        showToast("当前浏览器不支持网页全屏");
      });
    }
  });
  q(".stage").addEventListener("click", (event) => {
    if (state.titleVisible || event.target.closest("button, input, label, .side-panel")) return;
    if (hudActions.classList.contains("is-expanded")) {
      closeMobileActions();
      return;
    }
    void nextBeat();
  });

  window.addEventListener("keydown", (event) => {
    if (event.target instanceof HTMLInputElement) return;
    if (state.titleVisible) {
      if (event.key === "Enter") {
        const continueButton = q("#continueBtn");
        (continueButton.disabled ? q("#startBtn") : continueButton).click();
      }
      return;
    }
    if (event.key === "ArrowRight" || event.key === " ") {
      event.preventDefault();
      void nextBeat();
    }
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      void prevBeat();
    }
    if (event.key.toLowerCase() === "l") {
      renderLog();
      togglePanel(logPanel);
    }
    if (event.key.toLowerCase() === "c") {
      togglePanel(chapterPanel);
    }
    if (event.key.toLowerCase() === "s") {
      togglePanel(settingsPanel);
    }
    if (event.key.toLowerCase() === "v") {
      renderSaveSlots();
      togglePanel(savePanel);
    }
    if (event.key.toLowerCase() === "m") {
      void setAudioMuted(!state.settings.audioMuted);
    }
    if (event.key === "Escape") {
      closePanels();
      closeMobileActions();
    }
  });

  let resizeTimer = null;
  window.addEventListener("resize", () => {
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(() => {
      if (state.chapter) repaginateCurrentBeat();
    }, 140);
  });
}

async function boot() {
  try {
    const response = await fetch(`data/manifest.json?v=${BUILD_ID}`);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    state.data = await response.json();
    applySettings();
    state.readProgress = loadReadProgress();
    titleChapterCount.textContent = state.data.meta.chapterCount.toLocaleString("zh-CN");
    titleBeatCount.textContent = state.data.meta.beatCount.toLocaleString("zh-CN");
    titleMeta.textContent = `${state.data.meta.chapterCount} 章 · ${state.data.meta.beatCount} 段原文 · ${state.data.meta.dialogueCount ?? "—"} 条对白 · 分章懒加载`;
    setBackground("key_art");
    renderChapterList();
    renderSourceInfo();
    renderSaveSlots();
    wireControls();
    app.classList.remove("is-loading");
    const saved = loadSave();
    if (saved) {
      q("#continueBtn").disabled = false;
      q("#continueBtn").textContent = `继续第 ${saved.chapterIndex + 1} 章`;
    } else {
      q("#continueBtn").disabled = true;
    }
  } catch (error) {
    app.classList.remove("is-loading");
    storyText.textContent = `脚本读取失败：${error.message}。请用 run.bat 或本地服务器打开，不要直接双击 index.html。`;
  }
}

boot();
