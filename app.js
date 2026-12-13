(() => {
  const STORAGE_KEY = "gugudan_best_scores_v1";
  const TIME_ATTACK_SECONDS = 60;
  const CHALLENGE_COUNT = 10;

  const state = {
    selectedTables: new Set([2, 3, 4, 5, 6, 7, 8, 9]),
    mode: "timeAttack", // timeAttack | challenge10 | practice
    soundEnabled: true,
    isPlaying: false,
    isLocked: false,
    currentQuestion: null,
    lastQuestionKey: "",
    score: 0,
    combo: 0,
    maxCombo: 0,
    correctCount: 0,
    totalCount: 0,
    wrongAnswers: [],
    timeLeft: TIME_ATTACK_SECONDS,
    startedAt: 0,
    timerId: null,
    nextQuestionTimerId: null,
    audioCtx: null,
  };

  // DOM elements
  const homeScreen = document.getElementById("homeScreen");
  const gameScreen = document.getElementById("gameScreen");
  const resultScreen = document.getElementById("resultScreen");

  const tableGrid = document.getElementById("tableGrid");
  const selectAllTablesBtn = document.getElementById("selectAllTablesBtn");
  const modeCards = document.querySelectorAll(".mode-card");
  const bestRecordBar = document.getElementById("bestRecordBar");
  const bestScoreValue = document.getElementById("bestScoreValue");
  const startBtn = document.getElementById("startBtn");

  const soundToggle = document.getElementById("soundToggle");
  const soundIcon = document.getElementById("soundIcon");

  const quitBtn = document.getElementById("quitBtn");
  const progressLabel = document.getElementById("progressLabel");
  const progressValue = document.getElementById("progressValue");
  const progressTrack = document.getElementById("progressTrack");
  const progressFill = document.getElementById("progressFill");
  const scoreValue = document.getElementById("scoreValue");
  const comboPill = document.getElementById("comboPill");
  const comboValue = document.getElementById("comboValue");

  const questionStage = document.getElementById("questionStage");
  const feedbackToast = document.getElementById("feedbackToast");
  const factorAEl = document.getElementById("factorA");
  const factorBEl = document.getElementById("factorB");
  const answerDisplay = document.getElementById("answerDisplay");
  const answerForm = document.getElementById("answerForm");
  const answerInput = document.getElementById("answerInput");
  const keypad = document.querySelector(".keypad");
  const practiceFinishWrap = document.getElementById("practiceFinishWrap");
  const finishPracticeBtn = document.getElementById("finishPracticeBtn");

  const resultEmoji = document.getElementById("resultEmoji");
  const resultTitle = document.getElementById("resultTitle");
  const resultSubtitle = document.getElementById("resultSubtitle");
  const newRecordBadge = document.getElementById("newRecordBadge");
  const finalScore = document.getElementById("finalScore");
  const finalCorrect = document.getElementById("finalCorrect");
  const finalAccuracy = document.getElementById("finalAccuracy");
  const finalMaxCombo = document.getElementById("finalMaxCombo");
  const wrongListSection = document.getElementById("wrongListSection");
  const wrongList = document.getElementById("wrongList");
  const retryBtn = document.getElementById("retryBtn");
  const backHomeBtn = document.getElementById("backHomeBtn");

  function loadBestScores() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : { timeAttack: 0, challenge10: 0 };
    } catch {
      return { timeAttack: 0, challenge10: 0 };
    }
  }

  function saveBestScores(scores) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(scores));
    } catch {
      // Ignore storage quota / privacy errors
    }
  }

  function updateBestRecordUI() {
    const scores = loadBestScores();
    if (state.mode === "practice") {
      bestRecordBar.classList.add("hidden");
      return;
    }
    bestRecordBar.classList.remove("hidden");
    const label = state.mode === "timeAttack" ? "🏆 최고 점수 (타임 어택)" : "🏆 최고 점수 (10문제 챌린지)";
    bestRecordBar.querySelector("span").textContent = label;
    bestScoreValue.textContent = `${scores[state.mode] || 0}점`;
  }

  function playTone(type) {
    if (!state.soundEnabled) return;
    try {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) return;
      if (!state.audioCtx) {
        state.audioCtx = new AudioContextClass();
      }
      if (state.audioCtx.state === "suspended") {
        state.audioCtx.resume();
      }

      const ctx = state.audioCtx;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);

      if (type === "correct") {
        osc.type = "triangle";
        osc.frequency.setValueAtTime(523.25, now); // C5
        osc.frequency.exponentialRampToValueAtTime(783.99, now + 0.09); // G5
        gain.gain.setValueAtTime(0.14, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
        osc.start(now);
        osc.stop(now + 0.16);
      } else if (type === "wrong") {
        osc.type = "sawtooth";
        osc.frequency.setValueAtTime(220, now);
        osc.frequency.linearRampToValueAtTime(160, now + 0.16);
        gain.gain.setValueAtTime(0.09, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
        osc.start(now);
        osc.stop(now + 0.18);
      } else if (type === "finish") {
        osc.type = "sine";
        osc.frequency.setValueAtTime(523.25, now);
        osc.frequency.setValueAtTime(659.25, now + 0.09);
        osc.frequency.setValueAtTime(783.99, now + 0.18);
        gain.gain.setValueAtTime(0.14, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
        osc.start(now);
        osc.stop(now + 0.35);
      }
    } catch {
      // Audio playback blocked or unavailable
    }
  }

  function showScreen(screenEl) {
    [homeScreen, gameScreen, resultScreen].forEach((el) => {
      el.classList.toggle("active", el === screenEl);
    });
  }

  function renderTableChips() {
    tableGrid.innerHTML = "";
    for (let dan = 2; dan <= 9; dan++) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `table-chip${state.selectedTables.has(dan) ? " selected" : ""}`;
      btn.textContent = `${dan}단`;
      btn.setAttribute("aria-pressed", String(state.selectedTables.has(dan)));
      btn.addEventListener("click", () => {
        if (state.selectedTables.has(dan)) {
          if (state.selectedTables.size === 1) return; // Keep at least 1 table selected
          state.selectedTables.delete(dan);
        } else {
          state.selectedTables.add(dan);
        }
        renderTableChips();
      });
      tableGrid.appendChild(btn);
    }

    const allSelected = state.selectedTables.size === 8;
    selectAllTablesBtn.textContent = allSelected ? "2~5단만" : "전체 선택";
  }

  function pickNextQuestion() {
    const tables = Array.from(state.selectedTables);
    let a = tables[0];
    let b = 2;
    let key = "";

    for (let tries = 0; tries < 10; tries++) {
      a = tables[Math.floor(Math.random() * tables.length)];
      b = Math.floor(Math.random() * 9) + 1; // 1 ~ 9
      key = `${a}x${b}`;
      if (key !== state.lastQuestionKey) break;
    }

    state.lastQuestionKey = key;
    state.currentQuestion = { a, b, answer: a * b };
    factorAEl.textContent = String(a);
    factorBEl.textContent = String(b);
    answerInput.value = "";
    answerDisplay.textContent = "?";
    questionStage.classList.remove("correct", "wrong");
    feedbackToast.textContent = "";
    feedbackToast.className = "feedback-toast";
    state.isLocked = false;
    answerInput.focus();
  }

  function updateHUD() {
    scoreValue.textContent = String(state.score);
    comboValue.textContent = String(state.combo);
    comboPill.classList.toggle("hot", state.combo >= 3);

    if (state.mode === "timeAttack") {
      progressLabel.textContent = "남은 시간";
      progressValue.textContent = `${state.timeLeft}초`;
      progressTrack.classList.remove("hidden");
      const ratio = Math.max(0, (state.timeLeft / TIME_ATTACK_SECONDS) * 100);
      progressFill.style.width = `${ratio}%`;
      progressFill.classList.toggle("warning", state.timeLeft <= 20 && state.timeLeft > 10);
      progressFill.classList.toggle("danger", state.timeLeft <= 10);
    } else if (state.mode === "challenge10") {
      progressLabel.textContent = "진행";
      const currentNum = Math.min(state.totalCount + 1, CHALLENGE_COUNT);
      progressValue.textContent = `${currentNum} / ${CHALLENGE_COUNT}`;
      progressTrack.classList.remove("hidden");
      const ratio = (state.totalCount / CHALLENGE_COUNT) * 100;
      progressFill.style.width = `${ratio}%`;
      progressFill.classList.remove("warning", "danger");
    } else {
      progressLabel.textContent = "푼 문제";
      progressValue.textContent = `${state.totalCount}문제`;
      progressTrack.classList.add("hidden");
    }
  }

  function clearTimer() {
    if (state.timerId !== null) {
      clearInterval(state.timerId);
      state.timerId = null;
    }
    if (state.nextQuestionTimerId !== null) {
      clearTimeout(state.nextQuestionTimerId);
      state.nextQuestionTimerId = null;
    }
  }

  function startGame() {
    clearTimer();
    state.isPlaying = true;
    state.isLocked = false;
    state.score = 0;
    state.combo = 0;
    state.maxCombo = 0;
    state.correctCount = 0;
    state.totalCount = 0;
    state.wrongAnswers = [];
    state.lastQuestionKey = "";
    state.timeLeft = TIME_ATTACK_SECONDS;
    state.startedAt = Date.now();

    practiceFinishWrap.classList.toggle("hidden", state.mode !== "practice");
    showScreen(gameScreen);
    updateHUD();
    pickNextQuestion();

    if (state.mode === "timeAttack") {
      state.timerId = setInterval(() => {
        state.timeLeft -= 1;
        updateHUD();
        if (state.timeLeft <= 0) {
          finishGame();
        }
      }, 1000);
    }
  }

  function submitAnswer() {
    if (!state.isPlaying || state.isLocked) return;

    const raw = answerInput.value.trim();
    if (raw === "") return;

    const userAnswer = Number(raw);
    const { a, b, answer } = state.currentQuestion;
    state.isLocked = true;
    state.totalCount += 1;

    if (userAnswer === answer) {
      state.correctCount += 1;
      state.combo += 1;
      if (state.combo > state.maxCombo) {
        state.maxCombo = state.combo;
      }
      const comboBonus = Math.min(state.combo - 1, 5) * 2;
      const gained = 10 + comboBonus;
      state.score += gained;

      questionStage.classList.add("correct");
      feedbackToast.className = "feedback-toast correct";
      feedbackToast.textContent =
        state.combo >= 3 ? `정답! +${gained}점 (${state.combo}콤보 🔥)` : `정답! +${gained}점`;
      answerDisplay.textContent = String(answer);
      playTone("correct");

      updateHUD();
      state.nextQuestionTimerId = setTimeout(() => {
        state.nextQuestionTimerId = null;
        if (!state.isPlaying) return;
        if (state.mode === "challenge10" && state.totalCount >= CHALLENGE_COUNT) {
          finishGame();
        } else {
          pickNextQuestion();
        }
      }, 340);
    } else {
      state.combo = 0;
      state.wrongAnswers.push({ a, b, answer, userAnswer });

      questionStage.classList.add("wrong");
      feedbackToast.className = "feedback-toast wrong";
      feedbackToast.textContent = `아쉬워요! 정답은 ${answer}`;
      answerDisplay.textContent = String(answer);
      playTone("wrong");

      updateHUD();
      state.nextQuestionTimerId = setTimeout(() => {
        state.nextQuestionTimerId = null;
        if (!state.isPlaying) return;
        if (state.mode === "challenge10" && state.totalCount >= CHALLENGE_COUNT) {
          finishGame();
        } else {
          pickNextQuestion();
        }
      }, 850);
    }
  }

  function finishGame() {
    clearTimer();
    state.isPlaying = false;
    state.isLocked = false;
    playTone("finish");

    const elapsedSec = Math.max(1, Math.round((Date.now() - state.startedAt) / 1000));
    const accuracy = state.totalCount > 0 ? Math.round((state.correctCount / state.totalCount) * 100) : 0;

    // Update best score
    let isNewRecord = false;
    if (state.mode === "timeAttack" || state.mode === "challenge10") {
      const scores = loadBestScores();
      if (state.score > (scores[state.mode] || 0)) {
        scores[state.mode] = state.score;
        saveBestScores(scores);
        isNewRecord = true;
      }
    }

    // Result summary message
    if (state.totalCount === 0) {
      resultEmoji.textContent = "👋";
      resultTitle.textContent = "연습을 마쳤어요";
      resultSubtitle.textContent = "다음엔 한 문제 이상 도전해 보세요!";
    } else if (accuracy === 100) {
      resultEmoji.textContent = "🏆";
      resultTitle.textContent = "완벽해요! 백점 만점!";
      resultSubtitle.textContent = `${elapsedSec}초 동안 모든 문제를 맞혔어요.`;
    } else if (accuracy >= 80) {
      resultEmoji.textContent = "🎉";
      resultTitle.textContent = "아주 잘했어요!";
      resultSubtitle.textContent = `${elapsedSec}초 동안 ${state.correctCount}문제를 맞혔어요.`;
    } else {
      resultEmoji.textContent = "💪";
      resultTitle.textContent = "좋은 연습이었어요!";
      resultSubtitle.textContent = "오답 노트를 확인하고 한 번 더 도전해 보세요.";
    }

    newRecordBadge.classList.toggle("hidden", !isNewRecord);
    finalScore.textContent = `${state.score}점`;
    finalCorrect.textContent = `${state.correctCount} / ${state.totalCount}`;
    finalAccuracy.textContent = `${accuracy}%`;
    finalMaxCombo.textContent = `${state.maxCombo}콤보`;

    // Render wrong answers
    wrongList.innerHTML = "";
    if (state.wrongAnswers.length > 0) {
      wrongListSection.classList.remove("hidden");
      state.wrongAnswers.forEach((item) => {
        const li = document.createElement("li");
        const expr = document.createElement("strong");
        expr.textContent = `${item.a} × ${item.b} = ${item.answer}`;
        const wrongTag = document.createElement("span");
        wrongTag.className = "wrong-answer-tag";
        wrongTag.textContent = `내 답: ${item.userAnswer}`;
        li.appendChild(expr);
        li.appendChild(wrongTag);
        wrongList.appendChild(li);
      });
    } else {
      wrongListSection.classList.add("hidden");
    }

    updateBestRecordUI();
    showScreen(resultScreen);
  }

  function syncAnswerDisplay() {
    const cleaned = answerInput.value.replace(/[^0-9]/g, "").slice(0, 3);
    answerInput.value = cleaned;
    answerDisplay.textContent = cleaned === "" ? "?" : cleaned;
  }

  // Event bindings
  selectAllTablesBtn.addEventListener("click", () => {
    if (state.selectedTables.size === 8) {
      state.selectedTables = new Set([2, 3, 4, 5]);
    } else {
      state.selectedTables = new Set([2, 3, 4, 5, 6, 7, 8, 9]);
    }
    renderTableChips();
  });

  modeCards.forEach((card) => {
    card.addEventListener("click", () => {
      state.mode = card.dataset.mode;
      modeCards.forEach((btn) => {
        const selected = btn === card;
        btn.classList.toggle("selected", selected);
        btn.setAttribute("aria-pressed", String(selected));
      });
      updateBestRecordUI();
    });
  });

  soundToggle.addEventListener("click", () => {
    state.soundEnabled = !state.soundEnabled;
    soundIcon.textContent = state.soundEnabled ? "🔊" : "🔇";
  });

  startBtn.addEventListener("click", startGame);

  quitBtn.addEventListener("click", () => {
    clearTimer();
    state.isPlaying = false;
    updateBestRecordUI();
    showScreen(homeScreen);
  });

  finishPracticeBtn.addEventListener("click", finishGame);

  answerInput.addEventListener("input", syncAnswerDisplay);

  answerForm.addEventListener("submit", (event) => {
    event.preventDefault();
    submitAnswer();
  });

  keypad.addEventListener("click", (event) => {
    const btn = event.target.closest(".key-btn");
    if (!btn || !state.isPlaying || state.isLocked) return;

    const key = btn.dataset.key;
    if (key === "clear") {
      answerInput.value = answerInput.value.slice(0, -1);
      syncAnswerDisplay();
    } else if (key === "submit") {
      submitAnswer();
    } else if (answerInput.value.length < 3) {
      answerInput.value += key;
      syncAnswerDisplay();
    }
    answerInput.focus();
  });

  retryBtn.addEventListener("click", startGame);

  backHomeBtn.addEventListener("click", () => {
    updateBestRecordUI();
    showScreen(homeScreen);
  });

  // Init
  renderTableChips();
  updateBestRecordUI();
})();
