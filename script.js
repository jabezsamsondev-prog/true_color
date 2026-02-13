/**
 * True Color - Game Logic
 * A polished, mobile-first Stroop effect game.
 */

// --- CONFIGURATION ---
const CONFIG = {
  // Core colors (6)
  colors: [
    { name: "RED", hex: "#ff1a1a", css: "var(--color-red)" }, // Bright Red
    { name: "BLUE", hex: "#2979ff", css: "var(--color-blue)" }, // Bright Blue
    { name: "GREEN", hex: "#00e676", css: "var(--color-green)" }, // Matrix Green
    { name: "YELLOW", hex: "#ffea00", css: "var(--color-yellow)" }, // Lemon Yellow
    { name: "ORANGE", hex: "#ff9100", css: "var(--color-orange)" }, // Deep Orange
    { name: "PURPLE", hex: "#d500f9", css: "var(--color-purple)" }, // Neon Purple
  ],
  // Extended colors (6) - Total 12 available
  extendedColors: [
    { name: "PINK", hex: "#ff4081", css: "var(--color-pink)" }, // Hot Pink
    { name: "CYAN", hex: "#00e5ff", css: "var(--color-cyan)" }, // Electric Cyan
    { name: "LIME", hex: "#76ff03", css: "var(--color-lime)" }, // Chartreuse
    { name: "INDIGO", hex: "#3d5afe", css: "var(--color-indigo)" }, // Deep Indigo
    { name: "TEAL", hex: "#1de9b6", css: "var(--color-teal)" }, // Teal
    { name: "WHITE", hex: "#ffffff", css: "var(--color-white)" }, // Pure White
  ],
  modes: {
    classic: { time: 60, scoreWin: 10, scoreLoss: -5 },
    rush: { time: 3.0, scoreWin: 1, scoreLoss: 0 },
    grid: { time: 45, scoreWin: 5, scoreLoss: -2 },
    reverse: { time: 60, scoreWin: 15, scoreLoss: -5 },
  },
};

// --- STATE MANAGEMENT ---
const state = {
  isPlaying: false,
  mode: "classic",
  score: 0,
  highScores: JSON.parse(localStorage.getItem("true_color_scores")) || {
    classic: 0,
    rush: 0,
    grid: 0,
    reverse: 0,
  },
  timeLeft: 0,
  timerId: null,
  gameSpeed: 1,
  currentRound: { target: null, choices: [] },
  audioCtx: null,
  isSoundOn: true,
};

// --- DOM ELEMENTS ---
const screens = {
  start: document.getElementById("start-screen"),
  game: document.getElementById("game-screen"),
  over: document.getElementById("game-over-screen"),
};

const dom = {
  score: document.getElementById("score-display"),
  timerText: document.getElementById("timer-text"),
  timerFill: document.getElementById("timer-fill"),
  mainWord: document.getElementById("main-word"),
  wordArea: document.getElementById("word-display-area"),
  gridArea: document.getElementById("grid-display-area"),
  grid: document.getElementById("color-grid"),
  controls: document.getElementById("button-controls"),
  finalScore: document.getElementById("final-score"),
  bestScore: document.getElementById("best-score"),
  recordBadge: document.getElementById("new-record-badge"),
  feedback: document.getElementById("feedback-overlay"),
  buttons: document.querySelectorAll(".color-btn"),
  toggleSound: document.getElementById("sound-toggle"),
  toggleGameSound: document.getElementById("game-sound-toggle"), // New
  homeBtns: document.querySelectorAll("#home-btn, #back-home-btn"),
  homeHighScore: document.getElementById("home-high-score"), // High Score on Start Screen
};

// --- ICONS ---
const ICONS = {
  soundOn: `<i class='bx bxs-volume-full'></i>`,
  soundOff: `<i class='bx bxs-volume-mute'></i>`,
};

// --- INITIALIZATION ---
function init() {
  // Mode Selection with Animation
  document.querySelectorAll(".mode-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      startGame(btn.dataset.mode);
    });
  });

  // Control Buttons
  dom.buttons.forEach((btn) => {
    btn.addEventListener("click", (e) =>
      handleInput(e.target.dataset.color || ""),
    );
    // Touch start for immediate reaction on mobile
    btn.addEventListener(
      "touchstart",
      (e) => {
        e.preventDefault();
        handleInput(e.target.dataset.color || "");
      },
      { passive: false },
    );
  });

  // Navigation
  document
    .getElementById("play-again-btn")
    .addEventListener("click", () => startGame(state.mode));

  // Handle multiple home buttons
  dom.homeBtns.forEach((btn) => {
    btn.addEventListener("click", showStartScreen);
  });

  // Settings
  dom.toggleSound.addEventListener("click", toggleSound);
  dom.toggleGameSound.addEventListener("click", toggleSound); // New listener

  // Initialize Audio Context on first interaction
  const startAudio = () => {
    initAudio();
    document.body.removeEventListener("click", startAudio);
    document.body.removeEventListener("touchstart", startAudio);
  };
  document.body.addEventListener("click", startAudio);
  document.body.addEventListener("touchstart", startAudio);

  updateHomeHighScore();
}

function initAudio() {
  if (!state.audioCtx) {
    state.audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  } else if (state.audioCtx.state === "suspended") {
    state.audioCtx.resume();
  }
}

// --- GAME LOGIC ---

function startGame(mode) {
  state.mode = mode;
  state.score = 0;
  state.isPlaying = true;
  state.timeLeft = CONFIG.modes[mode].time;

  showScreen("game");
  setupLayout(mode);
  updateScoreUI(); // Reset score to 0
  nextRound();

  if (state.timerId) clearInterval(state.timerId);
  state.timerId = setInterval(gameLoop, 100);
}

function setupLayout(mode) {
  // Force visibility states style direct manipulation to ensure no class issues
  if (mode === "grid") {
    dom.wordArea.classList.remove("hidden");
    dom.wordArea.style.display = "flex";

    dom.gridArea.classList.remove("hidden");
    dom.gridArea.style.display = "flex";

    dom.controls.classList.add("hidden");
    dom.controls.style.display = "none";

    // Adjust Word Size for Grid Mode if needed (make it smaller?)
    // dom.mainWord.style.fontSize = '3rem';
  } else {
    dom.wordArea.classList.remove("hidden");
    dom.wordArea.style.display = "flex";

    dom.gridArea.classList.add("hidden");
    dom.gridArea.style.display = "none";

    dom.controls.classList.remove("hidden");
    dom.controls.style.display = "block"; // or grid/flex via CSS class, let's just remove hidden
  }
}

function nextRound() {
  if (!state.isPlaying) return;

  let availableColors = [...CONFIG.colors]; // Copy basics

  // Grid Mode MUST have extended colors to support 9 unique cells
  if (state.mode === "grid") {
    availableColors = [...CONFIG.colors, ...CONFIG.extendedColors];
  }
  // Difficulty scaling for other modes
  else if (state.score >= 15) {
    availableColors = [...CONFIG.colors, ...CONFIG.extendedColors];
  }

  if (state.mode === "classic" || state.mode === "rush") {
    generateStroopRound(availableColors, false);
  } else if (state.mode === "reverse") {
    generateStroopRound(availableColors, true);
  } else if (state.mode === "grid") {
    generateGridRound(availableColors);
  }

  if (state.mode === "rush") {
    const reduction = Math.min(state.score * 0.05, 1.8);
    state.timeLeft = 3.0 - reduction;
    if (state.timeLeft < 1.2) state.timeLeft = 1.2;
    updateTimerUI();
  }
}

function generateStroopRound(colors, isReverse) {
  const wordColorObj = getRandomItem(colors);
  // 40% chance of match to trick brain
  const inkColorObj =
    Math.random() > 0.6 ? wordColorObj : getRandomItem(colors);

  dom.mainWord.textContent = wordColorObj.name;
  dom.mainWord.style.color = inkColorObj.hex;

  state.currentRound.target = isReverse ? wordColorObj.name : inkColorObj.name;

  // Generate Options
  let uniqueColors = [...colors]; // Copy
  let options = [state.currentRound.target];

  // Fill distinct options
  while (options.length < 4) {
    let c = getRandomItem(uniqueColors).name;
    if (!options.includes(c)) options.push(c);
    // Optimization: remove picked color from uniqueColors to avoid re-picking loop?
    // Array is small, random check is fine.
  }
  options = shuffleArray(options);

  // Map to buttons
  const buttons = Array.from(dom.controls.querySelectorAll("button"));
  buttons.forEach((btn, i) => {
    btn.className = "color-btn"; // Reset
    const cObj = colors.find((c) => c.name === options[i]) || colors[0];

    // Match user Color Code request exactly: No CSS class interference
    btn.style.backgroundColor = cObj.hex;
    btn.style.boxShadow = `0 8px 20px ${hexToRgba(cObj.hex, 0.4)}`;
    btn.innerHTML = ""; // removed icon logic from previous CSS class approach if any

    btn.dataset.color = options[i];
  });
}

function generateGridRound(allColors) {
  // 1. Select 9 UNIQUE colors for the grid
  // allColors array has 12 items (6 basic + 6 extended)
  const shuffledPool = shuffleArray([...allColors]);
  const gridColors = shuffledPool.slice(0, 9);

  // 2. Pick a Target from these 9
  const targetObj = getRandomItem(gridColors);

  // 3. Set up the Word (Text = Target Name, Ink = Random Confusing Color)
  // Ink can be ANY color from the full 12 set for maximum confusion
  const confusingInk = getRandomItem(allColors);

  dom.mainWord.textContent = targetObj.name;
  dom.mainWord.style.color = confusingInk.hex;

  state.currentRound.target = targetObj.name;

  // 4. Render Grid
  dom.grid.innerHTML = "";

  // Grid is already shuffled via shuffledPool logic, but let's re-shuffle just to be sure layout is random
  // (though taking first 9 of a shuffled array is already random set, their order is also random)

  gridColors.forEach((cObj) => {
    const div = document.createElement("div");
    div.className = "grid-cell";

    div.style.backgroundColor = cObj.hex;
    div.style.boxShadow = `0 4px 15px ${hexToRgba(cObj.hex, 0.4)}`;
    // Ensure visible border for similar colors
    div.style.border = `1px solid ${hexToRgba(cObj.hex, 0.5)}`;

    div.onclick = () => handleInput(cObj.name);
    div.ontouchstart = (e) => {
      e.preventDefault();
      handleInput(cObj.name);
    };

    dom.grid.appendChild(div);
  });
}

function handleInput(answer) {
  if (!state.isPlaying) return;

  const isCorrect = answer === state.currentRound.target;

  if (isCorrect) {
    playSound("success");
    state.score += CONFIG.modes[state.mode].scoreWin;
    flashFeedback("correct");
    nextRound();
  } else {
    playSound("error");
    shakeScreen();
    flashFeedback("wrong");

    if (state.mode === "rush") {
      endGame();
    } else {
      state.score += CONFIG.modes[state.mode].scoreLoss;
    }
  }

  updateScoreUI();
}

function gameLoop() {
  if (!state.isPlaying) return;

  state.timeLeft -= 0.1;
  updateTimerUI();

  if (state.timeLeft <= 0) {
    state.timeLeft = 0;
    endGame();
  }
}

function updateScoreUI() {
  dom.score.textContent = state.score;
}

function updateTimerUI() {
  let maxTime = CONFIG.modes[state.mode].time;
  if (state.mode === "rush") maxTime = 3.0;

  const pct = (state.timeLeft / maxTime) * 100;
  dom.timerFill.style.width = `${Math.max(0, pct)}%`;
  // dom.timerText.textContent = `${state.timeLeft.toFixed(1)}s`; // Removed text for cleaner UI? Or keep it?
  // User asked for "Neon Cipher" style, which usually hides numbers. Let's keep the bar cleanest.
  // Or maybe keep text but make it subtle.
}

function endGame() {
  state.isPlaying = false;
  clearInterval(state.timerId);

  const currentMode = state.mode;
  const oldBest = state.highScores[currentMode];
  let isNewRecord = false;

  if (state.score > oldBest) {
    state.highScores[currentMode] = state.score;
    localStorage.setItem("true_color_scores", JSON.stringify(state.highScores));
    isNewRecord = true;
  }

  dom.finalScore.textContent = state.score;
  dom.bestScore.textContent = state.highScores[currentMode];
  dom.recordBadge.classList.toggle("hidden", !isNewRecord);

  showScreen("over");
  playSound("gameover");
}

// --- UTILS ---

function showScreen(screenName) {
  Object.values(screens).forEach((s) => s.classList.remove("active"));
  screens[screenName].classList.add("active");
}

function showStartScreen() {
  updateHomeHighScore();
  showScreen("start");
}

function updateHomeHighScore() {
  if (!dom.homeHighScore) return;
  const maxScore = Math.max(0, ...Object.values(state.highScores));
  dom.homeHighScore.textContent = maxScore;

  // Optional: Add glow effect if high score is impressive
  if (maxScore > 20) {
    dom.homeHighScore.style.textShadow = "0 0 25px var(--accent-color)";
  }
}

function shakeScreen() {
  const el = document.querySelector(".app-container");
  el.classList.add("shake");
  setTimeout(() => el.classList.remove("shake"), 400);
  if (navigator.vibrate) navigator.vibrate(200);
}

function flashFeedback(type) {
  dom.feedback.className = `feedback-overlay ${type}`;
  setTimeout(() => (dom.feedback.className = "feedback-overlay"), 200);
}

function getRandomItem(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function shuffleArray(array) {
  for (let i = array.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [array[i], array[j]] = [array[j], array[i]];
  }
  return array;
}

function hexToRgba(hex, alpha) {
  if (!hex || typeof hex !== "string" || !hex.startsWith("#"))
    return `rgba(255, 255, 255, ${alpha})`;
  try {
    const r = parseInt(hex.slice(1, 3), 16);
    const g = parseInt(hex.slice(3, 5), 16);
    const b = parseInt(hex.slice(5, 7), 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  } catch (e) {
    return `rgba(255, 255, 255, ${alpha})`;
  }
}

// --- AUDIO (Synthesized) ---
function playSound(type) {
  if (!state.isSoundOn || !state.audioCtx) return;

  const ctx = state.audioCtx;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.connect(gain);
  gain.connect(ctx.destination);

  const now = ctx.currentTime;

  if (type === "success") {
    osc.type = "sine";
    osc.frequency.setValueAtTime(800, now);
    osc.frequency.exponentialRampToValueAtTime(1600, now + 0.1);
    gain.gain.setValueAtTime(0.2, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.1);
    osc.start(now);
    osc.stop(now + 0.1);
  } else if (type === "error") {
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(150, now);
    osc.frequency.linearRampToValueAtTime(50, now + 0.3);
    gain.gain.setValueAtTime(0.3, now);
    gain.gain.linearRampToValueAtTime(0.01, now + 0.3);
    osc.start(now);
    osc.stop(now + 0.3);
  } else if (type === "gameover") {
    osc.type = "triangle";
    osc.frequency.setValueAtTime(400, now);
    osc.frequency.linearRampToValueAtTime(100, now + 0.8);
    gain.gain.setValueAtTime(0.3, now);
    gain.gain.linearRampToValueAtTime(0.01, now + 0.8);
    osc.start(now);
    osc.stop(now + 0.8);
  }
}

function toggleSound() {
  state.isSoundOn = !state.isSoundOn;
  const icon = state.isSoundOn ? ICONS.soundOn : ICONS.soundOff;
  const opacity = state.isSoundOn ? "1" : "0.6";

  dom.toggleSound.innerHTML = icon;
  dom.toggleSound.style.opacity = opacity;

  if (dom.toggleGameSound) {
    dom.toggleGameSound.innerHTML = icon;
    dom.toggleGameSound.style.opacity = opacity;
  }
}

// Start
init();
