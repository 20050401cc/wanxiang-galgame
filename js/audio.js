(() => {
  "use strict";

  const namespace = globalThis.WanxiangGameCore ||= {};
  const labels = Object.freeze({
    embers: "祭火余烬",
    rain: "雨夜檐声",
    wind: "荒原风声",
    hall: "幽殿回声",
    cosmic: "因果低鸣",
    quiet: "静夜底噪",
  });
  const sceneGroups = Object.freeze({
    embers: new Set(["sacrifice_hall", "pill_pavilion"]),
    rain: new Set(["rebirth_room", "qinglan_city_night"]),
    hall: new Set([
      "lu_family_hall", "lin_family_hall", "law_enforcement_hall",
      "royal_court", "sacred_judgement_hall", "tianjiao_banquet",
    ]),
    wind: new Set([
      "clan_stage", "qinglan_zong_gate", "sect_trial_realm", "ancient_world_gate",
      "ancient_battlefield", "burial_emperor_plain", "outer_heaven_battlefield",
    ]),
    cosmic: new Set([
      "key_art", "return_zero_gate", "system_mission_panel", "causality_debt_ledger",
      "shock_value_surge", "reverse_causality_space", "system_interface", "system_void",
    ]),
  });

  const noise = (frequency, gain, options = {}) => ({
    kind: "noise", frequency, gain, ...options,
  });
  const tone = (frequency, gain, options = {}) => ({
    kind: "tone", frequency, gain, ...options,
  });
  const recipes = Object.freeze({
    rain: [
      noise(3400, 0.11, { q: 0.58, modRate: 0.17, modDepth: 0.018 }),
      noise(360, 0.025, { filterType: "lowpass", modRate: 0.09, modDepth: 0.007 }),
    ],
    embers: [
      noise(2300, 0.045, { q: 0.9, modRate: 3.7, modDepth: 0.014 }),
      tone(62, 0.008, { type: "triangle", modRate: 0.21, modDepth: 0.003 }),
    ],
    wind: [
      noise(680, 0.074, { q: 0.52, modRate: 0.08, modDepth: 0.024 }),
      tone(48, 0.006, { modRate: 0.12, modDepth: 0.002 }),
    ],
    hall: [
      noise(430, 0.023, { filterType: "lowpass", modRate: 0.07, modDepth: 0.006 }),
      tone(98, 0.011, { modRate: 0.05, modDepth: 0.003 }),
      tone(147, 0.005, { modRate: 0.04, modDepth: 0.0015 }),
    ],
    cosmic: [
      noise(920, 0.019, { filterType: "lowpass", modRate: 0.11, modDepth: 0.006 }),
      tone(55, 0.011, { modRate: 0.08, modDepth: 0.003 }),
      tone(82.4, 0.008, { modRate: 0.13, modDepth: 0.002 }),
    ],
    quiet: [noise(520, 0.014, { filterType: "lowpass", modRate: 0.06, modDepth: 0.004 })],
  });

  function moodForScene(sceneKey = "") {
    return Object.entries(sceneGroups).find(([, scenes]) => scenes.has(sceneKey))?.[0] || "quiet";
  }

  function createAudioController({ app, button, status, volumeRange, volumeValue, mutedToggle }) {
    const runtime = {
      context: null,
      master: null,
      noiseBuffer: null,
      base: "cosmic",
      overlay: "",
      layers: { base: null, overlay: null },
      activated: false,
      unavailable: false,
      settings: { ambientVolume: 22, audioMuted: false },
    };

    function makeNoiseBuffer(context) {
      const buffer = context.createBuffer(1, context.sampleRate * 4, context.sampleRate);
      const data = buffer.getChannelData(0);
      let previous = 0;
      for (let index = 0; index < data.length; index += 1) {
        const white = Math.random() * 2 - 1;
        previous = previous * 0.985 + white * 0.015;
        data[index] = white * 0.68 + previous * 0.32;
      }
      return buffer;
    }

    function makeSource(group, spec) {
      const context = runtime.context;
      const source = spec.kind === "noise" ? context.createBufferSource() : context.createOscillator();
      const sourceOutput = spec.kind === "noise" ? context.createBiquadFilter() : source;
      const gain = context.createGain();
      const sources = [source];

      if (spec.kind === "noise") {
        source.buffer = runtime.noiseBuffer;
        source.loop = true;
        sourceOutput.type = spec.filterType || "bandpass";
        sourceOutput.frequency.value = spec.frequency;
        sourceOutput.Q.value = spec.q || 0.7;
        source.connect(sourceOutput);
      } else {
        source.type = spec.type || "sine";
        source.frequency.value = spec.frequency;
      }
      gain.gain.value = spec.gain;
      sourceOutput.connect(gain);
      gain.connect(group);

      if (spec.modRate && spec.modDepth) {
        const lfo = context.createOscillator();
        const depth = context.createGain();
        lfo.frequency.value = spec.modRate;
        depth.gain.value = spec.modDepth;
        lfo.connect(depth);
        depth.connect(gain.gain);
        lfo.start();
        sources.push(lfo);
      }
      if (spec.kind === "noise") source.start(0, Math.random() * 4);
      else source.start();
      return sources;
    }

    function makeLayer(mood) {
      if (!runtime.context || !runtime.master) return null;
      const group = runtime.context.createGain();
      group.gain.value = 0;
      group.connect(runtime.master);
      const sources = (recipes[mood] || recipes.quiet).flatMap((spec) => makeSource(group, spec));
      return { mood, group, sources };
    }

    function ramp(param, target, duration = 0.7) {
      const now = runtime.context.currentTime;
      if (typeof param.cancelAndHoldAtTime === "function") param.cancelAndHoldAtTime(now);
      else {
        const current = param.value;
        param.cancelScheduledValues(now);
        param.setValueAtTime(current, now);
      }
      param.linearRampToValueAtTime(target, now + Math.max(0.01, duration));
    }

    function retire(layer, duration = 0.7) {
      if (!layer) return;
      ramp(layer.group.gain, 0, duration);
      const stopAt = runtime.context.currentTime + duration + 0.08;
      for (const source of layer.sources) {
        try { source.stop(stopAt); } catch { /* Already stopping after a fast scene change. */ }
      }
      window.setTimeout(() => {
        try { layer.group.disconnect(); } catch { /* Page closed during the crossfade. */ }
      }, Math.ceil((duration + 0.12) * 1000));
    }

    function switchLayer(name, mood) {
      if (!runtime.context || !runtime.master || runtime.layers[name]?.mood === mood) return;
      retire(runtime.layers[name]);
      runtime.layers[name] = mood ? makeLayer(mood) : null;
      if (runtime.layers[name]) ramp(runtime.layers[name].group.gain, name === "overlay" ? 0.42 : 1, 0.85);
    }

    function syncLayers() {
      switchLayer("base", runtime.base);
      switchLayer("overlay", runtime.overlay);
    }

    function label() {
      const base = labels[runtime.base] || labels.quiet;
      return runtime.overlay ? `${base} + 系统低鸣` : base;
    }

    function snapshot() {
      return Object.freeze({
        hasContext: Boolean(runtime.context),
        contextState: runtime.context?.state || "idle",
        activated: runtime.activated,
        unavailable: runtime.unavailable,
        base: runtime.base,
        overlay: runtime.overlay,
        baseLayer: runtime.layers.base?.mood || "",
        overlayLayer: runtime.layers.overlay?.mood || "",
        masterGain: runtime.master?.gain.value ?? 0,
      });
    }

    function updateUi() {
      const { ambientVolume, audioMuted } = runtime.settings;
      const contextState = runtime.context?.state || "idle";
      const state = runtime.unavailable ? "unavailable"
        : audioMuted ? "muted"
          : runtime.activated ? contextState : "idle";
      document.documentElement.dataset.audioState = state;
      app.dataset.audioBase = runtime.base;
      app.dataset.audioOverlay = runtime.overlay;
      volumeRange.value = String(ambientVolume);
      volumeValue.textContent = `${ambientVolume}%`;
      mutedToggle.checked = audioMuted;
      button.disabled = runtime.unavailable;
      button.classList.toggle("is-active", !audioMuted && contextState === "running");
      button.textContent = audioMuted ? "静音" : "声景";
      button.setAttribute("aria-pressed", String(!audioMuted));
      button.title = audioMuted ? "恢复环境声（M）" : "静音环境声（M）";

      if (runtime.unavailable) status.textContent = "当前浏览器不支持程序化环境声；阅读功能不受影响。";
      else if (audioMuted) status.textContent = `${label()} · 已静音`;
      else if (!runtime.activated) status.textContent = `${label()} · 进入剧情后播放`;
      else if (contextState === "running") status.textContent = `${label()} · 音量 ${ambientVolume}%`;
      else status.textContent = `${label()} · 等待浏览器音频授权`;
    }

    function setLevel(immediate = false) {
      if (runtime.master) {
        const target = runtime.settings.audioMuted ? 0 : runtime.settings.ambientVolume / 100;
        ramp(runtime.master.gain, target, immediate ? 0.01 : 0.16);
      }
      updateUi();
    }

    function ensureContext() {
      if (runtime.context || runtime.unavailable) return runtime.context;
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) runtime.unavailable = true;
      else {
        try {
          runtime.context = new AudioContextClass({ latencyHint: "playback" });
          runtime.master = runtime.context.createGain();
          runtime.noiseBuffer = makeNoiseBuffer(runtime.context);
          runtime.master.gain.value = 0;
          runtime.master.connect(runtime.context.destination);
          runtime.context.onstatechange = updateUi;
        } catch {
          runtime.unavailable = true;
        }
      }
      updateUi();
      return runtime.context;
    }

    async function activate() {
      if (runtime.settings.audioMuted) {
        updateUi();
        return false;
      }
      const context = ensureContext();
      if (!context) return false;
      runtime.activated = true;
      syncLayers();
      setLevel();
      if (context.state === "suspended") {
        try { await context.resume(); } catch { updateUi(); return false; }
      }
      syncLayers();
      setLevel();
      return context.state === "running";
    }

    return Object.freeze({
      activate,
      label,
      snapshot,
      applySettings(settings) {
        runtime.settings = {
          ambientVolume: settings.ambientVolume,
          audioMuted: settings.audioMuted,
        };
        setLevel();
      },
      setBackground(sceneKey) {
        runtime.base = moodForScene(sceneKey);
        syncLayers();
        updateUi();
      },
      setOverlay(overlayKey) {
        runtime.overlay = overlayKey ? "cosmic" : "";
        syncLayers();
        updateUi();
      },
    });
  }

  namespace.audio = Object.freeze({ createAudioController, moodForScene });
})();
