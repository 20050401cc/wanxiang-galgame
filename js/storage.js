(() => {
  "use strict";

  const namespace = globalThis.WanxiangGameCore ||= {};

  function isPosition(value) {
    return value && Number.isInteger(value.chapterIndex) && Number.isInteger(value.beatIndex);
  }

  function createStorage(storage, keys) {
    function readJson(key, fallback = null) {
      try {
        const raw = storage.getItem(key);
        return raw ? JSON.parse(raw) : fallback;
      } catch {
        return fallback;
      }
    }

    function writeJson(key, value) {
      try {
        storage.setItem(key, JSON.stringify(value));
        return true;
      } catch {
        return false;
      }
    }

    function loadSave() {
      for (const key of [keys.save, ...keys.legacySaves]) {
        const saved = readJson(key);
        if (isPosition(saved)) return saved;
      }
      return null;
    }

    function loadSlots() {
      const slots = readJson(keys.saveSlots, []);
      if (!Array.isArray(slots)) return [null, null, null];
      return [0, 1, 2].map((index) => (isPosition(slots[index]) ? slots[index] : null));
    }

    function loadReadProgress(chapters) {
      const stored = readJson(keys.readProgress, {});
      if (!stored?.chapters || typeof stored.chapters !== "object" || Array.isArray(stored.chapters)) {
        return {};
      }
      const progress = {};
      for (const chapter of chapters) {
        const readCount = Number(stored.chapters[chapter.id]);
        if (!Number.isInteger(readCount) || readCount <= 0) continue;
        progress[chapter.id] = Math.min(chapter.beatCount, readCount);
      }
      return progress;
    }

    return Object.freeze({
      loadReadProgress,
      loadSave,
      loadSlots,
      writeReadProgress(chapters) {
        return writeJson(keys.readProgress, {
          version: 1,
          chapters,
          updatedAt: new Date().toISOString(),
        });
      },
      writeSave(snapshot) {
        return writeJson(keys.save, snapshot);
      },
      writeSlots(slots) {
        return writeJson(keys.saveSlots, slots);
      },
    });
  }

  namespace.storage = Object.freeze({ createStorage });
})();
