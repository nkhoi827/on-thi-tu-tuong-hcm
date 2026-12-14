/* ==========================================================================
   TTHCM! Arena — Interactive Logic (Kahoot Practice, 45m Exam, Essay, Bank)
   ========================================================================== */
(function () {
  "use strict";

  const QUESTIONS = window.TTHCM_QUESTIONS || [];
  const CHAPTERS = window.TTHCM_CHAPTERS || [];
  const ESSAYS_CORE = window.TTHCM_ESSAYS_CORE || [];
  const ESSAY_OUTLINE = window.TTHCM_ESSAY_OUTLINE || [];

  const STORAGE_KEY = "tthcm_arena_state_v1";

  const TILE_SHAPES = [
    // Triangle (A)
    `<svg viewBox="0 0 24 24" aria-hidden="true"><polygon points="12,3 22,20 2,20"/></svg>`,
    // Diamond (B)
    `<svg viewBox="0 0 24 24" aria-hidden="true"><polygon points="12,2 22,12 12,22 2,12"/></svg>`,
    // Circle (C)
    `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/></svg>`,
    // Square (D)
    `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="2"/></svg>`,
  ];
  const LETTERS = ["A", "B", "C", "D"];

  // Persistent State
  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          theme: parsed.theme || "kahoot",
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
      theme: "kahoot",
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
    updateHeaderStats();
  }

  // Runtime Navigation & Session State
  let currentTab = "practice"; // 'practice' | 'exam' | 'essay' | 'bank'
  let arenaSession = null;
  let examSession = null;
  let essaySubTab = "core"; // 'core' | 'outline'
  let essayRevealMap = {};
  let bankSearch = "";
  let bankChapterFilter = "all"; // 'all' | '1'..'6' | 'wrong' | 'bookmark'
  let bankShowAnswers = true;

  // Exam setup defaults (45 minutes by default per requirement)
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
  // Utilities: Vietnamese normalization, Shuffle, Sound FX, Confetti, Toast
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

  // Prepare question instance with optional option shuffling while keeping catch-all at last slot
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

  function showToast(msg) {
    const box = document.getElementById("toast-container");
    if (!box) return;
    const el = document.createElement("div");
    el.className = "toast";
    el.textContent = msg;
    box.appendChild(el);
    setTimeout(() => el.remove(), 2600);
  }

  // Web Audio Synthesizer (zero external assets)
  function playTone(type) {
    if (!state.sound) return;
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      if (!audioCtx) audioCtx = new Ctx();
      if (audioCtx.state === "suspended") audioCtx.resume();
      const now = audioCtx.currentTime;

      const beep = (freq, start, dur, wave = "triangle", vol = 0.12) => {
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
        beep(540, now, 0.06, "sine", 0.07);
      } else if (type === "correct") {
        beep(523.25, now, 0.11, "triangle", 0.13);
        beep(659.25, now + 0.08, 0.12, "triangle", 0.13);
        beep(783.99, now + 0.16, 0.22, "triangle", 0.14);
      } else if (type === "wrong") {
        beep(240, now, 0.14, "sawtooth", 0.09);
        beep(185, now + 0.12, 0.22, "sawtooth", 0.09);
      } else if (type === "fanfare") {
        [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
          beep(f, now + idx * 0.09, 0.24, "triangle", 0.13);
        });
      }
    } catch (_) {
      /* audio blocked */
    }
  }

  // Confetti burst
  function launchConfetti() {
    const canvas = document.getElementById("confetti-canvas");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    const colors = ["#E21B3C", "#1368CE", "#FFC800", "#26890C", "#FFFFFF", "#FF66B3"];
    const pieces = Array.from({ length: 90 }, () => ({
      x: Math.random() * canvas.width,
      y: -20 - Math.random() * 140,
      w: 8 + Math.random() * 6,
      h: 5 + Math.random() * 5,
      vy: 3 + Math.random() * 4.5,
      vx: (Math.random() - 0.5) * 4,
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
      if (frame < 130) {
        requestAnimationFrame(tick);
      } else {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
      }
    }
    requestAnimationFrame(tick);
  }

  // ========================================================================
  // Record Answer Mastery & Bookmarks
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
      showToast("⭐ Đã lưu vào danh sách câu hỏi khó");
    }
    state.bookmarks = Array.from(set);
    saveState();
  }

  // ========================================================================
  // Header Controls & Timers Cleanup
  // ========================================================================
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

  function updateHeaderStats() {
    const streakEl = document.getElementById("hdr-streak");
    const scoreEl = document.getElementById("hdr-score");
    const soundBtn = document.getElementById("sound-toggle-btn");
    const themeBtn = document.getElementById("theme-toggle-btn");

    if (streakEl) streakEl.textContent = state.streak;
    if (scoreEl) scoreEl.textContent = state.totalScore.toLocaleString("vi-VN");
    if (soundBtn) soundBtn.textContent = state.sound ? "🔊" : "🔇";
    if (themeBtn) themeBtn.textContent = state.theme === "kahoot" ? "🌙" : "☀️";
    document.documentElement.setAttribute("data-theme", state.theme);
  }

  function switchTab(tab) {
    clearArenaTimers();
    if (tab !== "exam") {
      // Keep examSession paused or clear? If active exam isn't submitted, keep it in memory when switching back or confirm
    }
    currentTab = tab;
    document.querySelectorAll(".nav-pill").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.tab === tab);
    });
    render();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  // ========================================================================
  // Arena Gameplay (Kahoot Practice Mode)
  // ========================================================================
  function startArena(title, rawQuestions) {
    clearArenaTimers();
    if (!rawQuestions.length) {
      showToast("Chưa có câu hỏi nào trong mục này!");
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
      wrongSources: [],
      finished: false,
      timeLeft: state.prefs.speedTimerSec || 0,
      questionStartMs: Date.now(),
    };
    currentTab = "practice";
    document.querySelectorAll(".nav-pill").forEach((b) => b.classList.toggle("active", b.dataset.tab === "practice"));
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
      const fill = document.getElementById("arena-speed-fill");
      const lbl = document.getElementById("arena-speed-label");
      if (fill) fill.style.width = `${(arenaSession.timeLeft / limit) * 100}%`;
      if (lbl) lbl.textContent = `⏱️ ${Math.ceil(arenaSession.timeLeft)}s`;

      if (arenaSession.timeLeft <= 0) {
        clearArenaTimers();
        handleArenaAnswer(-1, true);
      }
    }, 200);
  }

  function handleArenaAnswer(optIdx, isTimeout = false) {
    if (!arenaSession || arenaSession.answered || arenaSession.finished) return;
    clearArenaTimers();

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
        autoAdvanceHandle = setTimeout(() => nextArenaQuestion(), 1100);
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

    // Proportional allocation across selected chapters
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
      showToast("Vui lòng chọn ít nhất 1 chương để tạo đề!");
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
      startedAt: Date.now(),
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
      const boxEl = document.getElementById("exam-timer-box");
      if (clockEl) clockEl.textContent = formatMMSS(examSession.remainingSeconds);
      if (boxEl) {
        boxEl.classList.toggle("warn", examSession.remainingSeconds <= 300 && examSession.remainingSeconds > 60);
        boxEl.classList.toggle("danger", examSession.remainingSeconds <= 60);
      }
      if (examSession.remainingSeconds <= 0) {
        submitExam(true);
      }
    }, 1000);

    render();
  }

  function submitExam(auto = false) {
    if (!examSession || examSession.submitted) return;
    if (!auto) {
      const unanswered = examSession.answers.filter((a) => a === null).length;
      if (unanswered > 0) {
        const ok = window.confirm(`Bạn còn ${unanswered} câu chưa chọn đáp án. Bạn có chắc chắn muốn nộp bài ngay không?`);
        if (!ok) return;
      }
    }
    clearExamTimer();
    examSession.submitted = true;
    examSession.durationUsedSec = examSession.totalSeconds - Math.max(0, examSession.remainingSeconds);

    let correct = 0;
    examSession.items.forEach((item, idx) => {
      const chosen = examSession.answers[idx];
      const ok = chosen === item.correctIndex;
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
  // Render Views
  // ========================================================================
  function render() {
    if (currentTab === "practice") {
      if (arenaSession) {
        renderArenaView();
      } else {
        renderLobbyView();
      }
    } else if (currentTab === "exam") {
      if (!examSession) {
        renderExamSetupView();
      } else if (!examSession.submitted) {
        renderExamActiveView();
      } else {
        renderExamResultView();
      }
    } else if (currentTab === "essay") {
      renderEssayView();
    } else if (currentTab === "bank") {
      renderBankView();
    }
  }

  // --- 1A. Lobby View ---
  function renderLobbyView() {
    const masteredSet = new Set(state.masteredIds);
    const totalMastered = QUESTIONS.filter((q) => masteredSet.has(q.id)).length;
    const wrongCount = state.wrongIds.length;
    const bookmarkCount = state.bookmarks.length;

    appRoot.innerHTML = `
      <section class="hero-banner">
        <div>
          <span class="hero-badge">⚡ 300 Câu Trắc Nghiệm + 6 Câu Tự Luận Chuẩn Giáo Trình</span>
          <h1 class="hero-title">Chinh phục môn Tư Tưởng Hồ Chí Minh kiểu Kahoot!</h1>
          <p class="hero-desc">
            Ôn tập tương tác từng chương với hiệu ứng sân khấu Kahoot, đếm chuỗi Streak ăn điểm, tự động gom câu hay sai, luyện Tự luận kèm dàn ý và Thi thử 45 phút sát đề thi thật.
          </p>
          <div class="hero-cta-row">
            <button type="button" class="btn btn-gold" id="hero-exam-btn">⏱️ Thi Thử 45 Phút Ngay</button>
            <button type="button" class="btn btn-green" id="hero-quick15-btn">🎲 Kahoot Nhanh 15 Câu</button>
            <button type="button" class="btn btn-ghost" id="hero-essay-btn">📝 Ôn 6 Câu Tự Luận</button>
          </div>
        </div>
        <div class="hero-stats-box">
          <div class="mini-stat">
            <span class="mini-stat-val">${totalMastered}/300</span>
            <span class="mini-stat-lbl">Câu đã chinh phục</span>
          </div>
          <div class="mini-stat">
            <span class="mini-stat-val">${state.bestStreak}</span>
            <span class="mini-stat-lbl">Kỷ lục Streak</span>
          </div>
          <div class="mini-stat">
            <span class="mini-stat-val">${wrongCount}</span>
            <span class="mini-stat-lbl">Câu hay sai</span>
          </div>
          <div class="mini-stat">
            <span class="mini-stat-val">${bookmarkCount}</span>
            <span class="mini-stat-lbl">Câu đã lưu ⭐</span>
          </div>
        </div>
      </section>

      <div class="section-header">
        <h2>⚡ Bộ Đề Thông Minh</h2>
      </div>
      <div class="smart-decks-grid">
        <div class="smart-deck-card">
          <div class="smart-deck-info">
            <h3>🔥 Ôn Lại Câu Hay Sai (${wrongCount})</h3>
            <p>Tự động thu thập câu bạn trả lời nhầm (trả lời đúng 2 lần sẽ tốt nghiệp).</p>
          </div>
          <button type="button" class="btn btn-danger btn-sm" id="play-wrong-deck" ${wrongCount === 0 ? "disabled" : ""}>Chơi</button>
        </div>
        <div class="smart-deck-card">
          <div class="smart-deck-info">
            <h3>⭐ Câu Đã Đánh Dấu (${bookmarkCount})</h3>
            <p>Bộ câu hỏi khó bạn tự đánh dấu để ôn kỹ trước giờ G.</p>
          </div>
          <button type="button" class="btn btn-gold btn-sm" id="play-bookmark-deck" ${bookmarkCount === 0 ? "disabled" : ""}>Chơi</button>
        </div>
        <div class="smart-deck-card">
          <div class="smart-deck-info">
            <h3>🌪️ Đấu Trường Toàn Bộ 300 Câu</h3>
            <p>Trộn ngẫu nhiên tất cả 6 chương để kiểm tra độ phản xạ toàn diện.</p>
          </div>
          <button type="button" class="btn btn-primary btn-sm" id="play-all-deck">Chiến luôn</button>
        </div>
      </div>

      <div class="section-header">
        <h2>📚 Chọn Chương Luyện Tập (6 Chương)</h2>
      </div>
      <div class="chapters-grid">
        ${CHAPTERS.map((ch) => {
          const chQs = QUESTIONS.filter((q) => q.chapter === ch.id);
          const chMastered = chQs.filter((q) => masteredSet.has(q.id)).length;
          const pct = Math.round((chMastered / chQs.length) * 100);
          return `
            <article class="chapter-card">
              <div>
                <div class="chapter-top">
                  <span class="chapter-badge chap-${ch.id}">${ch.short}</span>
                  <span class="chapter-count">${chQs.length} câu hỏi</span>
                </div>
                <h3 class="chapter-title">${escapeHtml(ch.title.replace(/^Chương \d+:\s*/i, ""))}</h3>
              </div>
              <div>
                <div class="chapter-meta">
                  <span>Đã thuộc: ${chMastered}/${chQs.length}</span>
                  <span>${pct}%</span>
                </div>
                <div class="progress-track">
                  <div class="progress-fill" style="width:${pct}%"></div>
                </div>
              </div>
              <div class="chapter-actions">
                <button type="button" class="btn btn-primary btn-play" data-play-chap="${ch.id}">🎮 Chơi Kahoot</button>
                <button type="button" class="btn btn-ghost btn-sm" data-reset-chap="${ch.id}" title="Xóa tiến độ chương này">↺</button>
              </div>
            </article>
          `;
        }).join("")}
      </div>
    `;

    document.getElementById("hero-exam-btn").onclick = () => switchTab("exam");
    document.getElementById("hero-essay-btn").onclick = () => switchTab("essay");
    document.getElementById("hero-quick15-btn").onclick = () => {
      playTone("click");
      startArena("Kahoot Nhanh 15 Câu", shuffleArray(QUESTIONS).slice(0, 15));
    };
    document.getElementById("play-wrong-deck").onclick = () => {
      const set = new Set(state.wrongIds);
      startArena("Ôn Lại Câu Hay Sai", QUESTIONS.filter((q) => set.has(q.id)));
    };
    document.getElementById("play-bookmark-deck").onclick = () => {
      const set = new Set(state.bookmarks);
      startArena("Câu Đã Đánh Dấu", QUESTIONS.filter((q) => set.has(q.id)));
    };
    document.getElementById("play-all-deck").onclick = () => {
      startArena("Đấu Trường Toàn Bộ 300 Câu", QUESTIONS);
    };

    appRoot.querySelectorAll("[data-play-chap]").forEach((btn) => {
      btn.onclick = () => {
        const cid = Number(btn.dataset.playChap);
        const info = getChapterInfo(cid);
        playTone("click");
        startArena(info.short, QUESTIONS.filter((q) => q.chapter === cid));
      };
    });

    appRoot.querySelectorAll("[data-reset-chap]").forEach((btn) => {
      btn.onclick = () => {
        const cid = Number(btn.dataset.resetChap);
        const ids = new Set(QUESTIONS.filter((q) => q.chapter === cid).map((q) => q.id));
        state.masteredIds = state.masteredIds.filter((id) => !ids.has(id));
        saveState();
        showToast(`Đã làm mới tiến độ Chương ${cid}`);
        render();
      };
    });
  }

  // --- 1B. Kahoot Arena View ---
  function renderArenaView() {
    const s = arenaSession;
    if (s.finished) {
      const acc = Math.round((s.correctCount / s.items.length) * 100);
      const uniqueWrong = Array.from(new Map(s.wrongSources.map((q) => [q.id, q])).values());
      appRoot.innerHTML = `
        <section class="card podium-card">
          <div class="score-hero">
            <div style="font-size:2.4rem;">🏆</div>
            <h1 style="margin:6px 0 4px;">Hoàn Thành: ${escapeHtml(s.title)}</h1>
            <div class="score-big">${s.sessionScore.toLocaleString("vi-VN")} điểm</div>
            <p style="margin:8px 0 0; opacity:0.9;">
              Đúng <strong>${s.correctCount}/${s.items.length}</strong> câu (${acc}%) · Streak cao nhất: <strong>🔥 ${s.maxSessionStreak}</strong>
            </p>
          </div>
          <div class="hero-cta-row" style="justify-content:center;">
            ${uniqueWrong.length > 0 ? `<button type="button" class="btn btn-danger" id="retry-wrong-btn">🔥 Ôn Lại ${uniqueWrong.length} Câu Vừa Sai</button>` : ""}
            <button type="button" class="btn btn-primary" id="replay-deck-btn">🔄 Chơi Lại Bộ Này</button>
            <button type="button" class="btn btn-ghost" id="back-lobby-btn">🏠 Về Sảnh Chính</button>
          </div>
        </section>
      `;
      if (uniqueWrong.length > 0) {
        document.getElementById("retry-wrong-btn").onclick = () => startArena(`Ôn lại câu sai — ${s.title}`, uniqueWrong);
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
      <div class="arena-shell">
        <div class="arena-hud">
          <div class="hud-left">
            <button type="button" class="btn btn-ghost btn-sm" id="exit-arena-btn">← Sảnh</button>
            <span class="hud-pill">${escapeHtml(s.title)}</span>
          </div>

          <div class="hud-progress-wrap">
            <div class="hud-progress-label">
              <span>Câu ${s.index + 1} / ${s.items.length}</span>
              <span>${pct}%</span>
            </div>
            <div class="progress-track"><div class="progress-fill" style="width:${pct}%"></div></div>
          </div>

          <div class="hud-right">
            <span class="hud-pill ${s.sessionStreak >= 2 ? "streak-hot" : ""}">🔥 Streak x${s.sessionStreak}</span>
            <span class="hud-pill">⭐ ${s.sessionScore.toLocaleString("vi-VN")}</span>
          </div>
        </div>

        <div class="arena-settings-bar">
          <div style="display:flex; gap:14px; flex-wrap:wrap; align-items:center;">
            <label class="toggle-label"><input type="checkbox" id="pref-shuffle-q" ${state.prefs.shuffleQ ? "checked" : ""}/> Trộn câu</label>
            <label class="toggle-label"><input type="checkbox" id="pref-shuffle-opts" ${state.prefs.shuffleOpts ? "checked" : ""}/> Trộn đáp án</label>
            <label class="toggle-label"><input type="checkbox" id="pref-auto-next" ${state.prefs.autoAdvanceCorrect ? "checked" : ""}/> Tự qua khi đúng</label>
          </div>
          <div style="display:flex; gap:8px; align-items:center;">
            <span>⏱️ Đồng hồ tốc độ:</span>
            <select id="pref-speed-timer" style="padding:4px 8px; border-radius:8px; border:1px solid #d7cff2; font-weight:700;">
              <option value="0" ${timerLimit === 0 ? "selected" : ""}>Tắt</option>
              <option value="20" ${timerLimit === 20 ? "selected" : ""}>20 giây</option>
              <option value="30" ${timerLimit === 30 ? "selected" : ""}>30 giây</option>
            </select>
          </div>
        </div>

        <section class="question-stage">
          <div class="stage-top-meta">
            <div class="stage-badges">
              <span class="chapter-badge chap-${q.chapter}">Chương ${q.chapter}</span>
              <span class="q-num-pill">Câu ${q.number} (Mã #${q.globalIndex})</span>
              ${timerLimit > 0 ? `<span class="q-num-pill" id="arena-speed-label">⏱️ ${Math.ceil(s.timeLeft)}s</span>` : ""}
            </div>
            <div class="stage-tools">
              <button type="button" class="bookmark-btn ${isSaved ? "saved" : ""}" id="arena-bookmark-btn">
                ${isSaved ? "⭐ Đã lưu" : "☆ Lưu câu"}
              </button>
            </div>
          </div>

          <h2 class="question-text">${escapeHtml(q.question)}</h2>

          ${timerLimit > 0 ? `
            <div class="speed-timer-bar">
              <div class="speed-timer-fill" id="arena-speed-fill" style="width:${(s.timeLeft / timerLimit) * 100}%"></div>
            </div>` : ""}
        </section>

        <div class="kahoot-grid ${item.options.length === 3 ? "three-opts" : ""}">
          ${item.options.map((opt, idx) => {
            let cls = `kahoot-tile tile-${idx}`;
            let badge = "";
            if (s.answered) {
              if (idx === item.correctIndex) {
                cls += " is-correct";
                badge = `<span class="tile-status-badge">✓</span>`;
              } else if (idx === s.selectedIndex) {
                cls += " is-wrong";
                badge = `<span class="tile-status-badge">✕</span>`;
              } else {
                cls += " is-dimmed";
              }
            }
            return `
              <button type="button" class="${cls}" data-opt-idx="${idx}" ${s.answered ? "disabled" : ""}>
                <span class="tile-shape">${TILE_SHAPES[idx]}</span>
                <span class="tile-body">${escapeHtml(opt)}</span>
                ${badge || `<span class="tile-key">${LETTERS[idx]}</span>`}
              </button>
            `;
          }).join("")}
        </div>

        ${s.answered ? renderFeedbackBanner(s, item) : ""}
      </div>
    `;

    document.getElementById("exit-arena-btn").onclick = () => {
      clearArenaTimers();
      arenaSession = null;
      render();
    };
    document.getElementById("arena-bookmark-btn").onclick = () => {
      toggleBookmark(q.id);
      render();
    };

    document.getElementById("pref-shuffle-q").onchange = (e) => {
      state.prefs.shuffleQ = e.target.checked;
      saveState();
    };
    document.getElementById("pref-shuffle-opts").onchange = (e) => {
      state.prefs.shuffleOpts = e.target.checked;
      saveState();
    };
    document.getElementById("pref-auto-next").onchange = (e) => {
      state.prefs.autoAdvanceCorrect = e.target.checked;
      saveState();
    };
    document.getElementById("pref-speed-timer").onchange = (e) => {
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

  function renderFeedbackBanner(s, item) {
    const isOk = !s.timedOut && s.selectedIndex === item.correctIndex;
    if (isOk) {
      return `
        <div class="feedback-banner ok">
          <div>🎉 Chính xác! <strong>+${s.lastGained} điểm</strong> (Streak x${s.sessionStreak})</div>
          <button type="button" class="btn btn-gold" id="arena-next-btn">
            ${s.index + 1 >= s.items.length ? "Xem Tổng Kết →" : "Câu Tiếp Theo (Enter) →"}
          </button>
        </div>
      `;
    }
    const reason = s.timedOut ? "⏱️ Hết thời gian!" : "❌ Chưa chính xác!";
    return `
      <div class="feedback-banner err">
        <div>${reason} Đáp án đúng là <strong>${LETTERS[item.correctIndex]}</strong>: ${escapeHtml(item.options[item.correctIndex])}</div>
        <button type="button" class="btn btn-gold" id="arena-next-btn">
          ${s.index + 1 >= s.items.length ? "Xem Tổng Kết →" : "Đã Hiểu, Tiếp Tục (Enter) →"}
        </button>
      </div>
    `;
  }

  // --- 2A. Exam Setup View (Default 45 minutes) ---
  function renderExamSetupView() {
    const availableCount = QUESTIONS.filter((q) => examSetup.chapters.includes(q.chapter)).length;
    appRoot.innerHTML = `
      <section class="card exam-setup-card">
        <span class="chapter-badge chap-5">CHẾ ĐỘ THI THỬ ÁP LỰC THỜI GIAN</span>
        <h1 style="margin-top:10px;">⏱️ Thiết Lập Đề Thi Thử 45 Phút</h1>
        <p style="color:var(--text-muted); margin-top:4px; line-height:1.5;">
          Hệ thống sẽ rút câu hỏi theo tỷ lệ đều từ các chương bạn chọn, trộn thứ tự câu &amp; đáp án (giữ nguyên vị trí <em>"Tất cả đều đúng"</em> ở cuối), tính giờ đếm ngược và chấm điểm thang 10 sau khi nộp bài.
        </p>

        <div style="margin-top:18px;">
          <strong>1. Thời gian làm bài</strong>
          <div class="option-chips">
            ${[30, 45, 60].map((m) => `
              <button type="button" class="choice-chip ${examSetup.minutes === m ? "active" : ""}" data-exam-min="${m}">
                ${m} phút ${m === 45 ? "(Mặc định)" : ""}
              </button>
            `).join("")}
          </div>
        </div>

        <div>
          <strong>2. Số lượng câu hỏi</strong> (Đang có ${availableCount} câu từ các chương đã chọn)
          <div class="option-chips">
            ${[30, 40, 45, 50, 60].map((c) => `
              <button type="button" class="choice-chip ${examSetup.questionCount === c ? "active" : ""}" data-exam-cnt="${c}">
                ${c} câu ${c === 40 ? "(Chuẩn 45p)" : ""}
              </button>
            `).join("")}
          </div>
        </div>

        <div>
          <div style="display:flex; justify-content:space-between; align-items:center;">
            <strong>3. Phạm vi chương kiến thức</strong>
            <button type="button" class="btn btn-ghost btn-sm" id="exam-toggle-all-chap">Chọn tất cả 6 chương</button>
          </div>
          <div class="chapter-checkbox-grid">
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

        <button type="button" class="btn btn-green" id="start-exam-btn" style="width:100%; padding:14px; font-size:1.05rem;">
          🚀 Bắt Đầu Thi Thử (${Math.min(examSetup.questionCount, availableCount)} câu — ${examSetup.minutes} phút)
        </button>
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
    document.getElementById("exam-toggle-all-chap").onclick = () => {
      examSetup.chapters = [1, 2, 3, 4, 5, 6];
      render();
    };
    document.getElementById("start-exam-btn").onclick = () => startExam();
  }

  // --- 2B. Exam Active View ---
  function renderExamActiveView() {
    const ex = examSession;
    const idx = ex.currentIndex;
    const item = ex.items[idx];
    const q = item.source;
    const chosen = ex.answers[idx];
    const isFlagged = ex.flags[idx];
    const answeredCount = ex.answers.filter((a) => a !== null).length;

    appRoot.innerHTML = `
      <div class="exam-layout">
        <div class="arena-shell">
          <section class="question-stage">
            <div class="stage-top-meta">
              <div class="stage-badges">
                <span class="chapter-badge chap-${q.chapter}">Chương ${q.chapter}</span>
                <span class="q-num-pill">Câu ${idx + 1} / ${ex.items.length}</span>
              </div>
              <div class="stage-tools">
                <button type="button" class="bookmark-btn ${isFlagged ? "saved" : ""}" id="exam-flag-btn">
                  ${isFlagged ? "🚩 Đã gắn cờ" : "🏳️ Gắn cờ xem lại"}
                </button>
              </div>
            </div>
            <h2 class="question-text">${escapeHtml(q.question)}</h2>
          </section>

          <div class="kahoot-grid ${item.options.length === 3 ? "three-opts" : ""}">
            ${item.options.map((opt, optIdx) => `
              <button type="button" class="kahoot-tile tile-${optIdx} ${chosen === optIdx ? "is-exam-selected" : ""}" data-exam-opt="${optIdx}">
                <span class="tile-shape">${TILE_SHAPES[optIdx]}</span>
                <span class="tile-body">${escapeHtml(opt)}</span>
                ${chosen === optIdx ? `<span class="tile-status-badge">✓</span>` : `<span class="tile-key">${LETTERS[optIdx]}</span>`}
              </button>
            `).join("")}
          </div>

          <div class="card" style="padding:14px 18px;">
            <div class="exam-nav-row">
              <button type="button" class="btn btn-ghost" id="exam-prev-btn" ${idx === 0 ? "disabled" : ""}>← Câu trước</button>
              <span style="font-weight:700; color:var(--text-muted); font-size:0.86rem;">Phím tắt: 1–4 chọn đáp án · ← / → chuyển câu · F gắn cờ</span>
              <button type="button" class="btn btn-primary" id="exam-next-btn" ${idx === ex.items.length - 1 ? "disabled" : ""}>Câu tiếp →</button>
            </div>
          </div>
        </div>

        <aside class="exam-sidebar">
          <div class="timer-box ${ex.remainingSeconds <= 300 && ex.remainingSeconds > 60 ? "warn" : ""} ${ex.remainingSeconds <= 60 ? "danger" : ""}" id="exam-timer-box">
            <span style="font-size:0.78rem; font-weight:700; opacity:0.9;">THỜI GIAN CÒN LẠI</span>
            <span class="timer-clock" id="exam-timer-clock">${formatMMSS(ex.remainingSeconds)}</span>
          </div>

          <div style="display:flex; justify-content:space-between; font-size:0.83rem; font-weight:700; color:var(--text-muted);">
            <span>Đã làm: ${answeredCount}/${ex.items.length}</span>
            <span>Gắn cờ: ${ex.flags.filter(Boolean).length}</span>
          </div>

          <div class="exam-palette">
            ${ex.items.map((_, i) => `
              <button type="button" class="palette-btn ${ex.answers[i] !== null ? "answered" : ""} ${i === idx ? "current" : ""} ${ex.flags[i] ? "flagged" : ""}" data-jump-q="${i}">
                ${i + 1}
              </button>
            `).join("")}
          </div>

          <button type="button" class="btn btn-green" id="exam-submit-btn" style="width:100%;">📩 Nộp Bài Chấm Điểm</button>
          <button type="button" class="btn btn-ghost btn-sm" id="exam-cancel-btn" style="width:100%; margin-top:8px;">Hủy bài thi</button>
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
      if (window.confirm("Bạn muốn hủy bài thi thử hiện tại?")) {
        clearExamTimer();
        examSession = null;
        render();
      }
    };
  }

  // --- 2C. Exam Result & Review View ---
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
      score10 >= 9 ? "Xuất sắc 🏆" : score10 >= 8 ? "Giỏi 🌟" : score10 >= 6.5 ? "Khá 👍" : score10 >= 5 ? "Trung bình 💪" : "Cần ôn thêm 📚";

    const filtered = ex.items
      .map((item, idx) => ({ item, idx, chosen: ex.answers[idx] }))
      .filter(({ item, chosen }) => {
        if (ex.reviewFilter === "wrong") return chosen !== null && chosen !== item.correctIndex;
        if (ex.reviewFilter === "right") return chosen === item.correctIndex;
        if (ex.reviewFilter === "skip") return chosen === null;
        return true;
      });

    appRoot.innerHTML = `
      <section class="card podium-card">
        <div class="score-hero">
          <div style="font-size:0.9rem; font-weight:800; opacity:0.9;">KẾT QUẢ THI THỬ</div>
          <div class="score-big">${score10} / 10</div>
          <div style="font-size:1.15rem; font-weight:800; margin-top:4px;">Xếp loại: ${rankLabel}</div>
          <p style="margin:8px 0 0; opacity:0.92;">
            Đúng <strong>${correct}/${ex.items.length}</strong> câu · Thời gian làm bài: <strong>${formatMMSS(ex.durationUsedSec)}</strong> / ${formatMMSS(ex.totalSeconds)}
          </p>
        </div>

        <h3 style="margin:0 0 12px;">📊 Phân tích theo từng chương</h3>
        <div style="margin-bottom:20px;">
          ${Object.keys(chapStats)
            .sort((a, b) => Number(a) - Number(b))
            .map((ch) => {
              const st = chapStats[ch];
              const pct = Math.round((st.ok / st.total) * 100);
              return `
                <div class="breakdown-row">
                  <div class="breakdown-head">
                    <span>Chương ${ch}</span>
                    <span>${st.ok}/${st.total} câu (${pct}%)</span>
                  </div>
                  <div class="progress-track"><div class="progress-fill" style="width:${pct}%"></div></div>
                </div>
              `;
            })
            .join("")}
        </div>

        <div class="hero-cta-row" style="margin-bottom:22px;">
          ${wrongSources.length > 0 ? `<button type="button" class="btn btn-danger" id="exam-practice-wrong">🔥 Luyện ${wrongSources.length} Câu Sai Kiểu Kahoot</button>` : ""}
          <button type="button" class="btn btn-primary" id="exam-new-btn">🔄 Tạo Đề Thi Mới</button>
        </div>

        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; margin-bottom:14px;">
          <h3 style="margin:0;">📝 Chi tiết đáp án từng câu</h3>
          <div class="filter-pills">
            ${[
              ["all", "Tất cả"],
              ["wrong", "Làm sai"],
              ["skip", "Chưa làm"],
              ["right", "Làm đúng"],
            ].map(([k, lbl]) => `
              <button type="button" class="filter-pill ${ex.reviewFilter === k ? "active" : ""}" data-rev-filter="${k}">${lbl}</button>
            `).join("")}
          </div>
        </div>

        <div>
          ${filtered.length === 0 ? `<p style="color:var(--text-muted);">Không có câu nào trong mục lọc này.</p>` : ""}
          ${filtered.map(({ item, idx, chosen }) => {
            const isOk = chosen === item.correctIndex;
            const statusCls = chosen === null ? "skip" : isOk ? "ok" : "err";
            const statusBadge = chosen === null ? "Chưa chọn" : isOk ? "Đúng ✓" : "Sai ✕";
            return `
              <div class="review-item ${statusCls}">
                <div style="display:flex; justify-content:space-between; font-size:0.82rem; font-weight:800; color:var(--text-muted); margin-bottom:6px;">
                  <span>Câu ${idx + 1} · Chương ${item.source.chapter}</span>
                  <span>${statusBadge}</span>
                </div>
                <div style="font-weight:800; margin-bottom:8px;">${escapeHtml(item.source.question)}</div>
                ${item.options.map((opt, oIdx) => {
                  let cls = "review-opt";
                  if (oIdx === item.correctIndex) cls += " right";
                  else if (oIdx === chosen) cls += " chosen-wrong";
                  return `<div class="${cls}"><strong>${LETTERS[oIdx]}.</strong> ${escapeHtml(opt)} ${oIdx === item.correctIndex ? "✓" : oIdx === chosen ? "(Bạn chọn)" : ""}</div>`;
                }).join("")}
              </div>
            `;
          }).join("")}
        </div>
      </section>
    `;

    const pWrong = document.getElementById("exam-practice-wrong");
    if (pWrong) {
      pWrong.onclick = () => startArena("Ôn câu sai từ đề thi thử", wrongSources);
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

  // --- 3. Essay Study View ---
  function renderEssayView() {
    const masteredEssayCount = ESSAYS_CORE.filter((e) => state.essayStatus[e.id] === "done").length;

    appRoot.innerHTML = `
      <div class="essay-toolbar">
        <div class="subtabs">
          <button type="button" class="subtab-btn ${essaySubTab === "core" ? "active" : ""}" id="subtab-core">
            🎯 6 Câu Trọng Tâm (${masteredEssayCount}/6 thuộc)
          </button>
          <button type="button" class="subtab-btn ${essaySubTab === "outline" ? "active" : ""}" id="subtab-outline">
            🗺️ Đề Cương Chương 2 – 5
          </button>
        </div>
        <div style="display:flex; gap:8px; flex-wrap:wrap;">
          <button type="button" class="btn btn-gold btn-sm" id="random-essay-btn">🎲 Bốc Ngẫu Nhiên 1 Câu</button>
          ${essaySubTab === "core" ? `<button type="button" class="btn btn-ghost btn-sm" id="toggle-all-essays-btn">👁️ Mở / Đóng Tất Cả Dàn Ý</button>` : ""}
        </div>
      </div>

      ${essaySubTab === "core" ? renderCoreEssaysHtml() : renderOutlineHtml()}
    `;

    document.getElementById("subtab-core").onclick = () => {
      essaySubTab = "core";
      render();
    };
    document.getElementById("subtab-outline").onclick = () => {
      essaySubTab = "outline";
      render();
    };
    document.getElementById("random-essay-btn").onclick = () => {
      essaySubTab = "core";
      const pick = ESSAYS_CORE[Math.floor(Math.random() * ESSAYS_CORE.length)];
      essayRevealMap = { [pick.id]: false };
      render();
      setTimeout(() => {
        const el = document.getElementById(pick.id);
        if (el) el.scrollIntoView({ behavior: "smooth", block: "center" });
      }, 60);
      showToast(`🎲 Bốc trúng Câu ${pick.number}! Hãy thử tự nháp trước khi mở đáp án.`);
    };
    const toggleAllBtn = document.getElementById("toggle-all-essays-btn");
    if (toggleAllBtn) {
      toggleAllBtn.onclick = () => {
        essaySubTab = "core";
        const allOpen = ESSAYS_CORE.every((e) => essayRevealMap[e.id]);
        ESSAYS_CORE.forEach((e) => {
          essayRevealMap[e.id] = !allOpen;
        });
        render();
      };
    }

    if (essaySubTab === "core") {
      appRoot.querySelectorAll("[data-toggle-essay]").forEach((btn) => {
        btn.onclick = () => {
          const id = btn.dataset.toggleEssay;
          essayRevealMap[id] = !essayRevealMap[id];
          render();
        };
      });
      appRoot.querySelectorAll("[data-essay-status]").forEach((sel) => {
        sel.onchange = () => {
          state.essayStatus[sel.dataset.essayStatus] = sel.value;
          saveState();
          render();
        };
      });
      appRoot.querySelectorAll("[data-essay-draft]").forEach((ta) => {
        ta.oninput = () => {
          state.essayDrafts[ta.dataset.essayDraft] = ta.value;
          saveState();
        };
      });
      appRoot.querySelectorAll("[data-essay-kw]").forEach((cb) => {
        cb.onchange = () => {
          const [eid, kidx] = cb.dataset.essayKw.split(":");
          const list = state.essayChecks[eid] || [];
          const set = new Set(list);
          if (cb.checked) set.add(Number(kidx));
          else set.delete(Number(kidx));
          state.essayChecks[eid] = Array.from(set);
          saveState();
          render();
        };
      });
    }
  }

  function renderCoreEssaysHtml() {
    return ESSAYS_CORE.map((e) => {
      const open = !!essayRevealMap[e.id];
      const status = state.essayStatus[e.id] || "todo";
      const draft = state.essayDrafts[e.id] || "";
      const checked = new Set(state.essayChecks[e.id] || []);

      return `
        <article class="essay-card" id="${e.id}">
          <div class="essay-card-head">
            <div style="display:flex; gap:8px; align-items:center; flex-wrap:wrap;">
              <span class="chapter-badge chap-${e.chapter}">Câu Tự Luận ${e.number}</span>
              <span class="q-num-pill">${e.chapterLabel}</span>
            </div>
            <select data-essay-status="${e.id}" style="padding:6px 10px; border-radius:999px; border:1px solid var(--border-subtle); font-weight:700; font-size:0.82rem;">
              <option value="todo" ${status === "todo" ? "selected" : ""}>⏳ Chưa học</option>
              <option value="learning" ${status === "learning" ? "selected" : ""}>📖 Đang ôn</option>
              <option value="done" ${status === "done" ? "selected" : ""}>✅ Đã thuộc</option>
            </select>
          </div>

          <h3 class="essay-title">${escapeHtml(e.question)}</h3>

          <textarea class="essay-draft-box" data-essay-draft="${e.id}" placeholder="✍️ Tự nhớ và gõ nhanh các ý chính / luận điểm của bạn vào đây trước khi lật đáp án...">${escapeHtml(draft)}</textarea>

          <button type="button" class="btn ${open ? "btn-ghost" : "btn-primary"} btn-sm" data-toggle-essay="${e.id}">
            ${open ? "🙈 Ẩn Dàn Ý Chi Tiết" : "👀 Lật Thẻ & Xem Dàn Ý Chi Tiết"}
          </button>

          ${open ? `
            <div class="essay-answer-panel">
              <div class="keyword-checklist">
                <strong>🎯 Từ khóa ăn điểm (Đã tự kiểm tra: ${checked.size}/${e.keywords.length} ý):</strong>
                <div class="keyword-grid">
                  ${e.keywords.map((kw, ki) => `
                    <label class="kw-item">
                      <input type="checkbox" data-essay-kw="${e.id}:${ki}" ${checked.has(ki) ? "checked" : ""} />
                      <span>${escapeHtml(kw)}</span>
                    </label>
                  `).join("")}
                </div>
              </div>

              ${e.quotes.map((qt) => `<div class="quote-box">💬 <em>"${escapeHtml(qt)}"</em> — Hồ Chí Minh</div>`).join("")}

              ${e.sections.map((sec) => `
                <div class="outline-section">
                  <h4>${escapeHtml(sec.title)}</h4>
                  <ul>
                    ${sec.points.map((pt) => `<li>${escapeHtml(pt)}</li>`).join("")}
                  </ul>
                </div>
              `).join("")}
            </div>
          ` : ""}
        </article>
      `;
    }).join("");
  }

  function renderOutlineHtml() {
    return ESSAY_OUTLINE.map((ch) => `
      <article class="essay-card">
        <span class="chapter-badge chap-${ch.chapter}">Chương ${ch.chapter}</span>
        <h3 class="essay-title">${escapeHtml(ch.title)}</h3>
        ${ch.blocks.map((b) => `
          <div class="outline-section">
            <h4>${escapeHtml(b.heading)}</h4>
            <ul>
              ${b.items.map((it) => `<li>${escapeHtml(it)}</li>`).join("")}
            </ul>
          </div>
        `).join("")}
      </article>
    `).join("");
  }

  // --- 4. Question Bank View ---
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
    if (list.length === 0) {
      return `<div class="card" style="padding:24px; text-align:center; font-weight:700;">Không tìm thấy câu hỏi phù hợp.</div>`;
    }
    return list.map((q) => `
      <article class="bank-item">
        <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:8px;">
          <div>
            <span class="chapter-badge chap-${q.chapter}">Chương ${q.chapter}</span>
            <span class="q-num-pill">Câu ${q.number} (#${q.globalIndex})</span>
          </div>
          <button type="button" class="bookmark-btn ${bmSet.has(q.id) ? "saved" : ""}" data-bank-bm="${q.id}">
            ${bmSet.has(q.id) ? "⭐ Đã lưu" : "☆ Lưu"}
          </button>
        </div>
        <div style="font-weight:800; line-height:1.45;">${escapeHtml(q.question)}</div>
        <div class="bank-opts">
          ${q.options.map((opt, idx) => `
            <div class="bank-opt ${bankShowAnswers && idx === q.correctIndex ? "answer-visible" : ""}">
              <strong>${LETTERS[idx]}.</strong> ${escapeHtml(opt)}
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
      <section class="bank-controls">
        <div class="search-row">
          <input type="search" class="search-input" id="bank-search-input" value="${escapeHtml(bankSearch)}" placeholder="🔍 Tìm nhanh trong 300 câu (gõ không dấu vẫn tìm được, VD: giac noi xam, vec xay)..." />
          <button type="button" class="btn ${bankShowAnswers ? "btn-primary" : "btn-ghost"} btn-sm" id="bank-toggle-ans">
            ${bankShowAnswers ? "👁️ Đang Hiện Đáp Án" : "🙈 Đang Ẩn Đáp Án"}
          </button>
        </div>
        <div class="filter-pills">
          <button type="button" class="filter-pill ${bankChapterFilter === "all" ? "active" : ""}" data-bf="all">Tất cả (300)</button>
          ${CHAPTERS.map((c) => {
            const cnt = QUESTIONS.filter((q) => q.chapter === c.id).length;
            return `<button type="button" class="filter-pill ${bankChapterFilter === String(c.id) ? "active" : ""}" data-bf="${c.id}">${c.short} (${cnt})</button>`;
          }).join("")}
          <button type="button" class="filter-pill ${bankChapterFilter === "wrong" ? "active" : ""}" data-bf="wrong">🔥 Hay sai (${wrongSet.size})</button>
          <button type="button" class="filter-pill ${bankChapterFilter === "bookmark" ? "active" : ""}" data-bf="bookmark">⭐ Đã lưu (${bmSet.size})</button>
        </div>
        <div id="bank-result-count" style="margin-top:10px; font-size:0.83rem; font-weight:700; color:var(--text-muted);">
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
  // Global Event Bindings & Keyboard Shortcuts
  // ========================================================================
  document.querySelectorAll(".nav-pill").forEach((btn) => {
    btn.onclick = () => switchTab(btn.dataset.tab);
  });

  document.getElementById("brand-home-btn").onclick = () => {
    arenaSession = null;
    switchTab("practice");
  };

  document.getElementById("sound-toggle-btn").onclick = () => {
    state.sound = !state.sound;
    saveState();
    showToast(state.sound ? "🔊 Đã bật âm thanh Kahoot" : "🔇 Đã tắt âm thanh");
  };

  document.getElementById("theme-toggle-btn").onclick = () => {
    state.theme = state.theme === "kahoot" ? "light" : "kahoot";
    saveState();
  };

  document.addEventListener("keydown", (e) => {
    if (["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement?.tagName)) return;

    const key = e.key.toLowerCase();
    const keyMap = { "1": 0, a: 0, "2": 1, b: 1, "3": 2, c: 2, "4": 3, d: 3 };

    if (currentTab === "practice" && arenaSession && !arenaSession.finished) {
      if (key in keyMap && !arenaSession.answered) {
        const item = arenaSession.items[arenaSession.index];
        if (keyMap[key] < item.options.length) {
          handleArenaAnswer(keyMap[key], false);
        }
      } else if ((e.key === "Enter" || e.key === " ") && arenaSession.answered) {
        e.preventDefault();
        nextArenaQuestion();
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

  // Boot
  updateHeaderStats();
  render();
})();
