/* ==========================================================================
   TTHCM — Minimalist Study & Calibrated Kahoot Stage (App Logic)
   ========================================================================== */
(function () {
  "use strict";

  const QUESTIONS = window.TTHCM_QUESTIONS || [];
  const CHAPTERS = window.TTHCM_CHAPTERS || [];
  const ESSAYS_CORE = window.TTHCM_ESSAYS_CORE || [];
  const ESSAY_OUTLINE = window.TTHCM_ESSAY_OUTLINE || [];

  const STORAGE_KEY = "tthcm_arena_state_v1";

  const TILE_SHAPES = [
    `<svg viewBox="0 0 24 24" aria-hidden="true"><polygon points="12,3 22,20 2,20"/></svg>`,
    `<svg viewBox="0 0 24 24" aria-hidden="true"><polygon points="12,2 22,12 12,22 2,12"/></svg>`,
    `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/></svg>`,
    `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="2"/></svg>`,
  ];
  const LETTERS = ["A", "B", "C", "D"];

  // Minimal 1.6px-stroke monochrome SVGs (zero emojis, zero icon-font flicker)
  const ICON_VOLUME_ON = `<svg class="icon-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>`;
  const ICON_VOLUME_OFF = `<svg class="icon-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/></svg>`;
  const ICON_SETTINGS = `<svg class="icon-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>`;
  const ICON_BOOKMARK = `<svg class="icon-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/></svg>`;
  const ICON_BOOKMARK_FILLED = `<svg class="icon-svg" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/></svg>`;
  const ICON_FLAG = `<svg class="icon-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" y1="22" x2="4" y2="15"/></svg>`;

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        const migratedTheme = parsed.theme === "dark" ? "dark" : "light";
        return {
          theme: migratedTheme,
          sound: parsed.sound !== false,
          totalScore: parsed.totalScore || 0,
          streak: parsed.streak || 0,
          bestStreak: parsed.bestStreak || 0,
          masteredIds: parsed.masteredIds || [],
          wrongIds: parsed.wrongIds || [],
          wrongRecoveryCount: parsed.wrongRecoveryCount || {},
          bookmarks: parsed.bookmarks || [],
          essayStatus: parsed.essayStatus || {},
          essayDrafts: parsed.essayDrafts || {},
          essayChecks: parsed.essayChecks || {},
          prefs: {
            shuffleQ: parsed.prefs?.shuffleQ ?? true,
            shuffleOpts: parsed.prefs?.shuffleOpts ?? true,
            autoAdvanceCorrect: parsed.prefs?.autoAdvanceCorrect ?? false,
            speedTimerSec: parsed.prefs?.speedTimerSec ?? 0,
          },
        };
      }
    } catch (_) {
      /* ignore corrupted storage */
    }
    return {
      theme: "light",
      sound: true,
      totalScore: 0,
      streak: 0,
      bestStreak: 0,
      masteredIds: [],
      wrongIds: [],
      wrongRecoveryCount: {},
      bookmarks: [],
      essayStatus: {},
      essayDrafts: {},
      essayChecks: {},
      prefs: {
        shuffleQ: true,
        shuffleOpts: true,
        autoAdvanceCorrect: false,
        speedTimerSec: 0,
      },
    };
  }

  let state = loadState();
  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (_) {
      /* ignore quota error */
    }
    syncChromeControls();
  }

  // Runtime View State
  let currentTab = "practice"; // 'practice' | 'exam' | 'essay' | 'bank'
  let lobbyFilter = "chapters"; // 'chapters' | 'wrong' | 'bookmark'
  let arenaSession = null;
  let stageSettingsOpen = false;
  let examSession = null;

  let essaySubTab = "core"; // 'core' | 'outline'
  let selectedEssayId = ESSAYS_CORE[0]?.id || "essay_1";
  let selectedOutlineChapter = ESSAY_OUTLINE[0]?.chapter || 2;
  let essayDraftOpen = false;
  let essayAnswerHidden = false;

  let bankSearch = "";
  let bankChapterFilter = "all";
  let bankShowAnswers = true;

  // Exam setup defaults (45 minutes per requirement)
  let examSetup = {
    minutes: 45,
    questionCount: 40,
    chapters: [1, 2, 3, 4, 5, 6],
  };

  let audioCtx = null;
  let speedTimerHandle = null;
  let examTimerHandle = null;
  let autoAdvanceHandle = null;

  const appRoot = document.getElementById("app-root");

  // ========================================================================
  // Utilities
  // ========================================================================
  function stripAccents(str) {
    return (str || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/đ/g, "d")
      .replace(/Đ/g, "D")
      .toLowerCase();
  }

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function shuffleArray(arr) {
    const copy = arr.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  function prepareQuestionItem(q, shouldShuffleOpts) {
    const opts = q.options.map((text, idx) => ({
      text,
      isCorrect: idx === q.correctIndex,
    }));

    let arranged;
    if (!shouldShuffleOpts) {
      arranged = opts;
    } else if (q.hasCatchAllLast && opts.length > 1) {
      const head = shuffleArray(opts.slice(0, opts.length - 1));
      arranged = [...head, opts[opts.length - 1]];
    } else {
      arranged = shuffleArray(opts);
    }

    return {
      source: q,
      options: arranged.map((o) => o.text),
      correctIndex: arranged.findIndex((o) => o.isCorrect),
    };
  }

  function getChapterInfo(chapNum) {
    return CHAPTERS.find((c) => c.id === chapNum) || { id: chapNum, short: `Chương ${chapNum}`, title: `Chương ${chapNum}` };
  }

  function formatMMSS(totalSec) {
    const s = Math.max(0, Math.floor(totalSec));
    const mm = String(Math.floor(s / 60)).padStart(2, "0");
    const ss = String(s % 60).padStart(2, "0");
    return `${mm}:${ss}`;
  }

  function pad2(n) {
    return String(n).padStart(2, "0");
  }

  function showToast(msg) {
    const box = document.getElementById("toast-container");
    if (!box) return;
    const el = document.createElement("div");
    el.className = "toast";
    el.textContent = msg;
    box.appendChild(el);
    setTimeout(() => el.remove(), 2500);
  }

  function playTone(type) {
    if (!state.sound) return;
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      if (!audioCtx) audioCtx = new Ctx();
      if (audioCtx.state === "suspended") audioCtx.resume();
      const now = audioCtx.currentTime;

      const beep = (freq, start, dur, wave = "triangle", vol = 0.1) => {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = wave;
        osc.frequency.setValueAtTime(freq, start);
        gain.gain.setValueAtTime(vol, start);
        gain.gain.exponentialRampToValueAtTime(0.001, start + dur);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(start);
        osc.stop(start + dur);
      };

      if (type === "click") {
        beep(540, now, 0.05, "sine", 0.06);
      } else if (type === "correct") {
        beep(523.25, now, 0.1, "triangle", 0.11);
        beep(659.25, now + 0.08, 0.12, "triangle", 0.11);
        beep(783.99, now + 0.16, 0.2, "triangle", 0.12);
      } else if (type === "wrong") {
        beep(240, now, 0.13, "sawtooth", 0.08);
        beep(185, now + 0.11, 0.2, "sawtooth", 0.08);
      } else if (type === "fanfare") {
        [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
          beep(f, now + idx * 0.09, 0.22, "triangle", 0.11);
        });
      }
    } catch (_) {
      /* ignore blocked audio */
    }
  }

  function launchConfetti() {
    const canvas = document.getElementById("confetti-canvas");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    const colors = ["#D92643", "#1B64C2", "#C88A08", "#1F823A", "#FFFFFF"];
    const pieces = Array.from({ length: 80 }, () => ({
      x: Math.random() * canvas.width,
      y: -20 - Math.random() * 120,
      w: 7 + Math.random() * 6,
      h: 4 + Math.random() * 5,
      vy: 3 + Math.random() * 4,
      vx: (Math.random() - 0.5) * 3.5,
      rot: Math.random() * Math.PI * 2,
      vr: (Math.random() - 0.5) * 0.2,
      color: colors[Math.floor(Math.random() * colors.length)],
    }));

    let frame = 0;
    function tick() {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      pieces.forEach((p) => {
        p.x += p.vx;
        p.y += p.vy;
        p.rot += p.vr;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        ctx.restore();
      });
      frame++;
      if (frame < 120) requestAnimationFrame(tick);
      else ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
    requestAnimationFrame(tick);
  }

  // ========================================================================
  // Mastery, Bookmarks & Focus Mode Helpers
  // ========================================================================
  function recordAnswer(qId, isCorrect) {
    const mastered = new Set(state.masteredIds);
    const wrong = new Set(state.wrongIds);

    if (isCorrect) {
      mastered.add(qId);
      state.streak += 1;
      if (state.streak > state.bestStreak) state.bestStreak = state.streak;

      if (wrong.has(qId)) {
        const count = (state.wrongRecoveryCount[qId] || 0) + 1;
        state.wrongRecoveryCount[qId] = count;
        if (count >= 2) {
          wrong.delete(qId);
          delete state.wrongRecoveryCount[qId];
        }
      }
    } else {
      state.streak = 0;
      wrong.add(qId);
      state.wrongRecoveryCount[qId] = 0;
    }

    state.masteredIds = Array.from(mastered);
    state.wrongIds = Array.from(wrong);
    saveState();
  }

  function toggleBookmark(qId) {
    const set = new Set(state.bookmarks);
    if (set.has(qId)) {
      set.delete(qId);
      showToast("Đã bỏ lưu câu hỏi");
    } else {
      set.add(qId);
      showToast("Đã lưu vào danh sách ôn lại");
    }
    state.bookmarks = Array.from(set);
    saveState();
  }

  function clearArenaTimers() {
    if (speedTimerHandle) {
      clearInterval(speedTimerHandle);
      speedTimerHandle = null;
    }
    if (autoAdvanceHandle) {
      clearTimeout(autoAdvanceHandle);
      autoAdvanceHandle = null;
    }
  }

  function clearExamTimer() {
    if (examTimerHandle) {
      clearInterval(examTimerHandle);
      examTimerHandle = null;
    }
  }

  function syncChromeControls() {
    document.documentElement.setAttribute("data-theme", state.theme);
    const soundBtn = document.getElementById("sound-toggle-btn");
    if (soundBtn) soundBtn.innerHTML = state.sound ? ICON_VOLUME_ON : ICON_VOLUME_OFF;

    const settingsBtn = document.getElementById("global-settings-btn");
    if (settingsBtn && !settingsBtn.innerHTML.trim()) settingsBtn.innerHTML = ICON_SETTINGS;

    const gShufQ = document.getElementById("g-pref-shuffle-q");
    const gShufO = document.getElementById("g-pref-shuffle-opts");
    const gAuto = document.getElementById("g-pref-auto-next");
    const gSpeed = document.getElementById("g-pref-speed-timer");
    const gDark = document.getElementById("g-pref-dark-mode");

    if (gShufQ) gShufQ.checked = state.prefs.shuffleQ;
    if (gShufO) gShufO.checked = state.prefs.shuffleOpts;
    if (gAuto) gAuto.checked = state.prefs.autoAdvanceCorrect;
    if (gSpeed) gSpeed.value = String(state.prefs.speedTimerSec || 0);
    if (gDark) gDark.checked = state.theme === "dark";
  }

  function syncFocusBodyClasses() {
    const inKahoot = currentTab === "practice" && arenaSession && !arenaSession.finished;
    const inExamRoom = currentTab === "exam" && examSession && !examSession.submitted;
    document.body.classList.toggle("mode-kahoot-stage", Boolean(inKahoot));
    document.body.classList.toggle("mode-exam-room", Boolean(inExamRoom));
  }

  function switchTab(tab) {
    clearArenaTimers();
    stageSettingsOpen = false;
    currentTab = tab;
    document.querySelectorAll(".tab-link").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.tab === tab);
    });
    render();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  // ========================================================================
  // Kahoot Stage Gameplay
  // ========================================================================
  function startArena(title, rawQuestions) {
    clearArenaTimers();
    stageSettingsOpen = false;
    if (!rawQuestions.length) {
      showToast("Chưa có câu hỏi nào trong mục này");
      return;
    }
    const list = state.prefs.shuffleQ ? shuffleArray(rawQuestions) : rawQuestions.slice();
    const items = list.map((q) => prepareQuestionItem(q, state.prefs.shuffleOpts));
    arenaSession = {
      title,
      items,
      index: 0,
      selectedIndex: null,
      answered: false,
      timedOut: false,
      sessionScore: 0,
      sessionStreak: 0,
      maxSessionStreak: 0,
      correctCount: 0,
      lastGained: 0,
      wrongSources: [],
      finished: false,
      timeLeft: state.prefs.speedTimerSec || 0,
      questionStartMs: Date.now(),
    };
    currentTab = "practice";
    document.querySelectorAll(".tab-link").forEach((b) => b.classList.toggle("active", b.dataset.tab === "practice"));
    render();
    startSpeedTimerIfEnabled();
  }

  function startSpeedTimerIfEnabled() {
    clearArenaTimers();
    if (!arenaSession || arenaSession.finished || arenaSession.answered) return;
    const limit = state.prefs.speedTimerSec;
    if (!limit || limit <= 0) return;

    arenaSession.timeLeft = limit;
    speedTimerHandle = setInterval(() => {
      if (!arenaSession || arenaSession.answered || arenaSession.finished) {
        clearArenaTimers();
        return;
      }
      arenaSession.timeLeft = Math.max(0, arenaSession.timeLeft - 0.2);
      const fill = document.getElementById("stage-timer-fill");
      const lbl = document.getElementById("stage-timer-readout");
      if (fill) fill.style.width = `${(arenaSession.timeLeft / limit) * 100}%`;
      if (lbl) lbl.textContent = `${Math.ceil(arenaSession.timeLeft)}s`;

      if (arenaSession.timeLeft <= 0) {
        clearArenaTimers();
        handleArenaAnswer(-1, true);
      }
    }, 200);
  }

  function handleArenaAnswer(optIdx, isTimeout = false) {
    if (!arenaSession || arenaSession.answered || arenaSession.finished) return;
    clearArenaTimers();
    stageSettingsOpen = false;

    const item = arenaSession.items[arenaSession.index];
    const isCorrect = !isTimeout && optIdx === item.correctIndex;
    arenaSession.answered = true;
    arenaSession.timedOut = isTimeout;
    arenaSession.selectedIndex = optIdx;

    if (isCorrect) {
      const elapsedSec = (Date.now() - arenaSession.questionStartMs) / 1000;
      const speedBonus = Math.max(0, Math.round(300 - elapsedSec * 15));
      const streakBonus = Math.min(300, arenaSession.sessionStreak * 50);
      const gained = 700 + speedBonus + streakBonus;

      arenaSession.sessionScore += gained;
      arenaSession.sessionStreak += 1;
      arenaSession.maxSessionStreak = Math.max(arenaSession.maxSessionStreak, arenaSession.sessionStreak);
      arenaSession.correctCount += 1;
      arenaSession.lastGained = gained;

      state.totalScore += gained;
      playTone("correct");
      recordAnswer(item.source.id, true);

      if (state.prefs.autoAdvanceCorrect) {
        autoAdvanceHandle = setTimeout(() => nextArenaQuestion(), 1050);
      }
    } else {
      arenaSession.sessionStreak = 0;
      arenaSession.lastGained = 0;
      arenaSession.wrongSources.push(item.source);
      playTone("wrong");
      recordAnswer(item.source.id, false);
    }

    render();
  }

  function nextArenaQuestion() {
    clearArenaTimers();
    if (!arenaSession) return;
    if (arenaSession.index + 1 >= arenaSession.items.length) {
      arenaSession.finished = true;
      const acc = arenaSession.correctCount / arenaSession.items.length;
      if (acc >= 0.8) {
        playTone("fanfare");
        launchConfetti();
      }
      render();
    } else {
      arenaSession.index += 1;
      arenaSession.selectedIndex = null;
      arenaSession.answered = false;
      arenaSession.timedOut = false;
      arenaSession.questionStartMs = Date.now();
      render();
      startSpeedTimerIfEnabled();
    }
  }

  // ========================================================================
  // Exam 45m Logic
  // ========================================================================
  function drawExamQuestions(count, chapters) {
    const pool = QUESTIONS.filter((q) => chapters.includes(q.chapter));
    if (pool.length <= count) return shuffleArray(pool);

    const byChap = {};
    chapters.forEach((c) => {
      byChap[c] = shuffleArray(pool.filter((q) => q.chapter === c));
    });

    const selected = [];
    const totalPool = pool.length;
    chapters.forEach((c) => {
      const share = Math.max(1, Math.round((byChap[c].length / totalPool) * count));
      while (selected.length < count && byChap[c].length > 0 && selected.filter((x) => x.chapter === c).length < share) {
        selected.push(byChap[c].pop());
      }
    });

    const leftovers = shuffleArray(chapters.flatMap((c) => byChap[c]));
    while (selected.length < count && leftovers.length > 0) {
      selected.push(leftovers.pop());
    }
    return shuffleArray(selected).slice(0, count);
  }

  function startExam() {
    clearExamTimer();
    if (!examSetup.chapters.length) {
      showToast("Vui lòng chọn ít nhất 1 chương");
      return;
    }
    const chosen = drawExamQuestions(examSetup.questionCount, examSetup.chapters);
    const items = chosen.map((q) => prepareQuestionItem(q, true));
    const totalSeconds = Math.max(1, examSetup.minutes) * 60;

    examSession = {
      items,
      answers: new Array(items.length).fill(null),
      flags: new Array(items.length).fill(false),
      currentIndex: 0,
      totalSeconds,
      remainingSeconds: totalSeconds,
      submitted: false,
      reviewFilter: "all",
      durationUsedSec: 0,
    };

    playTone("click");
    examTimerHandle = setInterval(() => {
      if (!examSession || examSession.submitted) {
        clearExamTimer();
        return;
      }
      examSession.remainingSeconds -= 1;
      const clockEl = document.getElementById("exam-timer-clock");
      if (clockEl) {
        clockEl.textContent = formatMMSS(examSession.remainingSeconds);
        clockEl.classList.toggle("warn", examSession.remainingSeconds <= 300 && examSession.remainingSeconds > 60);
        clockEl.classList.toggle("danger", examSession.remainingSeconds <= 60);
      }
      if (examSession.remainingSeconds <= 0) {
        submitExam(true);
      }
    }, 1000);

    render();
    window.scrollTo({ top: 0 });
  }

  function submitExam(auto = false) {
    if (!examSession || examSession.submitted) return;
    if (!auto) {
      const unanswered = examSession.answers.filter((a) => a === null).length;
      if (unanswered > 0) {
        const ok = window.confirm(`Bạn còn ${unanswered} câu chưa chọn đáp án. Bạn có chắc muốn nộp bài không?`);
        if (!ok) return;
      }
    }
    clearExamTimer();
    examSession.submitted = true;
    examSession.durationUsedSec = examSession.totalSeconds - Math.max(0, examSession.remainingSeconds);

    let correct = 0;
    examSession.items.forEach((item, idx) => {
      const ok = examSession.answers[idx] === item.correctIndex;
      if (ok) {
        correct += 1;
        recordAnswer(item.source.id, true);
      } else {
        recordAnswer(item.source.id, false);
      }
    });

    const score10 = (correct / examSession.items.length) * 10;
    if (score10 >= 8) {
      playTone("fanfare");
      launchConfetti();
    } else {
      playTone("correct");
    }

    render();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  // ========================================================================
  // Render Controller
  // ========================================================================
  function render() {
    syncFocusBodyClasses();

    if (currentTab === "practice") {
      if (arenaSession) renderArenaView();
      else renderLobbyView();
    } else if (currentTab === "exam") {
      if (!examSession) renderExamSetupView();
      else if (!examSession.submitted) renderExamActiveView();
      else renderExamResultView();
    } else if (currentTab === "essay") {
      renderEssayView();
    } else if (currentTab === "bank") {
      renderBankView();
    }
  }

  // --- 1A. Minimalist Lobby View (01-lobby-minimal) ---
  function renderLobbyView() {
    const masteredSet = new Set(state.masteredIds);
    const totalMastered = QUESTIONS.filter((q) => masteredSet.has(q.id)).length;
    const totalPct = QUESTIONS.length ? Math.round((totalMastered / QUESTIONS.length) * 100) : 0;
    const wrongCount = state.wrongIds.length;
    const bookmarkCount = state.bookmarks.length;

    appRoot.innerHTML = `
      <section class="overview-strip">
        <div class="overview-left">
          <h1 class="page-title">Ôn tập Trắc nghiệm</h1>
          <div class="progress-track">
            <div class="progress-fill" style="width:${totalPct}%"></div>
          </div>
          <p class="overview-meta">${totalMastered} / ${QUESTIONS.length} câu đã thuộc · ${wrongCount} câu cần ôn lại</p>
        </div>

        <div class="overview-actions">
          <button type="button" class="btn btn-primary" id="lobby-exam-btn">Thi thử 45 phút</button>
          <button type="button" class="btn btn-outline" id="lobby-quick15-btn">Luyện nhanh 15 câu</button>
        </div>
      </section>

      <div class="filter-tabs-bar" role="tablist" aria-label="Bộ lọc câu hỏi">
        <button type="button" class="filter-tab-btn ${lobbyFilter === "chapters" ? "active" : ""}" data-lfilter="chapters" role="tab">
          6 Chương chính
        </button>
        <button type="button" class="filter-tab-btn ${lobbyFilter === "wrong" ? "active" : ""}" data-lfilter="wrong" role="tab">
          Câu hay sai (${wrongCount})
        </button>
        <button type="button" class="filter-tab-btn ${lobbyFilter === "bookmark" ? "active" : ""}" data-lfilter="bookmark" role="tab">
          Đã lưu (${bookmarkCount})
        </button>
      </div>

      ${lobbyFilter === "chapters" ? renderLobbyChaptersGrid(masteredSet) : renderLobbySmartDeck(lobbyFilter)}
    `;

    document.getElementById("lobby-exam-btn").onclick = () => switchTab("exam");
    document.getElementById("lobby-quick15-btn").onclick = () => {
      playTone("click");
      startArena("Luyện nhanh 15 câu", shuffleArray(QUESTIONS).slice(0, 15));
    };

    appRoot.querySelectorAll("[data-lfilter]").forEach((btn) => {
      btn.onclick = () => {
        lobbyFilter = btn.dataset.lfilter;
        render();
      };
    });

    if (lobbyFilter === "chapters") {
      appRoot.querySelectorAll("[data-chap-card]").forEach((card) => {
        card.onclick = () => {
          const cid = Number(card.dataset.chapCard);
          const info = getChapterInfo(cid);
          playTone("click");
          startArena(info.short, QUESTIONS.filter((q) => q.chapter === cid));
        };
      });
      appRoot.querySelectorAll("[data-reset-chap]").forEach((btn) => {
        btn.onclick = (e) => {
          e.stopPropagation();
          const cid = Number(btn.dataset.resetChap);
          const ids = new Set(QUESTIONS.filter((q) => q.chapter === cid).map((q) => q.id));
          state.masteredIds = state.masteredIds.filter((id) => !ids.has(id));
          saveState();
          showToast(`Đã đặt lại tiến độ Chương ${cid}`);
          render();
        };
      });
    } else {
      const startSmartBtn = document.getElementById("start-smart-deck-btn");
      if (startSmartBtn) {
        startSmartBtn.onclick = () => {
          const idSet = new Set(lobbyFilter === "wrong" ? state.wrongIds : state.bookmarks);
          const deck = QUESTIONS.filter((q) => idSet.has(q.id));
          const title = lobbyFilter === "wrong" ? "Ôn lại câu hay sai" : "Câu hỏi đã lưu";
          startArena(title, deck);
        };
      }
      const clearSmartBtn = document.getElementById("clear-smart-deck-btn");
      if (clearSmartBtn) {
        clearSmartBtn.onclick = () => {
          if (lobbyFilter === "wrong") {
            state.wrongIds = [];
            state.wrongRecoveryCount = {};
            showToast("Đã làm sạch danh sách câu hay sai");
          } else {
            state.bookmarks = [];
            showToast("Đã xóa toàn bộ câu đã lưu");
          }
          saveState();
          render();
        };
      }
    }
  }

  function renderLobbyChaptersGrid(masteredSet) {
    return `
      <section class="chapters-grid">
        ${CHAPTERS.map((ch) => {
          const chQs = QUESTIONS.filter((q) => q.chapter === ch.id);
          const chMastered = chQs.filter((q) => masteredSet.has(q.id)).length;
          const pct = Math.round((chMastered / chQs.length) * 100);
          const cleanName = ch.title.replace(/^Chương \d+:\s*/i, "");
          return `
            <div class="chapter-card" role="button" tabindex="0" data-chap-card="${ch.id}">
              <div>
                <div class="chapter-card-top">
                  <span class="chapter-index">${pad2(ch.id)}</span>
                  <span class="chapter-total">${chQs.length} câu</span>
                </div>
                <h2 class="chapter-name">${escapeHtml(cleanName)}</h2>
              </div>
              <div>
                <div class="progress-track thin">
                  <div class="progress-fill" style="width:${pct}%"></div>
                </div>
                <div class="chapter-card-foot">
                  <span class="chapter-mastery">${chMastered} / ${chQs.length} đã thuộc</span>
                  <span class="chapter-foot-right">
                    ${chMastered > 0 ? `<button type="button" class="chapter-reset-link" data-reset-chap="${ch.id}">Đặt lại</button>` : ""}
                    <span class="chapter-cta-cue">Luyện tập →</span>
                  </span>
                </div>
              </div>
            </div>
          `;
        }).join("")}
      </section>
    `;
  }

  function renderLobbySmartDeck(kind) {
    const idSet = new Set(kind === "wrong" ? state.wrongIds : state.bookmarks);
    const list = QUESTIONS.filter((q) => idSet.has(q.id));
    const title = kind === "wrong" ? "Danh sách câu hay sai" : "Danh sách câu đã lưu";
    const emptyMsg =
      kind === "wrong"
        ? "Chưa có câu nào trả lời sai. Các câu bạn làm nhầm khi luyện tập hoặc thi thử sẽ tự động được gom vào đây."
        : "Chưa có câu hỏi nào được đánh dấu. Nhấn biểu tượng lưu trong khi ôn tập hoặc tra cứu để giữ lại câu khó.";

    if (!list.length) {
      return `
        <section class="smart-deck-panel" style="text-align:center; padding:42px 24px;">
          <p style="font-weight:600; margin:0 0 6px;">${title} đang trống</p>
          <p style="font-size:0.875rem; color:var(--text-muted); max-width:52ch; margin:0 auto;">${emptyMsg}</p>
        </section>
      `;
    }

    return `
      <section class="smart-deck-panel">
        <div class="smart-deck-head">
          <div>
            <h2 style="margin:0 0 4px; font-size:1.05rem;">${title} (${list.length} câu)</h2>
            <p style="margin:0; font-size:0.82rem; color:var(--text-muted);">
              ${kind === "wrong" ? "Trả lời đúng lại 2 lần để hoàn thành ôn tập từng câu." : "Tập hợp các câu hỏi bạn đánh dấu để ôn kỹ trước khi thi."}
            </p>
          </div>
          <div style="display:flex; gap:10px; flex-wrap:wrap;">
            <button type="button" class="btn btn-outline btn-sm" id="clear-smart-deck-btn">Xóa danh sách</button>
            <button type="button" class="btn btn-primary btn-sm" id="start-smart-deck-btn">Luyện ${list.length} câu này</button>
          </div>
        </div>
        <div class="smart-preview-list">
          ${list.slice(0, 12).map((q) => `
            <div class="smart-preview-item">
              <div>
                <div class="mono" style="font-size:0.75rem; color:var(--text-muted); margin-bottom:4px;">Chương ${q.chapter} · Câu ${q.number}</div>
                <div style="font-size:0.9rem; font-weight:500;">${escapeHtml(q.question)}</div>
              </div>
              <span class="tag-pill">${escapeHtml(q.options[q.correctIndex])}</span>
            </div>
          `).join("")}
          ${list.length > 12 ? `<div class="mono" style="font-size:0.78rem; color:var(--text-muted); padding-top:4px;">Và ${list.length - 12} câu khác...</div>` : ""}
        </div>
      </section>
    `;
  }

  // --- 1B. Fullscreen Kahoot Focus Stage (02 & 05) ---
  function renderArenaView() {
    const s = arenaSession;
    if (s.finished) {
      const acc = Math.round((s.correctCount / s.items.length) * 100);
      const uniqueWrong = Array.from(new Map(s.wrongSources.map((q) => [q.id, q])).values());
      appRoot.innerHTML = `
        <section class="surface-card result-card">
          <div class="result-score-head">
            <div>
              <div class="mono" style="font-size:0.78rem; color:var(--text-muted); margin-bottom:6px;">HOÀN THÀNH PHIÊN ÔN TẬP</div>
              <h1 class="page-title" style="margin:0;">${escapeHtml(s.title)}</h1>
            </div>
            <div style="text-align:right;">
              <div class="result-score-big">${s.sessionScore.toLocaleString("vi-VN")} PTS</div>
              <div class="mono" style="font-size:0.82rem; color:var(--text-muted);">
                Đúng ${s.correctCount}/${s.items.length} (${acc}%) · Streak cao nhất ${pad2(s.maxSessionStreak)}
              </div>
            </div>
          </div>

          <div style="display:flex; flex-wrap:wrap; gap:12px;">
            ${uniqueWrong.length > 0 ? `<button type="button" class="btn btn-primary" id="retry-wrong-btn">Ôn lại ${uniqueWrong.length} câu vừa sai</button>` : ""}
            <button type="button" class="btn btn-outline" id="replay-deck-btn">Luyện lại bộ này</button>
            <button type="button" class="btn btn-ghost" id="back-lobby-btn">← Về sảnh ôn tập</button>
          </div>
        </section>
      `;
      if (uniqueWrong.length > 0) {
        document.getElementById("retry-wrong-btn").onclick = () => startArena(`Ôn câu sai · ${s.title}`, uniqueWrong);
      }
      document.getElementById("replay-deck-btn").onclick = () => startArena(s.title, s.items.map((i) => i.source));
      document.getElementById("back-lobby-btn").onclick = () => {
        arenaSession = null;
        render();
      };
      return;
    }

    const item = s.items[s.index];
    const q = item.source;
    const isSaved = state.bookmarks.includes(q.id);
    const pct = Math.round(((s.index + (s.answered ? 1 : 0)) / s.items.length) * 100);
    const timerLimit = state.prefs.speedTimerSec;

    appRoot.innerHTML = `
      <header class="stage-hud">
        <button type="button" class="stage-exit-btn" id="exit-arena-btn">← Thoát</button>

        <div class="stage-progress-center">
          <div class="stage-progress-labels">
            <span>Câu ${s.index + 1} / ${s.items.length} · ${escapeHtml(s.title)}</span>
            <span id="stage-timer-readout">${timerLimit > 0 ? `${Math.ceil(s.timeLeft)}s` : `${pct}%`}</span>
          </div>
          <div class="stage-progress-track">
            <div class="stage-progress-fill" style="width:${pct}%"></div>
          </div>
        </div>

        <div class="stage-hud-right">
          <span class="stage-stat-pill ${s.sessionStreak >= 2 ? "hot" : ""}">STREAK ${pad2(s.sessionStreak)}</span>
          <span class="stage-stat-pill pts-pill">${s.sessionScore.toLocaleString("vi-VN")} PTS</span>
          <button type="button" class="stage-icon-btn ${isSaved ? "saved" : ""}" id="arena-bookmark-btn" aria-label="Lưu câu hỏi" title="Lưu câu hỏi">
            ${isSaved ? ICON_BOOKMARK_FILLED : ICON_BOOKMARK}
          </button>
          <button type="button" class="stage-icon-btn" id="stage-settings-btn" aria-label="Cài đặt phiên chơi" title="Cài đặt">
            ${ICON_SETTINGS}
          </button>

          <div class="popover-panel ${stageSettingsOpen ? "" : "hidden"}" id="stage-settings-popover">
            <div class="popover-title">Tùy chọn luyện tập</div>
            <label class="popover-row">
              <span>Xáo trộn thứ tự câu</span>
              <input type="checkbox" id="s-pref-shuffle-q" ${state.prefs.shuffleQ ? "checked" : ""} />
            </label>
            <label class="popover-row">
              <span>Xáo trộn đáp án</span>
              <input type="checkbox" id="s-pref-shuffle-opts" ${state.prefs.shuffleOpts ? "checked" : ""} />
            </label>
            <label class="popover-row">
              <span>Tự chuyển câu khi đúng</span>
              <input type="checkbox" id="s-pref-auto-next" ${state.prefs.autoAdvanceCorrect ? "checked" : ""} />
            </label>
            <label class="popover-row">
              <span>Đếm ngược mỗi câu</span>
              <select id="s-pref-speed-timer" class="popover-select">
                <option value="0" ${timerLimit === 0 ? "selected" : ""}>Tắt</option>
                <option value="20" ${timerLimit === 20 ? "selected" : ""}>20 giây</option>
                <option value="30" ${timerLimit === 30 ? "selected" : ""}>30 giây</option>
              </select>
            </label>
          </div>
        </div>
      </header>

      <div class="stage-center">
        <section class="stage-question-card">
          <div class="stage-question-inner">
            <div class="stage-question-meta">CHƯƠNG ${q.chapter} · CÂU ${q.number}</div>
            <h1 class="stage-question-text">${escapeHtml(q.question)}</h1>
          </div>
          ${timerLimit > 0 ? `
            <div class="stage-timer-track">
              <div class="stage-timer-fill" id="stage-timer-fill" style="width:${(s.timeLeft / timerLimit) * 100}%"></div>
            </div>` : ""}
        </section>

        <section class="kahoot-pads-grid ${item.options.length === 3 ? "three-opts" : ""}" aria-label="Các phương án trả lời">
          ${item.options.map((opt, idx) => {
            let cls = `kahoot-pad pad-${idx}`;
            if (s.answered) {
              if (idx === item.correctIndex) cls += " is-correct";
              else if (idx === s.selectedIndex) cls += " is-wrong";
              else cls += " is-dimmed";
            }
            return `
              <button type="button" class="${cls}" data-opt-idx="${idx}" ${s.answered ? "disabled" : ""}>
                <div class="pad-left">
                  <span class="pad-shape-box">${TILE_SHAPES[idx]}</span>
                  <span class="pad-text">${escapeHtml(opt)}</span>
                </div>
                <kbd class="pad-keycap">${LETTERS[idx]}</kbd>
              </button>
            `;
          }).join("")}
        </section>
      </div>

      <footer class="stage-footer">
        ${s.answered ? renderStageFeedback(s, item) : `<span class="stage-hint">Nhấn phím A, B, C, D hoặc 1–4 để chọn nhanh</span>`}
      </footer>
    `;

    document.getElementById("exit-arena-btn").onclick = () => {
      clearArenaTimers();
      arenaSession = null;
      stageSettingsOpen = false;
      render();
    };
    document.getElementById("arena-bookmark-btn").onclick = () => {
      toggleBookmark(q.id);
      render();
    };
    document.getElementById("stage-settings-btn").onclick = (e) => {
      e.stopPropagation();
      stageSettingsOpen = !stageSettingsOpen;
      render();
    };
    const stagePop = document.getElementById("stage-settings-popover");
    if (stagePop) {
      stagePop.onclick = (e) => e.stopPropagation();
    }

    document.getElementById("s-pref-shuffle-q").onchange = (e) => {
      state.prefs.shuffleQ = e.target.checked;
      saveState();
    };
    document.getElementById("s-pref-shuffle-opts").onchange = (e) => {
      state.prefs.shuffleOpts = e.target.checked;
      saveState();
    };
    document.getElementById("s-pref-auto-next").onchange = (e) => {
      state.prefs.autoAdvanceCorrect = e.target.checked;
      saveState();
    };
    document.getElementById("s-pref-speed-timer").onchange = (e) => {
      state.prefs.speedTimerSec = Number(e.target.value);
      saveState();
      startSpeedTimerIfEnabled();
      render();
    };

    appRoot.querySelectorAll("[data-opt-idx]").forEach((btn) => {
      btn.onclick = () => handleArenaAnswer(Number(btn.dataset.optIdx), false);
    });

    const nextBtn = document.getElementById("arena-next-btn");
    if (nextBtn) nextBtn.onclick = () => nextArenaQuestion();
  }

  function renderStageFeedback(s, item) {
    const isOk = !s.timedOut && s.selectedIndex === item.correctIndex;
    const msg = isOk
      ? `Chính xác · +${s.lastGained} PTS`
      : `${s.timedOut ? "Hết thời gian" : "Chưa chính xác"} · Đáp án đúng: ${LETTERS[item.correctIndex]}. ${escapeHtml(item.options[item.correctIndex])}`;

    return `
      <div class="stage-feedback-bar ${isOk ? "ok" : "err"}">
        <div class="stage-feedback-msg">${msg}</div>
        <button type="button" class="btn btn-primary btn-sm" id="arena-next-btn" style="background:#ffffff; color:#18181b;">
          ${s.index + 1 >= s.items.length ? "Xem tổng kết →" : "Câu tiếp theo →"}
        </button>
      </div>
    `;
  }

  // --- 2A. Exam Setup View ---
  function renderExamSetupView() {
    const availableCount = QUESTIONS.filter((q) => examSetup.chapters.includes(q.chapter)).length;
    appRoot.innerHTML = `
      <section class="surface-card exam-setup-wrap">
        <span class="tag-pill">ĐỀ THI THỬ TIÊU CHUẨN</span>
        <h1 class="page-title" style="margin-top:12px;">Thiết lập phòng thi 45 phút</h1>
        <p style="margin:0; font-size:0.9rem; line-height:1.6; color:var(--text-muted);">
          Câu hỏi được bốc cân đối theo tỷ lệ từ các chương đã chọn, xáo trộn đáp án và tính điểm hệ 10 sau khi nộp bài.
        </p>

        <div class="setup-group">
          <span class="setup-label">1. Thời gian làm bài</span>
          <div class="chip-row">
            ${[30, 45, 60].map((m) => `
              <button type="button" class="choice-chip ${examSetup.minutes === m ? "active" : ""}" data-exam-min="${m}">
                ${m} phút${m === 45 ? " (Mặc định)" : ""}
              </button>
            `).join("")}
          </div>
        </div>

        <div class="setup-group">
          <span class="setup-label">2. Số lượng câu hỏi (khả dụng ${availableCount} câu)</span>
          <div class="chip-row">
            ${[30, 40, 45, 50, 60].map((c) => `
              <button type="button" class="choice-chip ${examSetup.questionCount === c ? "active" : ""}" data-exam-cnt="${c}">
                ${c} câu${c === 40 ? " (Chuẩn 45p)" : ""}
              </button>
            `).join("")}
          </div>
        </div>

        <div class="setup-group">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">
            <span class="setup-label" style="margin:0;">3. Phạm vi chương kiến thức</span>
            <button type="button" class="btn btn-ghost btn-sm" id="exam-all-chap-btn">Chọn tất cả</button>
          </div>
          <div class="chap-check-grid">
            ${CHAPTERS.map((ch) => {
              const cnt = QUESTIONS.filter((q) => q.chapter === ch.id).length;
              const checked = examSetup.chapters.includes(ch.id);
              return `
                <label class="chap-check-item">
                  <input type="checkbox" data-exam-chap="${ch.id}" ${checked ? "checked" : ""} />
                  <span>${ch.short} (${cnt} câu)</span>
                </label>
              `;
            }).join("")}
          </div>
        </div>

        <div style="margin-top:26px;">
          <button type="button" class="btn btn-primary" id="start-exam-btn" style="width:100%; padding:12px;">
            Bắt đầu thi thử (${Math.min(examSetup.questionCount, availableCount)} câu — ${examSetup.minutes} phút)
          </button>
        </div>
      </section>
    `;

    appRoot.querySelectorAll("[data-exam-min]").forEach((b) => {
      b.onclick = () => {
        examSetup.minutes = Number(b.dataset.examMin);
        render();
      };
    });
    appRoot.querySelectorAll("[data-exam-cnt]").forEach((b) => {
      b.onclick = () => {
        examSetup.questionCount = Number(b.dataset.examCnt);
        render();
      };
    });
    appRoot.querySelectorAll("[data-exam-chap]").forEach((cb) => {
      cb.onchange = () => {
        const cid = Number(cb.dataset.examChap);
        if (cb.checked) {
          if (!examSetup.chapters.includes(cid)) examSetup.chapters.push(cid);
        } else {
          examSetup.chapters = examSetup.chapters.filter((x) => x !== cid);
        }
        render();
      };
    });
    document.getElementById("exam-all-chap-btn").onclick = () => {
      examSetup.chapters = [1, 2, 3, 4, 5, 6];
      render();
    };
    document.getElementById("start-exam-btn").onclick = () => startExam();
  }

  // --- 2B. Active Calm Exam Room (03-exam-45m-room) ---
  function renderExamActiveView() {
    const ex = examSession;
    const idx = ex.currentIndex;
    const item = ex.items[idx];
    const q = item.source;
    const chosen = ex.answers[idx];
    const isFlagged = ex.flags[idx];
    const answeredCount = ex.answers.filter((a) => a !== null).length;

    appRoot.innerHTML = `
      <header class="exam-minimal-bar">
        <span class="exam-bar-title">Đề thi thử tiêu chuẩn · ${ex.items.length} câu</span>
        <button type="button" class="btn btn-ghost btn-sm" id="exam-cancel-btn">Thoát phòng thi</button>
      </header>

      <div class="exam-workspace">
        <section class="exam-main-pane">
          <div class="exam-pane-top">
            <div class="exam-q-meta">
              <span class="mono" style="font-weight:600; font-size:0.9rem;">Câu ${idx + 1} / ${ex.items.length}</span>
              <span class="tag-pill">Chương ${q.chapter}</span>
            </div>
            <button type="button" class="flag-btn ${isFlagged ? "flagged" : ""}" id="exam-flag-btn">
              ${ICON_FLAG}
              <span>${isFlagged ? "Đã gắn cờ" : "Đặt cờ xem lại"}</span>
            </button>
          </div>

          <h1 class="exam-question-heading">${escapeHtml(q.question)}</h1>

          <div class="exam-options-list" role="radiogroup" aria-label="Các phương án trả lời">
            ${item.options.map((opt, optIdx) => `
              <button type="button" class="exam-opt-row ${chosen === optIdx ? "selected" : ""}" data-exam-opt="${optIdx}" aria-checked="${chosen === optIdx}">
                <span class="exam-opt-left">
                  <span class="exam-opt-letter">${LETTERS[optIdx]}</span>
                  <span style="font-size:0.95rem; line-height:1.45;">${escapeHtml(opt)}</span>
                </span>
                <span class="exam-opt-radio"><span class="exam-opt-radio-dot"></span></span>
              </button>
            `).join("")}
          </div>

          <div class="exam-pane-bottom">
            <button type="button" class="btn btn-outline btn-sm" id="exam-prev-btn" ${idx === 0 ? "disabled" : ""}>← Câu trước</button>
            <span class="mono" style="font-size:0.75rem; color:var(--text-muted);">Phím 1–4 chọn · Mũi tên chuyển câu</span>
            <button type="button" class="btn btn-outline btn-sm" id="exam-next-btn" ${idx === ex.items.length - 1 ? "disabled" : ""}>Câu tiếp →</button>
          </div>
        </section>

        <aside class="exam-control-sidebar">
          <div class="exam-timer-block">
            <div class="exam-timer-clock ${ex.remainingSeconds <= 300 && ex.remainingSeconds > 60 ? "warn" : ""} ${ex.remainingSeconds <= 60 ? "danger" : ""}" id="exam-timer-clock">
              ${formatMMSS(ex.remainingSeconds)}
            </div>
            <p class="exam-timer-sub">Thời gian còn lại</p>
          </div>

          <div class="exam-status-line">
            Đã trả lời ${answeredCount}/${ex.items.length} · Gắn cờ ${ex.flags.filter(Boolean).length}
          </div>

          <div class="exam-jump-grid">
            ${ex.items.map((_, i) => `
              <button type="button" class="jump-btn ${ex.answers[i] !== null ? "answered" : ""} ${i === idx ? "current" : ""} ${ex.flags[i] ? "flagged" : ""}" data-jump-q="${i}">
                ${i + 1}
              </button>
            `).join("")}
          </div>

          <button type="button" class="btn btn-primary" id="exam-submit-btn" style="width:100%;">Nộp bài chấm điểm</button>
        </aside>
      </div>
    `;

    appRoot.querySelectorAll("[data-exam-opt]").forEach((btn) => {
      btn.onclick = () => {
        playTone("click");
        ex.answers[idx] = Number(btn.dataset.examOpt);
        render();
      };
    });
    document.getElementById("exam-flag-btn").onclick = () => {
      ex.flags[idx] = !ex.flags[idx];
      render();
    };
    document.getElementById("exam-prev-btn").onclick = () => {
      if (ex.currentIndex > 0) {
        ex.currentIndex -= 1;
        render();
      }
    };
    document.getElementById("exam-next-btn").onclick = () => {
      if (ex.currentIndex < ex.items.length - 1) {
        ex.currentIndex += 1;
        render();
      }
    };
    appRoot.querySelectorAll("[data-jump-q]").forEach((btn) => {
      btn.onclick = () => {
        ex.currentIndex = Number(btn.dataset.jumpQ);
        render();
      };
    });
    document.getElementById("exam-submit-btn").onclick = () => submitExam(false);
    document.getElementById("exam-cancel-btn").onclick = () => {
      if (window.confirm("Bạn muốn thoát phòng thi thử hiện tại?")) {
        clearExamTimer();
        examSession = null;
        render();
      }
    };
  }

  // --- 2C. Exam Results View ---
  function renderExamResultView() {
    const ex = examSession;
    let correct = 0;
    const chapStats = {};
    const wrongSources = [];

    ex.items.forEach((item, idx) => {
      const ch = item.source.chapter;
      if (!chapStats[ch]) chapStats[ch] = { total: 0, ok: 0 };
      chapStats[ch].total += 1;
      if (ex.answers[idx] === item.correctIndex) {
        correct += 1;
        chapStats[ch].ok += 1;
      } else {
        wrongSources.push(item.source);
      }
    });

    const score10 = ((correct / ex.items.length) * 10).toFixed(2);
    const rankLabel =
      score10 >= 9 ? "Xuất sắc" : score10 >= 8 ? "Giỏi" : score10 >= 6.5 ? "Khá" : score10 >= 5 ? "Trung bình" : "Cần ôn thêm";

    const filtered = ex.items
      .map((item, idx) => ({ item, idx, chosen: ex.answers[idx] }))
      .filter(({ item, chosen }) => {
        if (ex.reviewFilter === "wrong") return chosen !== null && chosen !== item.correctIndex;
        if (ex.reviewFilter === "right") return chosen === item.correctIndex;
        if (ex.reviewFilter === "skip") return chosen === null;
        return true;
      });

    appRoot.innerHTML = `
      <section class="surface-card result-card">
        <div class="result-score-head">
          <div>
            <div class="mono" style="font-size:0.78rem; color:var(--text-muted); margin-bottom:4px;">KẾT QUẢ THI THỬ · XẾP LOẠI ${rankLabel.toUpperCase()}</div>
            <h1 class="page-title" style="margin:0;">Đúng ${correct} / ${ex.items.length} câu</h1>
            <p class="mono" style="margin:6px 0 0; font-size:0.82rem; color:var(--text-muted);">
              Thời gian làm bài: ${formatMMSS(ex.durationUsedSec)} / ${formatMMSS(ex.totalSeconds)}
            </p>
          </div>
          <div class="result-score-big">${score10} / 10</div>
        </div>

        <h2 style="font-size:0.95rem; margin:0 0 12px;">Phân tích theo chương</h2>
        <div style="margin-bottom:24px;">
          ${Object.keys(chapStats)
            .sort((a, b) => Number(a) - Number(b))
            .map((ch) => {
              const st = chapStats[ch];
              const pct = Math.round((st.ok / st.total) * 100);
              return `
                <div class="breakdown-item">
                  <div class="breakdown-meta">
                    <span>Chương ${ch}</span>
                    <span class="mono">${st.ok}/${st.total} (${pct}%)</span>
                  </div>
                  <div class="progress-track thin"><div class="progress-fill" style="width:${pct}%"></div></div>
                </div>
              `;
            })
            .join("")}
        </div>

        <div style="display:flex; flex-wrap:wrap; gap:10px; margin-bottom:28px;">
          ${wrongSources.length > 0 ? `<button type="button" class="btn btn-primary" id="exam-practice-wrong">Luyện ${wrongSources.length} câu sai kiểu Kahoot</button>` : ""}
          <button type="button" class="btn btn-outline" id="exam-new-btn">Tạo đề thi mới</button>
        </div>

        <div class="filter-tabs-bar" style="margin-top:0;">
          ${[
            ["all", "Tất cả"],
            ["wrong", "Làm sai"],
            ["skip", "Chưa làm"],
            ["right", "Làm đúng"],
          ].map(([k, lbl]) => `
            <button type="button" class="filter-tab-btn ${ex.reviewFilter === k ? "active" : ""}" data-rev-filter="${k}">${lbl}</button>
          `).join("")}
        </div>

        <div>
          ${filtered.length === 0 ? `<p style="color:var(--text-muted); font-size:0.9rem;">Không có câu nào trong mục lọc này.</p>` : ""}
          ${filtered.map(({ item, idx, chosen }) => {
            const isOk = chosen === item.correctIndex;
            const statusCls = chosen === null ? "skip" : isOk ? "ok" : "err";
            const statusLabel = chosen === null ? "Chưa chọn" : isOk ? "Đúng" : "Sai";
            return `
              <div class="review-card ${statusCls}">
                <div class="mono" style="display:flex; justify-content:space-between; font-size:0.76rem; color:var(--text-muted); margin-bottom:8px;">
                  <span>Câu ${idx + 1} · Chương ${item.source.chapter}</span>
                  <span>${statusLabel}</span>
                </div>
                <div style="font-weight:600; font-size:0.96rem; line-height:1.5; margin-bottom:8px;">${escapeHtml(item.source.question)}</div>
                ${item.options.map((opt, oIdx) => {
                  let cls = "review-opt";
                  if (oIdx === item.correctIndex) cls += " right";
                  else if (oIdx === chosen) cls += " wrong";
                  return `<div class="${cls}"><span class="mono">${LETTERS[oIdx]}.</span> ${escapeHtml(opt)}</div>`;
                }).join("")}
              </div>
            `;
          }).join("")}
        </div>
      </section>
    `;

    const pWrong = document.getElementById("exam-practice-wrong");
    if (pWrong) {
      pWrong.onclick = () => startArena("Ôn câu sai từ đề thi", wrongSources);
    }
    document.getElementById("exam-new-btn").onclick = () => {
      examSession = null;
      render();
    };
    appRoot.querySelectorAll("[data-rev-filter]").forEach((b) => {
      b.onclick = () => {
        ex.reviewFilter = b.dataset.revFilter;
        render();
      };
    });
  }

  // --- 3. Editorial Master–Detail Essay View (04-essay-editorial) ---
  function renderEssayView() {
    const activeEssay = ESSAYS_CORE.find((e) => e.id === selectedEssayId) || ESSAYS_CORE[0];
    const activeOutline = ESSAY_OUTLINE.find((o) => o.chapter === selectedOutlineChapter) || ESSAY_OUTLINE[0];

    appRoot.innerHTML = `
      <div class="essay-workspace">
        <aside class="essay-sidebar">
          <div class="segmented-toggle" role="tablist">
            <button type="button" class="seg-btn ${essaySubTab === "core" ? "active" : ""}" id="seg-core">6 Câu trọng tâm</button>
            <button type="button" class="seg-btn ${essaySubTab === "outline" ? "active" : ""}" id="seg-outline">Đề cương Ch.2–5</button>
          </div>

          ${essaySubTab === "core"
            ? `
              <div class="essay-index-list">
                ${ESSAYS_CORE.map((e) => {
                  const st = state.essayStatus[e.id] || "todo";
                  return `
                    <button type="button" class="essay-index-item ${e.id === activeEssay.id ? "active" : ""}" data-select-essay="${e.id}">
                      <span class="essay-idx-num">${pad2(e.number)}</span>
                      <span class="essay-idx-title">${escapeHtml(e.shortTitle || e.question)}</span>
                      <span class="status-dot ${st}" title="${st === "done" ? "Đã thuộc" : st === "learning" ? "Đang ôn" : "Chưa học"}"></span>
                    </button>
                  `;
                }).join("")}
              </div>
              <button type="button" class="btn btn-outline btn-sm" id="random-essay-btn" style="width:100%;">Bốc ngẫu nhiên 1 câu</button>
            `
            : `
              <div class="essay-index-list">
                ${ESSAY_OUTLINE.map((ch) => `
                  <button type="button" class="essay-index-item ${ch.chapter === activeOutline.chapter ? "active" : ""}" data-select-outline="${ch.chapter}">
                    <span class="essay-idx-num">${pad2(ch.chapter)}</span>
                    <span class="essay-idx-title">${escapeHtml(ch.shortTitle || ch.title)}</span>
                  </button>
                `).join("")}
              </div>
            `}
        </aside>

        <section class="essay-detail-pane">
          ${essaySubTab === "core" ? renderCoreEssayDetail(activeEssay) : renderOutlineDetail(activeOutline)}
        </section>
      </div>
    `;

    document.getElementById("seg-core").onclick = () => {
      essaySubTab = "core";
      render();
    };
    document.getElementById("seg-outline").onclick = () => {
      essaySubTab = "outline";
      render();
    };

    if (essaySubTab === "core") {
      appRoot.querySelectorAll("[data-select-essay]").forEach((btn) => {
        btn.onclick = () => {
          selectedEssayId = btn.dataset.selectEssay;
          essayAnswerHidden = false;
          render();
        };
      });
      document.getElementById("random-essay-btn").onclick = () => {
        const pick = ESSAYS_CORE[Math.floor(Math.random() * ESSAYS_CORE.length)];
        selectedEssayId = pick.id;
        essayDraftOpen = true;
        essayAnswerHidden = true;
        render();
        showToast(`Đã bốc Câu ${pad2(pick.number)}. Hãy nháp ý chính trước khi đối chiếu.`);
      };

      appRoot.querySelectorAll("[data-set-essay-status]").forEach((btn) => {
        btn.onclick = () => {
          state.essayStatus[activeEssay.id] = btn.dataset.setEssayStatus;
          saveState();
          render();
        };
      });
      document.getElementById("toggle-draft-btn").onclick = () => {
        essayDraftOpen = !essayDraftOpen;
        render();
      };
      const toggleAnsBtn = document.getElementById("toggle-essay-answer-btn");
      if (toggleAnsBtn) {
        toggleAnsBtn.onclick = () => {
          essayAnswerHidden = !essayAnswerHidden;
          render();
        };
      }
      const draftTa = document.getElementById("active-essay-draft");
      if (draftTa) {
        draftTa.oninput = () => {
          state.essayDrafts[activeEssay.id] = draftTa.value;
          saveState();
        };
      }
      appRoot.querySelectorAll("[data-essay-kw]").forEach((cb) => {
        cb.onchange = () => {
          const kidx = Number(cb.dataset.essayKw);
          const set = new Set(state.essayChecks[activeEssay.id] || []);
          if (cb.checked) set.add(kidx);
          else set.delete(kidx);
          state.essayChecks[activeEssay.id] = Array.from(set);
          saveState();
          const cntEl = document.getElementById("active-checklist-count");
          if (cntEl) cntEl.textContent = `${set.size}/${activeEssay.keywords.length}`;
        };
      });
    } else {
      appRoot.querySelectorAll("[data-select-outline]").forEach((btn) => {
        btn.onclick = () => {
          selectedOutlineChapter = Number(btn.dataset.selectOutline);
          render();
        };
      });
    }
  }

  function renderCoreEssayDetail(e) {
    const status = state.essayStatus[e.id] || "todo";
    const draft = state.essayDrafts[e.id] || "";
    const checked = new Set(state.essayChecks[e.id] || []);

    return `
      <div class="essay-meta">Câu ${pad2(e.number)} · ${escapeHtml(e.chapterLabel)}</div>
      <h1 class="essay-heading">${escapeHtml(e.question)}</h1>

      <div class="essay-action-row">
        <div class="status-pill-group" role="group" aria-label="Trạng thái học">
          <button type="button" class="status-pill-btn ${status === "todo" ? "active" : ""}" data-set-essay-status="todo">Chưa học</button>
          <button type="button" class="status-pill-btn ${status === "learning" ? "active" : ""}" data-set-essay-status="learning">Đang ôn</button>
          <button type="button" class="status-pill-btn ${status === "done" ? "active" : ""}" data-set-essay-status="done">Đã thuộc</button>
        </div>

        <div style="display:flex; gap:8px; flex-wrap:wrap;">
          <button type="button" class="btn btn-outline btn-sm" id="toggle-draft-btn">
            ${essayDraftOpen ? "Ẩn khung tự nháp" : "Mở khung tự nháp ý chính"}
          </button>
          <button type="button" class="btn btn-ghost btn-sm" id="toggle-essay-answer-btn">
            ${essayAnswerHidden ? "Hiện dàn ý đối chiếu" : "Ẩn dàn ý để tự nhớ"}
          </button>
        </div>
      </div>

      ${essayDraftOpen ? `
        <textarea class="essay-draft-area" id="active-essay-draft" placeholder="Ghi nhanh các luận điểm chính bạn nhớ được trước khi đối chiếu đáp án...">${escapeHtml(draft)}</textarea>
      ` : ""}

      <hr class="essay-divider" />

      ${essayAnswerHidden
        ? `<p style="color:var(--text-muted); font-size:0.9rem;">Dàn ý đang tạm ẩn để bạn tự kiểm tra trí nhớ. Nhấn <strong>Hiện dàn ý đối chiếu</strong> khi sẵn sàng.</p>`
        : `
          <div class="essay-body">
            <div class="checklist-box">
              <h2 class="checklist-title">Checklist ý cốt lõi (<span class="mono" id="active-checklist-count">${checked.size}/${e.keywords.length}</span>)</h2>
              <div class="checklist-grid">
                ${e.keywords.map((kw, ki) => `
                  <label class="checklist-item">
                    <input type="checkbox" data-essay-kw="${ki}" ${checked.has(ki) ? "checked" : ""} />
                    <span>${escapeHtml(kw)}</span>
                  </label>
                `).join("")}
              </div>
            </div>

            ${e.quotes.map((qt) => `<blockquote class="editorial-quote">"${escapeHtml(qt)}"</blockquote>`).join("")}

            ${e.sections.map((sec) => `
              <div class="essay-sec">
                <h3>${escapeHtml(sec.title)}</h3>
                <ul>
                  ${sec.points.map((pt) => `<li>${escapeHtml(pt)}</li>`).join("")}
                </ul>
              </div>
            `).join("")}
          </div>
        `}
    `;
  }

  function renderOutlineDetail(ch) {
    return `
      <div class="essay-meta">ĐỀ CƯƠNG ÔN TẬP · CHƯƠNG ${ch.chapter}</div>
      <h1 class="essay-heading">${escapeHtml(ch.title)}</h1>
      <hr class="essay-divider" />
      <div class="essay-body">
        ${ch.blocks.map((b) => `
          <div class="essay-sec">
            <h3>${escapeHtml(b.heading)}</h3>
            <ul>
              ${b.items.map((it) => `<li>${escapeHtml(it)}</li>`).join("")}
            </ul>
          </div>
        `).join("")}
      </div>
    `;
  }

  // --- 4. Question Bank Lookup (300 câu) ---
  function getFilteredBankQuestions() {
    const qNorm = stripAccents(bankSearch.trim());
    const wrongSet = new Set(state.wrongIds);
    const bmSet = new Set(state.bookmarks);

    return QUESTIONS.filter((q) => {
      if (bankChapterFilter === "wrong" && !wrongSet.has(q.id)) return false;
      else if (bankChapterFilter === "bookmark" && !bmSet.has(q.id)) return false;
      else if (!["all", "wrong", "bookmark"].includes(bankChapterFilter) && q.chapter !== Number(bankChapterFilter)) return false;

      if (!qNorm) return true;
      const hay = stripAccents(q.question + " " + q.options.join(" "));
      return hay.includes(qNorm);
    });
  }

  function renderBankListHtml(list) {
    const bmSet = new Set(state.bookmarks);
    if (!list.length) {
      return `<div class="surface-card" style="padding:28px; text-align:center; color:var(--text-muted);">Không tìm thấy câu hỏi phù hợp.</div>`;
    }
    return list.map((q) => `
      <article class="surface-card bank-item">
        <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; margin-bottom:10px;">
          <div style="display:flex; gap:8px; align-items:center;">
            <span class="tag-pill">Chương ${q.chapter}</span>
            <span class="mono" style="font-size:0.78rem; color:var(--text-muted);">Câu ${q.number} (#${q.globalIndex})</span>
          </div>
          <button type="button" class="btn btn-outline btn-sm" data-bank-bm="${q.id}">
            ${bmSet.has(q.id) ? "Đã lưu" : "Lưu câu"}
          </button>
        </div>
        <div style="font-weight:600; font-size:0.96rem; line-height:1.5;">${escapeHtml(q.question)}</div>
        <div class="bank-opts-grid">
          ${q.options.map((opt, idx) => `
            <div class="bank-opt ${bankShowAnswers && idx === q.correctIndex ? "answer-visible" : ""}">
              <span class="mono">${LETTERS[idx]}.</span> ${escapeHtml(opt)}
            </div>
          `).join("")}
        </div>
      </article>
    `).join("");
  }

  function bindBankListEvents() {
    appRoot.querySelectorAll("[data-bank-bm]").forEach((b) => {
      b.onclick = () => {
        toggleBookmark(b.dataset.bankBm);
        render();
      };
    });
  }

  function renderBankView() {
    const wrongSet = new Set(state.wrongIds);
    const bmSet = new Set(state.bookmarks);
    const list = getFilteredBankQuestions();

    appRoot.innerHTML = `
      <section class="surface-card bank-header-card">
        <div class="bank-search-row">
          <input type="search" class="bank-search-input" id="bank-search-input" value="${escapeHtml(bankSearch)}" placeholder="Tìm nhanh trong 300 câu (gõ không dấu vẫn tìm được, VD: giac noi xam)..." />
          <button type="button" class="btn btn-outline btn-sm" id="bank-toggle-ans">
            ${bankShowAnswers ? "Ẩn đáp án đúng" : "Hiện đáp án đúng"}
          </button>
        </div>
        <div class="chip-row">
          <button type="button" class="choice-chip ${bankChapterFilter === "all" ? "active" : ""}" data-bf="all">Tất cả (300)</button>
          ${CHAPTERS.map((c) => {
            const cnt = QUESTIONS.filter((q) => q.chapter === c.id).length;
            return `<button type="button" class="choice-chip ${bankChapterFilter === String(c.id) ? "active" : ""}" data-bf="${c.id}">${c.short} (${cnt})</button>`;
          }).join("")}
          <button type="button" class="choice-chip ${bankChapterFilter === "wrong" ? "active" : ""}" data-bf="wrong">Hay sai (${wrongSet.size})</button>
          <button type="button" class="choice-chip ${bankChapterFilter === "bookmark" ? "active" : ""}" data-bf="bookmark">Đã lưu (${bmSet.size})</button>
        </div>
        <div id="bank-result-count" class="mono" style="margin-top:12px; font-size:0.78rem; color:var(--text-muted);">
          Hiển thị ${list.length} câu hỏi
        </div>
      </section>

      <div id="bank-list-container">
        ${renderBankListHtml(list)}
      </div>
    `;

    const sInput = document.getElementById("bank-search-input");
    sInput.oninput = () => {
      bankSearch = sInput.value;
      const filtered = getFilteredBankQuestions();
      const countEl = document.getElementById("bank-result-count");
      const listEl = document.getElementById("bank-list-container");
      if (countEl) countEl.textContent = `Hiển thị ${filtered.length} câu hỏi`;
      if (listEl) listEl.innerHTML = renderBankListHtml(filtered);
      bindBankListEvents();
    };
    document.getElementById("bank-toggle-ans").onclick = () => {
      bankShowAnswers = !bankShowAnswers;
      render();
    };
    appRoot.querySelectorAll("[data-bf]").forEach((b) => {
      b.onclick = () => {
        bankChapterFilter = b.dataset.bf;
        render();
      };
    });
    bindBankListEvents();
  }

  // ========================================================================
  // Global Chrome Bindings & Keyboard Shortcuts
  // ========================================================================
  document.querySelectorAll(".tab-link").forEach((btn) => {
    btn.onclick = () => switchTab(btn.dataset.tab);
  });

  document.getElementById("brand-home-btn").onclick = () => {
    arenaSession = null;
    switchTab("practice");
  };

  document.getElementById("sound-toggle-btn").onclick = () => {
    state.sound = !state.sound;
    saveState();
    showToast(state.sound ? "Đã bật âm thanh" : "Đã tắt âm thanh");
  };

  const globalSettingsBtn = document.getElementById("global-settings-btn");
  const globalPopover = document.getElementById("global-settings-popover");
  globalSettingsBtn.onclick = (e) => {
    e.stopPropagation();
    const isHidden = globalPopover.classList.toggle("hidden");
    globalSettingsBtn.setAttribute("aria-expanded", String(!isHidden));
  };
  globalPopover.onclick = (e) => e.stopPropagation();

  document.getElementById("g-pref-shuffle-q").onchange = (e) => {
    state.prefs.shuffleQ = e.target.checked;
    saveState();
  };
  document.getElementById("g-pref-shuffle-opts").onchange = (e) => {
    state.prefs.shuffleOpts = e.target.checked;
    saveState();
  };
  document.getElementById("g-pref-auto-next").onchange = (e) => {
    state.prefs.autoAdvanceCorrect = e.target.checked;
    saveState();
  };
  document.getElementById("g-pref-speed-timer").onchange = (e) => {
    state.prefs.speedTimerSec = Number(e.target.value);
    saveState();
  };
  document.getElementById("g-pref-dark-mode").onchange = (e) => {
    state.theme = e.target.checked ? "dark" : "light";
    saveState();
  };

  document.addEventListener("click", () => {
    if (!globalPopover.classList.contains("hidden")) {
      globalPopover.classList.add("hidden");
      globalSettingsBtn.setAttribute("aria-expanded", "false");
    }
    if (stageSettingsOpen) {
      stageSettingsOpen = false;
      const sp = document.getElementById("stage-settings-popover");
      if (sp) sp.classList.add("hidden");
    }
  });

  document.addEventListener("keydown", (e) => {
    if (["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement?.tagName)) return;

    const key = e.key.toLowerCase();
    const keyMap = { "1": 0, a: 0, "2": 1, b: 1, "3": 2, c: 2, "4": 3, d: 3 };

    if (currentTab === "practice" && arenaSession && !arenaSession.finished) {
      if (key in keyMap && !arenaSession.answered) {
        const item = arenaSession.items[arenaSession.index];
        if (keyMap[key] < item.options.length) handleArenaAnswer(keyMap[key], false);
      } else if ((e.key === "Enter" || e.key === " ") && arenaSession.answered) {
        e.preventDefault();
        nextArenaQuestion();
      } else if (e.key === "Escape") {
        clearArenaTimers();
        arenaSession = null;
        stageSettingsOpen = false;
        render();
      }
    } else if (currentTab === "exam" && examSession && !examSession.submitted) {
      if (key in keyMap) {
        const item = examSession.items[examSession.currentIndex];
        if (keyMap[key] < item.options.length) {
          playTone("click");
          examSession.answers[examSession.currentIndex] = keyMap[key];
          render();
        }
      } else if (e.key === "ArrowLeft" && examSession.currentIndex > 0) {
        examSession.currentIndex -= 1;
        render();
      } else if (e.key === "ArrowRight" && examSession.currentIndex < examSession.items.length - 1) {
        examSession.currentIndex += 1;
        render();
      } else if (key === "f") {
        examSession.flags[examSession.currentIndex] = !examSession.flags[examSession.currentIndex];
        render();
      }
    }
  });

  syncChromeControls();
  render();
})();
