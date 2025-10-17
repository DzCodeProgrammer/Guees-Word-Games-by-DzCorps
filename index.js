/* =========================
   Guess Word Game - improved version (with fallback & dynamic loader)
   Replace previous index.js with this file content
   ========================= */

/* -------- Constants & DOM refs -------- */
const LS_KEYS = {
  games: 'gtw_games',
  wins: 'gtw_wins',
  difficulty: 'gtw_difficulty',
  theme: 'gtw_theme'
};
const CLASS_HIDDEN = 'hidden';

const DIFFICULTY_SETTINGS = {
  easy: { big: 10, small: 8, allowShortWords: true },
  medium: { big: 8, small: 6, allowShortWords: true },
  hard: { big: 6, small: 4, allowShortWords: false }
};

/* DOM */
const wordContainer = document.querySelector(".word");
const hintTag = document.querySelector(".hint span");
const guessLeftSpan = document.querySelector(".guess span");
const mistakesSpan = document.querySelector(".wrong span");
const resetBtn = document.querySelector(".reset");
const hintBtn = document.querySelector(".showhint");
const hintElement = document.querySelector(".hint");
const typeInput = document.querySelector(".type-input");
const modal = document.getElementById('gameModal');
const modalTitle = modal.querySelector('.modal-title');
const modalBody = modal.querySelector('.modal-body');
const modalPlay = modal.querySelector('.modal-play');
const gamesEl = document.querySelector('.stats .games');
const winsEl = document.querySelector('.stats .wins');
const difficultySelect = document.getElementById('difficulty');
const themeSelect = document.getElementById('theme');
const toastEl = document.getElementById('toast');
const soundToggleBtn = document.getElementById('soundToggle');
const presetButtons = Array.from(document.querySelectorAll('.preset-btn'));

/* dynamic state */
let word = '';
let incorrectLetters = [];
let correctLetters = [];
let maxGuesses = 0;
let games = 0, wins = 0;
let currentDifficulty = 'medium';
let soundEnabled = true;
let audioCtx = null;

function initAudio() {
  if (audioCtx) return;
  try {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  } catch (e) {
    audioCtx = null;
    console.warn('WebAudio not supported', e);
  }
}

function playBeep({ type = 'blip', duration = 0.06, freq = 440, vol = 0.12 } = {}) {
  if (!soundEnabled) return;
  initAudio();
  if (!audioCtx) return;
  try {
    const o = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    o.type = type === 'wrong' ? 'sawtooth' : (type === 'good' ? 'triangle' : 'sine');
    o.frequency.setValueAtTime(freq, audioCtx.currentTime);
    g.gain.setValueAtTime(vol, audioCtx.currentTime);
    o.connect(g);
    g.connect(audioCtx.destination);
    o.start();
    g.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
    o.stop(audioCtx.currentTime + duration + 0.02);
  } catch (e) { /* ignore play errors */ }
}

/* -------- LocalStorage wrappers -------- */
function saveToLocal(key, val) {
  try {
    localStorage.setItem(key, String(val));
  } catch (e) {
    console.warn('Local storage save failed for', key, e);
  }
}
function loadFromLocal(key, fallback) {
  try {
    const v = localStorage.getItem(key);
    return v === null ? fallback : v;
  } catch (e) {
    console.warn('Local storage load failed for', key, e);
    return fallback;
  }
}

/* -------- Helpers -------- */
function showToast(message, ms = 1200) {
  if (!toastEl) return;
  toastEl.textContent = message;
  toastEl.classList.add('show');
  toastEl.setAttribute('aria-live', 'polite');
  setTimeout(() => toastEl.classList.remove('show'), ms);
}

function getFilteredWordList() {
  if (!Array.isArray(window.wordList)) return [];
  if (currentDifficulty === 'hard') {
    return window.wordList.filter(w => typeof w.word === 'string' && w.word.length >= 5);
  } else {
    return window.wordList.slice();
  }
}

function pickRandom(arr) {
  if (!arr || arr.length === 0) return null;
  return arr[Math.floor(Math.random() * arr.length)];
}

function createWordInputs(len) {
  wordContainer.innerHTML = '';
  for (let i = 0; i < len; i++) {
    const input = document.createElement('input');
    input.type = 'text';
    input.disabled = true;
    input.setAttribute('aria-hidden', 'true');
    wordContainer.appendChild(input);
  }
}

function updateStatsUI() {
  gamesEl.innerText = games;
  winsEl.innerText = wins;
}

function showHintElement() {
  hintElement.style.display = "block";
  hintElement.style.opacity = "1";
}

function showModal(title, body) {
  modalTitle.innerText = title;
  modalBody.innerText = body;
  modal.classList.remove(CLASS_HIDDEN);
  modal.setAttribute('aria-hidden', 'false');
  // focus safe element in modal
  setTimeout(()=> modalPlay.focus(), 20);
}

function hideModal() {
  if (!modal) return;
  modal.classList.add(CLASS_HIDDEN);
  modal.setAttribute('aria-hidden', 'true');
  // restore focus to input
  try { typeInput.focus(); } catch(e){}
}

function flashCorrectLetter(letter) {
  const inputs = Array.from(wordContainer.querySelectorAll('input'));
  inputs.forEach((inp, idx) => {
    if (word[idx] === letter) {
      inp.classList.add('correct');
      setTimeout(() => inp.classList.remove('correct'), 700);
        inp.classList.add('revealed');
        setTimeout(() => inp.classList.remove('revealed'), 900);
    }
  });
    playBeep({ type: 'good', freq: 740, duration: 0.08, vol: 0.08 });
}

function flashWrong() {
  const parent = mistakesSpan.parentElement;
  parent.classList.add('wrong-anim');
  setTimeout(() => parent.classList.remove('wrong-anim'), 700);
  playBeep({ type: 'wrong', freq: 180, duration: 0.12, vol: 0.14 });
}

function flashAlready() {
  guessLeftSpan.classList.add('already');
  setTimeout(() => guessLeftSpan.classList.remove('already'), 700);
  playBeep({ type: 'blip', freq: 420, duration: 0.06, vol: 0.06 });
}

function revealWord() {
  const inputs = wordContainer.querySelectorAll('input');
  for (let i = 0; i < word.length; i++) {
    inputs[i].value = word[i];
  }
}

/* -------- Fallback & dynamic loader for words-db.js -------- */

/* Provide a small fallback list to keep the app usable if words-db.js is absent or broken */
function applyFallbackWordList() {
  window.wordList = [
    { word: "apple", hint: "a fruit" },
    { word: "code", hint: "related to programming" },
    { word: "ocean", hint: "large water body" }
  ];
  console.warn('Applied fallback wordList (debug).');
  try { showToast('Using fallback word list (debug).'); } catch(e){}
}

/* Try to ensure window.wordList exists. If missing, attempt to dynamically load "words-db.js".
   If that fails, apply fallback. This returns a Promise that resolves when done. */
function ensureWordListLoaded() {
  return new Promise((resolve) => {
    if (Array.isArray(window.wordList) && window.wordList.length > 0) {
      console.log('wordList already available, length =', window.wordList.length);
      resolve();
      return;
    }

    // Try dynamic load of words-db.js (only if not defined). This helps if script order was wrong.
    const scriptUrl = 'words-db.js';
    let triedLoad = false;

    // Create script element to try load
    const s = document.createElement('script');
    s.src = scriptUrl;
    s.async = true;

    s.onload = () => {
      triedLoad = true;
      if (Array.isArray(window.wordList) && window.wordList.length > 0) {
        console.log('Dynamically loaded words-db.js, length =', window.wordList.length);
        resolve();
      } else {
        console.warn('Dynamically loaded words-db.js but wordList is not defined or empty.');
        applyFallbackWordList();
        resolve();
      }
    };
    s.onerror = () => {
      console.warn('Failed to dynamically load words-db.js from', scriptUrl);
      applyFallbackWordList();
      resolve();
    };

    // Append script to head to try load. If file is already present (and executed), this will still append but onload may fire after immediate.
    document.head.appendChild(s);

    // Safety: if neither onload/onerror triggers quickly (rare), set a timeout to fallback
    setTimeout(() => {
      if (!triedLoad && !(Array.isArray(window.wordList) && window.wordList.length > 0)) {
        // Probably 404 or blocked, ensure fallback
        console.warn('Timeout waiting for words-db.js - applying fallback.');
        applyFallbackWordList();
        resolve();
      }
    }, 1200);
  });
}

/* -------- Main game logic -------- */

function startNewGame() {
  hideModal();
  hintElement.style.display = "none";
  hintElement.style.opacity = "0";

  currentDifficulty = loadFromLocal(LS_KEYS.difficulty, 'medium');
  if (difficultySelect) difficultySelect.value = currentDifficulty;

  const pool = getFilteredWordList();
  if (!pool || pool.length === 0) {
    // If we reach here despite ensureWordListLoaded, show helpful modal and disable inputs
    showModal('No Words Available',
      'The word database is empty or unavailable. Please check console (F12 → Console / Network) and ensure words-db.js defines `wordList` and is reachable.'
    );
    typeInput.disabled = true;
    resetBtn.disabled = true;
    hintBtn.disabled = true;
    return;
  }

  const ran = pickRandom(pool);
  if (!ran || typeof ran.word !== 'string') {
    showModal('Invalid Word Data', 'Selected word data appears invalid. Please check words-db.js.');
    return;
  }

  word = ran.word.toLowerCase();
  incorrectLetters = [];
  correctLetters = [];

  const cfg = DIFFICULTY_SETTINGS[currentDifficulty] || DIFFICULTY_SETTINGS.medium;
  maxGuesses = word.length >= 5 ? cfg.big : cfg.small;

  hintTag.innerText = ran.hint || '';
  guessLeftSpan.innerText = maxGuesses;
  mistakesSpan.innerText = incorrectLetters.join(', ');

  updateStatsUI();
  createWordInputs(word.length);

  typeInput.disabled = false;
  typeInput.value = '';
  typeInput.focus();
}

function checkWinCondition() {
  const filled = Array.from(wordContainer.querySelectorAll('input')).every(inp => inp.value);
  return filled;
}

function handleInput(e) {
  const key = (e.key || (e.target && e.target.value) || '').toLowerCase();
  if (!key) return;
  if (!/^[a-z]$/.test(key)) {
    showToast('Please type a single letter (a-z)');
    if (e.target && e.target === typeInput) typeInput.value = '';
    return;
  }

  if (incorrectLetters.includes(key) || correctLetters.includes(key)) {
    showToast('Already guessed!');
    flashAlready();
    if (e.target && e.target === typeInput) typeInput.value = '';
    return;
  }

  if (word.includes(key)) {
    const inputs = wordContainer.querySelectorAll('input');
    for (let i = 0; i < word.length; i++) {
      if (word[i] === key) inputs[i].value = key;
    }
    correctLetters.push(key);
    flashCorrectLetter(key);
  } else {
    maxGuesses--;
    incorrectLetters.push(key);
    mistakesSpan.innerText = incorrectLetters.join(', ');
    flashWrong();
  }

  guessLeftSpan.innerText = maxGuesses;

  if (e.target && e.target === typeInput) typeInput.value = '';

  if (checkWinCondition()) {
    wins++;
    games++;
    saveStats();
    updateStatsUI();
    showModal('You Win!', `Congrats! You found the word ${word.toUpperCase()}`);
    return;
  }
  if (maxGuesses < 1) {
    games++;
    saveStats();
    updateStatsUI();
    revealWord();
    showModal('Game Over', `No remaining guesses. The word was ${word.toUpperCase()}`);
    return;
  }
}

/* -------- Stats and persistence -------- */
function saveStats() {
  saveToLocal(LS_KEYS.games, games);
  saveToLocal(LS_KEYS.wins, wins);
}
function loadStats() {
  const g = parseInt(loadFromLocal(LS_KEYS.games, '0'), 10);
  const w = parseInt(loadFromLocal(LS_KEYS.wins, '0'), 10);
  games = Number.isNaN(g) ? 0 : g;
  wins = Number.isNaN(w) ? 0 : w;
  const savedDifficulty = loadFromLocal(LS_KEYS.difficulty, 'medium');
  if (savedDifficulty) currentDifficulty = savedDifficulty;
  const savedTheme = loadFromLocal(LS_KEYS.theme, '');
  if (savedTheme && themeSelect) {
    themeSelect.value = savedTheme;
    applyTheme(savedTheme);
  }
  // sound preference
  const savedSound = loadFromLocal('gtw_sound', '1');
  soundEnabled = savedSound !== '0';
  if (soundToggleBtn) {
    soundToggleBtn.setAttribute('aria-pressed', String(soundEnabled));
    soundToggleBtn.textContent = soundEnabled ? '🔊' : '🔈';
  }
}

/* -------- Theme application -------- */
function applyTheme(theme) {
  // smooth cross-fade between themes
  document.documentElement.classList.add('theme-transition');
  document.documentElement.setAttribute('data-theme', theme);
  setTimeout(()=> document.documentElement.classList.remove('theme-transition'), 300);
}

/* -------- Event listeners centralization -------- */
function initEventListeners() {
  resetBtn.addEventListener('click', () => {
    games = 0; wins = 0;
    saveStats();
    updateStatsUI();
    startNewGame();
  });

  hintBtn.addEventListener('click', showHintElement);

  typeInput.addEventListener('input', (e) => {
    const val = e.target.value;
    const last = val ? val[val.length - 1] : '';
    handleInput({ key: last, target: e.target });
    e.target.value = '';
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !modal.classList.contains(CLASS_HIDDEN)) {
      hideModal();
      startNewGame();
      return;
    }
    if (e.key === 'Escape' && !modal.classList.contains(CLASS_HIDDEN)) {
      hideModal();
      return;
    }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key && e.key.length === 1 && /^[a-z]$/i.test(e.key)) {
      handleInput({ key: e.key });
    }
  });

  wordContainer.addEventListener('click', () => typeInput.focus());

  modalPlay.addEventListener('click', () => {
    hideModal();
    startNewGame();
  });

  if (difficultySelect) {
    difficultySelect.addEventListener('change', (e) => {
      currentDifficulty = e.target.value;
      saveToLocal(LS_KEYS.difficulty, currentDifficulty);
      startNewGame();
    });
  }

  if (themeSelect) {
    themeSelect.addEventListener('change', (e) => {
      const selectedTheme = e.target.value;
      applyTheme(selectedTheme);
      saveToLocal(LS_KEYS.theme, selectedTheme);
    });
  }

  // theme presets click handlers
  if (presetButtons && presetButtons.length) {
    presetButtons.forEach(btn => {
      btn.addEventListener('click', (ev) => {
        const t = btn.getAttribute('data-theme') || '';
        // update UI
        if (themeSelect) themeSelect.value = t;
        applyTheme(t);
        saveToLocal(LS_KEYS.theme, t);
        // update active state
        presetButtons.forEach(b => b.setAttribute('aria-pressed', 'false'));
        btn.setAttribute('aria-pressed', 'true');
      });
    });
  }

  if (soundToggleBtn) {
    soundToggleBtn.addEventListener('click', () => {
      soundEnabled = !soundEnabled;
      soundToggleBtn.setAttribute('aria-pressed', String(soundEnabled));
      soundToggleBtn.textContent = soundEnabled ? '🔊' : '🔈';
      saveToLocal('gtw_sound', soundEnabled ? '1' : '0');
      // warm up audio context on enable
      if (soundEnabled) initAudio();
    });
  }
}

/* -------- init (async to ensure wordList loaded) -------- */
async function init() {
  await ensureWordListLoaded(); // try to load words-db.js or fallback before starting
  loadStats();
  updateStatsUI();
  if (difficultySelect) difficultySelect.value = currentDifficulty;
  initEventListeners();
  // mark active preset button according to saved theme
  const savedTheme = loadFromLocal(LS_KEYS.theme, '');
  if (presetButtons && presetButtons.length) {
    presetButtons.forEach(b => {
      const t = b.getAttribute('data-theme') || '';
      b.setAttribute('aria-pressed', t === savedTheme ? 'true' : 'false');
    });
  }
  startNewGame();
}

/* -------- Digital Clock -------- */
function updateClock() {
  const clockEl = document.getElementById('digitalClock');
  if (!clockEl) return;
  const now = new Date();
  const timeString = now.toLocaleTimeString('en-US', {
    hour12: false,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit'
  });
  clockEl.textContent = timeString;
}

document.addEventListener('DOMContentLoaded', () => {
  init();
  updateClock();
  setInterval(updateClock, 1000);
});
