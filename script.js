(function () {
  'use strict';

  var STORAGE_KEY = 'breathflow_settings_v1';
  var MIN_DURATION = 2;
  var MAX_DURATION = 12;
  var DEFAULT_SETTINGS = {
    inhaleDuration: 4,
    exhaleDuration: 6,
    soundEnabled: true
  };

  var MIN_SCALE = 0.6;
  var MAX_SCALE = 1.0;
  var REDUCED_SCALE = 0.84;
  var RING_RADIUS = 128;
  var RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

  var dom = {
    orbContainer: document.getElementById('orbContainer'),
    orbHaloOuter: document.getElementById('orbHaloOuter'),
    orbHaloMid: document.getElementById('orbHaloMid'),
    orbPetals: document.getElementById('orbPetals'),
    orbCore: document.getElementById('orbCore'),
    orbProgressCircle: document.getElementById('orbProgressCircle'),
    phaseLabel: document.getElementById('phaseLabel'),
    countdownValue: document.getElementById('countdownValue'),
    statusHint: document.getElementById('statusHint'),
    primaryBtn: document.getElementById('primaryBtn'),
    primaryBtnText: document.getElementById('primaryBtnText'),
    soundToggle: document.getElementById('soundToggle'),
    inhaleSlider: document.getElementById('inhaleSlider'),
    exhaleSlider: document.getElementById('exhaleSlider'),
    inhaleValue: document.getElementById('inhaleValue'),
    exhaleValue: document.getElementById('exhaleValue'),
    inhaleDec: document.getElementById('inhaleDec'),
    inhaleInc: document.getElementById('inhaleInc'),
    exhaleDec: document.getElementById('exhaleDec'),
    exhaleInc: document.getElementById('exhaleInc')
  };

  var motionQuery = typeof window.matchMedia === 'function'
    ? window.matchMedia('(prefers-reduced-motion: reduce)')
    : null;

  var state = {
    status: 'idle', // 'idle' | 'running' | 'paused'
    phase: 'inhale', // 'inhale' | 'exhale'
    inhaleDuration: DEFAULT_SETTINGS.inhaleDuration,
    exhaleDuration: DEFAULT_SETTINGS.exhaleDuration,
    soundEnabled: DEFAULT_SETTINGS.soundEnabled,
    phaseStartTime: 0,
    pausedElapsedMs: 0,
    rafId: null,
    lastDisplayedSec: null,
    lastRenderedPhase: null,
    lastRenderedStatus: null,
    reducedMotion: Boolean(motionQuery && motionQuery.matches)
  };

  /* -----------------------------------------
     Bộ phát âm thanh dịu bằng Web Audio API
     ----------------------------------------- */
  var SoundEngine = (function () {
    var ctx = null;

    function getContext() {
      var AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) {
        return null;
      }
      if (!ctx) {
        try {
          ctx = new AudioCtx();
        } catch (_err) {
          return null;
        }
      }
      if (ctx.state === 'suspended') {
        try {
          var resumePromise = ctx.resume();
          if (resumePromise && typeof resumePromise.catch === 'function') {
            resumePromise.catch(function () {});
          }
        } catch (_err) {
          // Bỏ qua lỗi tự động phát âm thanh bị trình duyệt chặn
        }
      }
      return ctx;
    }

    function playTone(audioCtx, frequency, startTime, duration, peakGain) {
      var osc = audioCtx.createOscillator();
      var gain = audioCtx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(frequency, startTime);

      gain.gain.setValueAtTime(0.0001, startTime);
      gain.gain.linearRampToValueAtTime(peakGain, startTime + 0.045);
      gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

      osc.connect(gain);
      gain.connect(audioCtx.destination);

      osc.start(startTime);
      osc.stop(startTime + duration + 0.05);

      osc.onended = function () {
        osc.disconnect();
        gain.disconnect();
      };
    }

    return {
      unlock: function () {
        if (!state.soundEnabled) {
          return;
        }
        getContext();
      },
      playPhaseCue: function (phase) {
        if (!state.soundEnabled) {
          return;
        }
        var audioCtx = getContext();
        if (!audioCtx) {
          return;
        }
        var now = audioCtx.currentTime;
        if (phase === 'inhale') {
          // Hợp âm nhẹ đi lên gợi cảm giác mở rộng khi hít vào
          playTone(audioCtx, 329.63, now, 1.15, 0.055); // E4
          playTone(audioCtx, 493.88, now + 0.04, 1.05, 0.024); // B4
        } else {
          // Hợp âm trầm ấm dịu nhẹ giúp thả lỏng khi thở ra
          playTone(audioCtx, 261.63, now, 1.35, 0.055); // C4
          playTone(audioCtx, 392.0, now + 0.04, 1.15, 0.022); // G4
        }
      }
    };
  })();

  /* -----------------------------------------
     Hàm hỗ trợ & lưu cấu hình localStorage
     ----------------------------------------- */
  function clampDuration(value, fallback) {
    var parsed = Number(value);
    if (!Number.isFinite(parsed)) {
      return fallback;
    }
    var rounded = Math.round(parsed);
    if (rounded < MIN_DURATION) {
      return MIN_DURATION;
    }
    if (rounded > MAX_DURATION) {
      return MAX_DURATION;
    }
    return rounded;
  }

  function loadSettings() {
    try {
      var raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        return;
      }
      var parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') {
        return;
      }
      state.inhaleDuration = clampDuration(parsed.inhaleDuration, DEFAULT_SETTINGS.inhaleDuration);
      state.exhaleDuration = clampDuration(parsed.exhaleDuration, DEFAULT_SETTINGS.exhaleDuration);
      if (typeof parsed.soundEnabled === 'boolean') {
        state.soundEnabled = parsed.soundEnabled;
      }
    } catch (_err) {
      // Nếu trình duyệt chặn localStorage hoặc dữ liệu hỏng, dùng cấu hình mặc định
    }
  }

  function saveSettings() {
    try {
      window.localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          inhaleDuration: state.inhaleDuration,
          exhaleDuration: state.exhaleDuration,
          soundEnabled: state.soundEnabled
        })
      );
    } catch (_err) {
      // Bỏ qua nếu không ghi được localStorage
    }
  }

  function getPhaseDurationSec(phase) {
    return phase === 'inhale' ? state.inhaleDuration : state.exhaleDuration;
  }

  function getPhaseDurationMs(phase) {
    return getPhaseDurationSec(phase) * 1000;
  }

  function easeInOutSine(t) {
    var clamped = t < 0 ? 0 : t > 1 ? 1 : t;
    return 0.5 - 0.5 * Math.cos(Math.PI * clamped);
  }

  function formatPercent(value) {
    var pct = ((value - MIN_DURATION) / (MAX_DURATION - MIN_DURATION)) * 100;
    return pct.toFixed(2) + '%';
  }

  /* -----------------------------------------
     Cập nhật giao diện điều khiển & vòng tròn
     ----------------------------------------- */
  function syncControlsUI() {
    dom.inhaleSlider.value = String(state.inhaleDuration);
    dom.inhaleSlider.style.setProperty('--fill-percent', formatPercent(state.inhaleDuration));
    dom.inhaleValue.textContent = state.inhaleDuration + ' giây';
    dom.inhaleDec.disabled = state.inhaleDuration <= MIN_DURATION;
    dom.inhaleInc.disabled = state.inhaleDuration >= MAX_DURATION;

    dom.exhaleSlider.value = String(state.exhaleDuration);
    dom.exhaleSlider.style.setProperty('--fill-percent', formatPercent(state.exhaleDuration));
    dom.exhaleValue.textContent = state.exhaleDuration + ' giây';
    dom.exhaleDec.disabled = state.exhaleDuration <= MIN_DURATION;
    dom.exhaleInc.disabled = state.exhaleDuration >= MAX_DURATION;

    dom.soundToggle.setAttribute('aria-pressed', state.soundEnabled ? 'true' : 'false');

    dom.primaryBtn.setAttribute('data-state', state.status);
    if (state.status === 'running') {
      dom.primaryBtnText.textContent = 'Tạm dừng';
    } else if (state.status === 'paused') {
      dom.primaryBtnText.textContent = 'Tiếp tục';
    } else {
      dom.primaryBtnText.textContent = 'Bắt đầu';
    }
  }

  function renderVisuals(phase, progress, status, displaySec) {
    var clampedProgress = progress < 0 ? 0 : progress > 1 ? 1 : progress;
    var eased = easeInOutSine(clampedProgress);
    var breath = status === 'idle'
      ? 0
      : phase === 'inhale'
        ? eased
        : 1 - eased;

    if (state.reducedMotion) {
      dom.orbCore.style.transform = 'scale(' + REDUCED_SCALE + ')';
      dom.orbCore.style.opacity = (0.78 + 0.18 * breath).toFixed(3);
      dom.orbHaloMid.style.transform = 'scale(' + REDUCED_SCALE + ')';
      dom.orbHaloMid.style.opacity = (0.38 + 0.36 * breath).toFixed(3);
      dom.orbHaloOuter.style.transform = 'scale(0.92)';
      dom.orbHaloOuter.style.opacity = (0.28 + 0.32 * breath).toFixed(3);
      dom.orbPetals.style.transform = 'scale(' + REDUCED_SCALE + ') rotate(0deg)';
      dom.orbPetals.style.opacity = (0.36 + 0.3 * breath).toFixed(3);
    } else {
      var coreScale = MIN_SCALE + (MAX_SCALE - MIN_SCALE) * breath;
      var midScale = 0.6 + 0.44 * breath;
      var outerScale = 0.64 + 0.48 * breath;
      var petalScale = 0.6 + 0.43 * breath;
      var rotation = breath * 18;

      dom.orbCore.style.transform = 'scale(' + coreScale.toFixed(4) + ')';
      dom.orbCore.style.opacity = (0.86 + 0.14 * breath).toFixed(3);
      dom.orbHaloMid.style.transform = 'scale(' + midScale.toFixed(4) + ')';
      dom.orbHaloMid.style.opacity = (0.36 + 0.46 * breath).toFixed(3);
      dom.orbHaloOuter.style.transform = 'scale(' + outerScale.toFixed(4) + ')';
      dom.orbHaloOuter.style.opacity = (0.28 + 0.48 * breath).toFixed(3);
      dom.orbPetals.style.transform = 'scale(' + petalScale.toFixed(4) + ') rotate(' + rotation.toFixed(2) + 'deg)';
      dom.orbPetals.style.opacity = (0.36 + 0.46 * breath).toFixed(3);
    }

    var ringOffset = status === 'idle'
      ? RING_CIRCUMFERENCE
      : phase === 'inhale'
        ? RING_CIRCUMFERENCE * (1 - clampedProgress)
        : RING_CIRCUMFERENCE * clampedProgress;
    dom.orbProgressCircle.style.strokeDashoffset = ringOffset.toFixed(2);

    if (state.lastRenderedStatus !== status) {
      dom.orbContainer.setAttribute('data-status', status);
      state.lastRenderedStatus = status;
      if (status === 'idle') {
        dom.statusHint.textContent = 'Nhấn Bắt đầu để thư giãn';
      } else if (status === 'paused') {
        dom.statusHint.textContent = 'Đang tạm dừng';
      } else {
        dom.statusHint.textContent = '';
      }
    }

    if (state.lastRenderedPhase !== phase || status === 'idle') {
      dom.orbContainer.setAttribute('data-phase', status === 'idle' ? 'inhale' : phase);
      state.lastRenderedPhase = phase;
    }

    var nextLabel = status === 'idle'
      ? 'Sẵn sàng'
      : phase === 'inhale'
        ? 'Hít vào'
        : 'Thở ra';
    if (dom.phaseLabel.textContent !== nextLabel) {
      dom.phaseLabel.textContent = nextLabel;
    }

    if (state.lastDisplayedSec !== displaySec) {
      dom.countdownValue.textContent = String(displaySec);
      state.lastDisplayedSec = displaySec;
    }
  }

  function computeDisplaySec(durationMs, elapsedMs) {
    var durationSec = Math.round(durationMs / 1000);
    var remainingMs = Math.max(0, durationMs - elapsedMs);
    var sec = Math.ceil(remainingMs / 1000);
    if (sec < 1) {
      return 1;
    }
    if (sec > durationSec) {
      return durationSec;
    }
    return sec;
  }

  /* -----------------------------------------
     Vòng lặp animation chính (performance.now)
     ----------------------------------------- */
  function cancelLoop() {
    if (state.rafId !== null) {
      window.cancelAnimationFrame(state.rafId);
      state.rafId = null;
    }
  }

  function tick(now) {
    if (state.status !== 'running') {
      state.rafId = null;
      return;
    }

    var currentDurationMs = getPhaseDurationMs(state.phase);
    var elapsed = Math.max(0, now - state.phaseStartTime);

    if (elapsed >= currentDurationMs) {
      var cycleMs = (state.inhaleDuration + state.exhaleDuration) * 1000;
      var transitions = 0;
      var overflow = elapsed - currentDurationMs;

      if (overflow >= cycleMs) {
        elapsed = currentDurationMs + (overflow % cycleMs);
        transitions = 2;
      }

      while (elapsed >= currentDurationMs) {
        elapsed -= currentDurationMs;
        state.phase = state.phase === 'inhale' ? 'exhale' : 'inhale';
        currentDurationMs = getPhaseDurationMs(state.phase);
        transitions += 1;
      }

      state.phaseStartTime = now - elapsed;

      if (transitions === 1 && !document.hidden) {
        SoundEngine.playPhaseCue(state.phase);
      }
    }

    var progress = elapsed / currentDurationMs;
    var displaySec = computeDisplaySec(currentDurationMs, elapsed);
    renderVisuals(state.phase, progress, 'running', displaySec);

    state.rafId = window.requestAnimationFrame(tick);
  }

  function startSession() {
    cancelLoop();
    state.status = 'running';
    state.phase = 'inhale';
    state.pausedElapsedMs = 0;
    state.phaseStartTime = performance.now();
    state.lastDisplayedSec = null;
    state.lastRenderedPhase = null;

    syncControlsUI();
    SoundEngine.playPhaseCue('inhale');
    renderVisuals('inhale', 0, 'running', state.inhaleDuration);
    state.rafId = window.requestAnimationFrame(tick);
  }

  function pauseSession() {
    if (state.status !== 'running') {
      return;
    }
    var currentDurationMs = getPhaseDurationMs(state.phase);
    var elapsed = Math.max(0, performance.now() - state.phaseStartTime);
    state.pausedElapsedMs = Math.min(elapsed, currentDurationMs);
    cancelLoop();
    state.status = 'paused';

    syncControlsUI();
    var progress = state.pausedElapsedMs / currentDurationMs;
    var displaySec = computeDisplaySec(currentDurationMs, state.pausedElapsedMs);
    renderVisuals(state.phase, progress, 'paused', displaySec);
  }

  function resumeSession() {
    if (state.status !== 'paused') {
      return;
    }
    state.phaseStartTime = performance.now() - state.pausedElapsedMs;
    state.status = 'running';

    syncControlsUI();
    SoundEngine.unlock();
    var currentDurationMs = getPhaseDurationMs(state.phase);
    var progress = state.pausedElapsedMs / currentDurationMs;
    var displaySec = computeDisplaySec(currentDurationMs, state.pausedElapsedMs);
    renderVisuals(state.phase, progress, 'running', displaySec);
    state.rafId = window.requestAnimationFrame(tick);
  }

  function handlePrimaryAction() {
    if (state.status === 'idle') {
      startSession();
    } else if (state.status === 'running') {
      pauseSession();
    } else {
      resumeSession();
    }
  }

  /* -----------------------------------------
     Điều chỉnh nhịp thở mượt mà không gây giật
     ----------------------------------------- */
  function updateDuration(type, rawValue) {
    var oldDuration = type === 'inhale' ? state.inhaleDuration : state.exhaleDuration;
    var newDuration = clampDuration(rawValue, oldDuration);

    if (newDuration === oldDuration) {
      syncControlsUI();
      return;
    }

    var oldDurationMs = oldDuration * 1000;
    var newDurationMs = newDuration * 1000;

    if (state.status !== 'idle' && state.phase === type) {
      var now = performance.now();
      var currentElapsed = state.status === 'running'
        ? Math.max(0, Math.min(now - state.phaseStartTime, oldDurationMs))
        : Math.max(0, Math.min(state.pausedElapsedMs, oldDurationMs));

      var normalizedProgress = oldDurationMs > 0 ? currentElapsed / oldDurationMs : 0;
      var newElapsed = normalizedProgress * newDurationMs;

      if (type === 'inhale') {
        state.inhaleDuration = newDuration;
      } else {
        state.exhaleDuration = newDuration;
      }

      if (state.status === 'running') {
        state.phaseStartTime = now - newElapsed;
      } else {
        state.pausedElapsedMs = newElapsed;
      }

      state.lastDisplayedSec = null;
      renderVisuals(
        state.phase,
        normalizedProgress,
        state.status,
        computeDisplaySec(newDurationMs, newElapsed)
      );
    } else {
      if (type === 'inhale') {
        state.inhaleDuration = newDuration;
      } else {
        state.exhaleDuration = newDuration;
      }

      if (state.status === 'idle' && type === 'inhale') {
        state.lastDisplayedSec = null;
        renderVisuals('inhale', 0, 'idle', state.inhaleDuration);
      }
    }

    syncControlsUI();
    saveSettings();
  }

  function handleSoundToggle() {
    state.soundEnabled = !state.soundEnabled;
    syncControlsUI();
    saveSettings();
    if (state.soundEnabled) {
      SoundEngine.unlock();
    }
  }

  function handleMotionChange(event) {
    state.reducedMotion = Boolean(event && event.matches);
    if (state.status === 'idle') {
      renderVisuals('inhale', 0, 'idle', state.inhaleDuration);
    } else {
      var currentDurationMs = getPhaseDurationMs(state.phase);
      var elapsed = state.status === 'running'
        ? Math.max(0, Math.min(performance.now() - state.phaseStartTime, currentDurationMs))
        : state.pausedElapsedMs;
      renderVisuals(
        state.phase,
        elapsed / currentDurationMs,
        state.status,
        computeDisplaySec(currentDurationMs, elapsed)
      );
    }
  }

  function bindEvents() {
    dom.primaryBtn.addEventListener('click', handlePrimaryAction);
    dom.soundToggle.addEventListener('click', handleSoundToggle);

    dom.inhaleSlider.addEventListener('input', function (event) {
      updateDuration('inhale', event.target.value);
    });
    dom.exhaleSlider.addEventListener('input', function (event) {
      updateDuration('exhale', event.target.value);
    });

    dom.inhaleDec.addEventListener('click', function () {
      updateDuration('inhale', state.inhaleDuration - 1);
    });
    dom.inhaleInc.addEventListener('click', function () {
      updateDuration('inhale', state.inhaleDuration + 1);
    });
    dom.exhaleDec.addEventListener('click', function () {
      updateDuration('exhale', state.exhaleDuration - 1);
    });
    dom.exhaleInc.addEventListener('click', function () {
      updateDuration('exhale', state.exhaleDuration + 1);
    });

    document.addEventListener('keydown', function (event) {
      if (event.code !== 'Space') {
        return;
      }
      var tag = event.target && event.target.tagName ? event.target.tagName.toLowerCase() : '';
      if (tag === 'button' || tag === 'input' || tag === 'select' || tag === 'textarea') {
        return;
      }
      event.preventDefault();
      handlePrimaryAction();
    });

    if (motionQuery) {
      if (typeof motionQuery.addEventListener === 'function') {
        motionQuery.addEventListener('change', handleMotionChange);
      } else if (typeof motionQuery.addListener === 'function') {
        motionQuery.addListener(handleMotionChange);
      }
    }
  }

  function init() {
    loadSettings();
    dom.orbProgressCircle.style.strokeDasharray = RING_CIRCUMFERENCE.toFixed(2);
    dom.orbProgressCircle.style.strokeDashoffset = RING_CIRCUMFERENCE.toFixed(2);

    syncControlsUI();
    renderVisuals('inhale', 0, 'idle', state.inhaleDuration);
    bindEvents();
  }

  init();
})();
