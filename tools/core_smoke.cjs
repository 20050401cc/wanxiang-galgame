"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const root = path.resolve(__dirname, "..");
const context = vm.createContext({
  console,
  Date,
  JSON,
  Map,
  Math,
  Object,
  Set,
  String,
  globalThis: null,
});
context.globalThis = context;

for (const file of [
  "js/config.js", "js/storage.js", "js/text-core.js", "js/audio.js", "js/stage.js",
]) {
  const source = fs.readFileSync(path.join(root, file), "utf8");
  vm.runInContext(source, context, { filename: file });
}

const { audio, config, stage, storage, text } = context.WanxiangGameCore;

const defaults = { ...config.defaultSettings };
assert.deepEqual(
  { ...text.normalizeSettings(defaults, {
    fontSize: 99,
    textSpeed: -2,
    autoScale: "1.3",
    ambientVolume: 200,
    audioMuted: 1,
    reduceMotion: true,
    paginateText: false,
  }) },
  {
    fontSize: 28,
    textSpeed: 0,
    autoScale: 1.3,
    ambientVolume: 100,
    audioMuted: true,
    reduceMotion: true,
    paginateText: false,
  },
);

const sample = "第一句很短。第二句略长一些，仍要完整保留。第三句结束！";
const pages = text.paginateText(sample, (candidate) => Array.from(candidate).length <= 12);
assert.equal(pages.join(""), sample);
assert.ok(pages.length > 1);
assert.equal(text.pageStartOffset(pages, 1), Array.from(pages[0]).length);
assert.equal(text.pageIndexForOffset(pages, Array.from(pages[0]).length), 1);
assert.equal(text.revealDelayAfter("。", 2, config.textSpeedDelays), 154);
assert.equal(text.revealDelayAfter("，", 2, config.textSpeedDelays), 66);
assert.equal(text.autoDelay("测试", 1), 1650);
assert.equal(audio.moodForScene("sacrifice_hall"), "embers");
assert.equal(audio.moodForScene("rebirth_room"), "rain");
assert.equal(audio.moodForScene("law_enforcement_hall"), "hall");
assert.equal(audio.moodForScene("ancient_battlefield"), "wind");
assert.equal(audio.moodForScene("reverse_causality_space"), "cosmic");
assert.equal(audio.moodForScene("unknown"), "quiet");
assert.equal(typeof stage.createStageController, "function");

function createMemoryStorage(seed = {}) {
  const values = new Map(Object.entries(seed));
  return {
    getItem(key) {
      return values.has(key) ? values.get(key) : null;
    },
    setItem(key, value) {
      values.set(key, String(value));
    },
  };
}

const memory = createMemoryStorage({
  "wanxiang-galgame-save-v4": JSON.stringify({ version: 4, chapterIndex: 2, beatIndex: 3 }),
  "wanxiang-galgame-read-progress-v1": JSON.stringify({
    version: 1,
    chapters: { ch0001: 999, ch0002: -3, unknown: 8 },
  }),
});
const store = storage.createStorage(memory, config.storageKeys);
assert.equal(store.loadSave().version, 4);
assert.deepEqual(
  { ...store.loadReadProgress([
    { id: "ch0001", beatCount: 5 },
    { id: "ch0002", beatCount: 4 },
  ]) },
  { ch0001: 5 },
);
assert.deepEqual(Array.from(store.loadSlots()), [null, null, null]);
assert.equal(store.writeSave({ version: 5, chapterIndex: 1, beatIndex: 2 }), true);
assert.equal(store.loadSave().version, 5);

console.log("OK: config, text core, settings normalization, and storage compatibility passed");
