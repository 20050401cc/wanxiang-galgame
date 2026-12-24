(() => {
  "use strict";

  const namespace = globalThis.WanxiangGameCore ||= {};

  function createStageController({
    app,
    atmosphere,
    audio,
    background,
    backgroundNext,
    characterElements,
    characterFocusPatterns,
    getRuntime,
    resolveAsset,
    sceneFlash,
    speakerCharacterKeys,
    systemOverlay,
  }) {
    const runtime = {
      activeBackground: background,
      backgroundKey: "",
      backgroundSrc: "",
      overlayKey: "",
    };

    function stageScene() {
      if (getRuntime().reduceMotion) return;
      sceneFlash.classList.remove("is-playing");
      void sceneFlash.offsetWidth;
      sceneFlash.classList.add("is-playing");
    }

    function atmosphereEffect(key) {
      if (key.includes("rebirth_room") || key.includes("city_night")) return "rain";
      if (key.includes("battlefield") || key.includes("burial")) return "ash";
      if (key.includes("system") || key.includes("reverse_causality") || key.includes("return_zero")) return "cosmic";
      return "dust";
    }

    function refreshAtmosphere() {
      const effect = atmosphereEffect(runtime.backgroundKey || "key_art");
      atmosphere.dataset.effect = effect;
      atmosphere.replaceChildren();
      const count = getRuntime().reduceMotion ? 0 : effect === "rain" ? 18 : effect === "cosmic" ? 12 : 10;
      const particles = Array.from({ length: count }, (_, index) => {
        const particle = document.createElement("i");
        particle.style.setProperty("--particle-x", `${(index * 37) % 100}%`);
        particle.style.setProperty("--particle-delay", `${(index % 7) * -0.7}s`);
        particle.style.setProperty("--particle-duration", `${4 + (index % 5)}s`);
        return particle;
      });
      atmosphere.append(...particles);
    }

    function setBackground(key) {
      const backgroundKey = key === "system_void" ? "key_art" : key;
      runtime.backgroundKey = backgroundKey;
      audio.setBackground(backgroundKey);
      const src = resolveAsset("backgrounds", backgroundKey);
      if (!src || runtime.backgroundSrc === src) {
        if (runtime.activeBackground.complete && runtime.activeBackground.naturalWidth > 0) {
          runtime.activeBackground.classList.add("is-ready", "is-active");
        }
        return;
      }

      runtime.backgroundSrc = src;
      const current = runtime.activeBackground;
      const target = current === background ? backgroundNext : background;
      target.classList.remove("is-ready", "is-active");
      target.onload = () => {
        target.classList.add("is-ready", "is-active");
        current.classList.remove("is-active", "is-ready");
        runtime.activeBackground = target;
        stageScene();
      };
      target.src = src;
      refreshAtmosphere();
    }

    function setOverlay(key) {
      const overlayKey = key || "";
      app.dataset.overlay = overlayKey;
      const src = overlayKey ? resolveAsset("backgrounds", overlayKey) : "";
      if (!src) {
        audio.setOverlay("");
        runtime.overlayKey = "";
        systemOverlay.classList.remove("is-active");
        return;
      }

      audio.setOverlay(overlayKey);
      if (runtime.overlayKey === overlayKey && systemOverlay.complete && systemOverlay.naturalWidth > 0) {
        systemOverlay.classList.add("is-active");
        return;
      }
      if (systemOverlay.getAttribute("src") === src && systemOverlay.complete && systemOverlay.naturalWidth > 0) {
        runtime.overlayKey = overlayKey;
        systemOverlay.classList.add("is-active");
        return;
      }

      runtime.overlayKey = overlayKey;
      systemOverlay.classList.remove("is-active");
      systemOverlay.onload = () => {
        if (runtime.overlayKey === overlayKey) systemOverlay.classList.add("is-active");
      };
      systemOverlay.src = src;
    }

    function addScore(scores, key, score) {
      if (!key || !characterElements[key] || score <= 0) return;
      scores.set(key, (scores.get(key) || 0) + score);
    }

    function focusedCharacters(beat) {
      const firstClause = beat.text.split(/[，。！？；：]/, 1)[0].replace(/^[“"【]/, "");
      return Object.entries(characterFocusPatterns)
        .filter(([, pattern]) => pattern.test(firstClause))
        .map(([key]) => key);
    }

    function stagedCharacters() {
      const { beatIndex, chapter } = getRuntime();
      if (!chapter) return [];
      const scores = new Map();
      for (let index = Math.max(0, beatIndex - 4); index <= beatIndex; index += 1) {
        const beat = chapter.beats[index];
        const distance = beatIndex - index;
        addScore(scores, speakerCharacterKeys[beat.speaker], distance === 0 ? 100 : 26 - distance * 4);
        for (const key of focusedCharacters(beat)) {
          addScore(scores, key, distance === 0 ? 18 : 13 - distance * 2);
        }
        if (distance === 0) {
          for (const key of beat.characters || []) addScore(scores, key, 3);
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
          const src = resolveAsset("characters", key);
          if (src) element.src = src;
        }
        element.classList.toggle("is-visible", visible);
        element.classList.toggle("is-speaking", visible && key === activeCharacter);
        element.classList.toggle("is-supporting", visible && Boolean(activeCharacter) && key !== activeCharacter);
      }
    }

    return Object.freeze({
      refreshAtmosphere,
      setBackground,
      setCharacters,
      setOverlay,
      snapshot() {
        return Object.freeze({
          background: runtime.backgroundKey,
          overlay: runtime.overlayKey,
        });
      },
    });
  }

  namespace.stage = Object.freeze({ createStageController });
})();
