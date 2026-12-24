(() => {
  "use strict";

  const namespace = globalThis.WanxiangGameCore ||= {};

  function clamp(value, minimum, maximum, fallback) {
    const number = Number(value);
    return Number.isFinite(number) ? Math.max(minimum, Math.min(maximum, number)) : fallback;
  }

  function normalizeSettings(current, next = {}) {
    const merged = { ...current, ...next };
    return {
      fontSize: clamp(merged.fontSize, 16, 28, current.fontSize),
      textSpeed: Math.round(clamp(merged.textSpeed, 0, 3, current.textSpeed)),
      autoScale: clamp(merged.autoScale, 0.7, 1.5, current.autoScale),
      ambientVolume: Math.round(clamp(merged.ambientVolume, 0, 100, current.ambientVolume)),
      audioMuted: Boolean(merged.audioMuted),
      reduceMotion: Boolean(merged.reduceMotion),
      paginateText: Boolean(merged.paginateText),
    };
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

  function paginateText(text, fits, enabled = true) {
    const fullText = String(text || "");
    if (!enabled || !fullText || typeof fits !== "function") return [fullText];

    const characters = Array.from(fullText);
    const pages = [];
    let start = 0;
    while (start < characters.length) {
      let low = start + 1;
      let high = characters.length;
      let fit = start;

      while (low <= high) {
        const middle = Math.floor((low + high) / 2);
        if (fits(characters.slice(start, middle).join(""))) {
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

    return pages.length > 0 && pages.join("") === fullText ? pages : [fullText];
  }

  function pageStartOffset(pages, pageIndex) {
    return pages
      .slice(0, Math.max(0, pageIndex))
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

  function revealDelayAfter(character, speed, delays) {
    const baseDelay = delays[speed] || 0;
    if (/[。！？!?…]/.test(character)) return baseDelay * 7;
    if (/[，、；：,:;]/.test(character)) return baseDelay * 3;
    return baseDelay;
  }

  function autoDelay(text, scale) {
    const readingTime = 1500 + Math.min(9000, String(text || "").length * 75);
    return Math.round(readingTime * scale);
  }

  namespace.text = Object.freeze({
    autoDelay,
    naturalPageEnd,
    normalizeSettings,
    pageIndexForOffset,
    pageStartOffset,
    paginateText,
    revealDelayAfter,
  });
})();
