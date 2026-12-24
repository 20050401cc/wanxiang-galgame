const core = globalThis.WanxiangGameCore;
if (!core?.audio || !core?.config || !core?.stage || !core?.storage || !core?.text) {
  throw new Error("游戏核心模块载入失败");
}

const { config } = core;
const textCore = core.text;
const gameStorage = core.storage.createStorage(localStorage, config.storageKeys);
const {
  buildId: BUILD_ID,
  characterFocusPatterns,
  controlSelectors,
  fallbackBackgrounds,
  sceneNames,
  speakerCharacterKeys,
  textSpeedDelays,
  textSpeedLabels,
} = config;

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
  skipRead: false,
  skipTimer: null,
  revealTimer: null,
  revealGeneration: 0,
  revealCharacters: [],
  revealIndex: 0,
  textRevealComplete: true,
  chapter: null,
  chapterCache: new Map(),
  readProgress: {},
  loadingChapter: false,
  toastTimer: null,
  settings: { ...config.defaultSettings },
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


function q(id) {
  return document.querySelector(id);
}

const audioController = core.audio.createAudioController({
  app,
  button: soundBtn,
  status: audioStatus,
  volumeRange: ambientVolumeRange,
  volumeValue: ambientVolumeValue,
  mutedToggle: audioMutedToggle,
});

function activateAudio() {
  return audioController.activate();
}

function audioSceneLabel() {
  return audioController.label();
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

const stageController = core.stage.createStageController({
  app,
  atmosphere,
  audio: audioController,
  background,
  backgroundNext,
  characterElements,
  characterFocusPatterns,
  getRuntime: () => ({
    beatIndex: state.beatIndex,
    chapter: state.chapter,
    reduceMotion: state.settings.reduceMotion,
  }),
  resolveAsset: assetPath,
  sceneFlash,
  speakerCharacterKeys,
  systemOverlay,
});

function kindName(kind) {
  if (kind === "dialogue") return "对白";
  if (kind === "system") return "系统";
  return "原文";
}

function sceneName(backgroundKey) {
  return sceneNames[backgroundKey] || "天命未明";
}

function currentTextPage() {
  return state.textPages[state.textPageIndex] || currentBeat()?.text || "";
}

function loadReadProgress() {
  return gameStorage.loadReadProgress(state.data.chapters);
}

function writeReadProgress() {
  gameStorage.writeReadProgress(state.readProgress);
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
  return textCore.revealDelayAfter(character, state.settings.textSpeed, textSpeedDelays);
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
  if (schedule && state.skipRead) scheduleSkipRead();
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
    && !state.skipRead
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

function paginateStoryText(text) {
  const fullText = String(text || "");
  cancelTextRevealAnimation();
  storyText.classList.toggle("is-paged", state.settings.paginateText);
  if (!state.settings.paginateText || !fullText) return [fullText];

  storyText.classList.add("is-measuring");

  try {
    if (storyText.clientWidth <= 0 || storyText.clientHeight <= 0) {
      return [fullText];
    }

    return textCore.paginateText(fullText, (candidate) => {
      storyText.textContent = candidate;
      return (
          storyText.scrollHeight <= storyText.clientHeight + 1
          && storyText.scrollWidth <= storyText.clientWidth + 1
      );
    });
  } finally {
    storyText.classList.remove("is-measuring");
  }
}

function currentPageStartOffset() {
  return textCore.pageStartOffset(state.textPages, state.textPageIndex);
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
  state.textPageIndex = textCore.pageIndexForOffset(state.textPages, offset);
  renderTextPage({ reveal: false });
}

function setControlsDisabled(disabled) {
  for (const selector of controlSelectors) {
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
  state.autoTimer = null;
  window.clearTimeout(state.skipTimer);
  state.skipTimer = null;

  stageController.setBackground(beat.background);
  stageController.setOverlay(beat.overlay);
  stageController.setCharacters(beat);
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
    ? textCore.pageIndexForOffset(state.textPages, requestedTextOffset)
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
  state.autoTimer = null;
  window.clearTimeout(state.skipTimer);
  state.skipTimer = null;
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
  } else {
    if (state.auto) stopAuto();
    if (state.skipRead) stopSkipRead("跳读结束：已到剧情结尾");
  }
}

async function prevBeat() {
  if (state.loadingChapter || !state.chapter) return;
  stopSkipRead();
  window.clearTimeout(state.autoTimer);
  state.autoTimer = null;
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
  gameStorage.writeSave(saveSnapshot());
  if (forceToast && state.chapter) {
    showToast(`进度已保存 · 第 ${state.chapter.index} 章 · 第 ${state.beatIndex + 1} 段`);
  }
}

function loadSave() {
  return gameStorage.loadSave();
}

function loadSaveSlots() {
  return gameStorage.loadSlots();
}

function writeSaveSlots(slots) {
  gameStorage.writeSlots(slots);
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
  state.settings = textCore.normalizeSettings(state.settings, nextSettings);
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
  audioController.applySettings(state.settings);
  stageController.refreshAtmosphere();
}

function restoreSavedSettings(saved) {
  if (saved?.settings) applySettings(saved.settings);
}

function autoDelayMs() {
  return textCore.autoDelay(currentTextPage(), state.settings.autoScale);
}

function scheduleAuto() {
  window.clearTimeout(state.autoTimer);
  state.autoTimer = null;
  if (!state.auto || !state.chapter || !state.textRevealComplete) return;
  state.autoTimer = window.setTimeout(() => {
    state.autoTimer = null;
    void nextBeat();
  }, autoDelayMs());
}

function currentBeatIsRead() {
  const chapter = currentChapter();
  return Boolean(chapter && state.beatIndex < chapterReadCount(chapter));
}

function nextLocationIsRead() {
  const chapter = currentChapter();
  if (!chapter) return false;
  if (state.textPageIndex < state.textPages.length - 1) return true;
  if (state.beatIndex < chapter.beats.length - 1) {
    return state.beatIndex + 1 < chapterReadCount(chapter);
  }
  const nextChapter = state.data.chapters[state.chapterIndex + 1];
  return Boolean(nextChapter && chapterReadCount(nextChapter) > 0);
}

function atStoryEnd() {
  const chapter = currentChapter();
  return Boolean(
    chapter
    && state.textPageIndex >= state.textPages.length - 1
    && state.beatIndex >= chapter.beats.length - 1
    && state.chapterIndex >= state.data.chapters.length - 1
  );
}

function stopSkipRead(message = "") {
  const wasActive = state.skipRead;
  window.clearTimeout(state.skipTimer);
  state.skipTimer = null;
  state.skipRead = false;
  q("#skipBtn").classList.remove("is-active");
  q("#skipBtn").textContent = "跳读";
  q("#skipBtn").setAttribute("aria-pressed", "false");
  if (wasActive && message) showToast(message);
}

function scheduleSkipRead() {
  window.clearTimeout(state.skipTimer);
  state.skipTimer = null;
  if (!state.skipRead || !state.chapter || !state.textRevealComplete) return;
  if (!currentBeatIsRead()) {
    stopSkipRead("跳读已停在未读内容");
    return;
  }
  if (!nextLocationIsRead()) {
    const finished = atStoryEnd();
    stopSkipRead(finished ? "跳读结束：已到剧情结尾" : "跳读已停在未读内容");
    if (!finished) void nextBeat();
    return;
  }
  state.skipTimer = window.setTimeout(() => {
    state.skipTimer = null;
    void nextBeat();
  }, 110);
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

function stopAuto() {
  window.clearTimeout(state.autoTimer);
  state.autoTimer = null;
  state.auto = false;
  q("#autoBtn").classList.remove("is-active");
  q("#autoBtn").textContent = "自动";
}

function toggleAuto() {
  if (state.auto) {
    stopAuto();
    return;
  }
  stopSkipRead();
  state.auto = true;
  q("#autoBtn").classList.add("is-active");
  q("#autoBtn").textContent = "暂停";
  scheduleAuto();
}

function toggleSkipRead() {
  if (state.skipRead) {
    stopSkipRead();
    return;
  }
  if (!state.chapter || !currentBeatIsRead()) {
    showToast("跳读只能从已读内容开始");
    return;
  }
  stopAuto();
  state.skipRead = true;
  q("#skipBtn").classList.add("is-active");
  q("#skipBtn").textContent = "停止";
  q("#skipBtn").setAttribute("aria-pressed", "true");
  if (state.textRevealComplete) {
    scheduleSkipRead();
  } else {
    finishTextReveal();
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
  stopSkipRead();
  closePanels(panel);
  panel.classList.add("is-open");
  closeMobileActions();
}

function togglePanel(panel) {
  stopSkipRead();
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
    stopSkipRead();
    void nextBeat();
  });
  q("#prevBtn").addEventListener("click", () => {
    void prevBeat();
  });
  q("#autoBtn").addEventListener("click", toggleAuto);
  q("#skipBtn").addEventListener("click", toggleSkipRead);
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
    stopSkipRead();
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
      stopSkipRead();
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
    if (event.key.toLowerCase() === "k") {
      event.preventDefault();
      toggleSkipRead();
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
    stageController.setBackground("key_art");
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

function inspectRuntime() {
  return Object.freeze({
    chapterIndex: state.chapterIndex,
    beatIndex: state.beatIndex,
    textPageIndex: state.textPageIndex,
    textPageLengths: state.textPages.map((text) => Array.from(text).length),
    textRevealComplete: state.textRevealComplete,
    currentTextPage: currentTextPage(),
    currentBeatText: currentBeat()?.text || "",
    settings: { ...state.settings },
    readProgress: { ...state.readProgress },
    auto: state.auto,
    autoTimerActive: state.autoTimer !== null,
    skipRead: state.skipRead,
    skipTimerActive: state.skipTimer !== null,
    audio: audioController.snapshot(),
    stage: stageController.snapshot(),
  });
}

const localTestHost = ["127.0.0.1", "localhost"].includes(location.hostname);
globalThis.WanxiangGame = Object.freeze({
  inspect: inspectRuntime,
  test: localTestHost
    ? Object.freeze({
      applySettings,
      finishTextReveal,
      goToChapter,
      renderTextPage,
      save,
      clearReadProgress(chapterId, chapterIndex) {
        delete state.readProgress[chapterId];
        writeReadProgress();
        updateChapterProgressItem(chapterIndex);
      },
    })
    : null,
});

boot();
