import './style.css';
import { playChime, playWhoosh, initAudio } from './audio.js';
import { initDb, onDataChanged, savePlayer, deletePlayer, updatePlayerScore, resetAllScores } from './db.js';

// Elements
const playerList = document.getElementById('player-list');
const hamburgerBtn = document.getElementById('hamburger-btn');
const closeMenuBtn = document.getElementById('close-menu-btn');
const menuOverlay = document.getElementById('menu-overlay');
const hamburgerMenu = document.getElementById('hamburger-menu');

const themeToggle = document.getElementById('theme-toggle');
const soundToggle = document.getElementById('sound-toggle');
const incrementToggle = document.getElementById('increment-toggle');

const addPlayerBtn = document.getElementById('add-player-btn');
const resetScoresBtn = document.getElementById('reset-scores-btn');
const sortOrderBtn = document.getElementById('sort-order-btn');

const playerModal = document.getElementById('player-modal');
const modalTitle = document.getElementById('modal-title');
const playerNameInput = document.getElementById('player-name-input');
const colorPicker = document.getElementById('color-picker');
const modalSaveBtn = document.getElementById('modal-save-btn');
const modalCancelBtn = document.getElementById('modal-cancel-btn');
const modalDeleteBtn = document.getElementById('modal-delete-btn');

const confirmModal = document.getElementById('confirm-modal');
const confirmTitle = document.getElementById('confirm-title');
const confirmMessage = document.getElementById('confirm-message');
const confirmCancelBtn = document.getElementById('confirm-cancel-btn');
const confirmOkBtn = document.getElementById('confirm-ok-btn');

const scoreModal = document.getElementById('score-modal');
const scoreModalTitle = document.getElementById('score-modal-title');
const playerScoreInput = document.getElementById('player-score-input');
const scoreModalSaveBtn = document.getElementById('score-modal-save-btn');
const scoreModalCancelBtn = document.getElementById('score-modal-cancel-btn');
let editingScorePlayerId = null;

// State
let players = [];
let sortMode = 'desc'; // 'desc', 'asc', 'original'
let settings = {
  theme: 'dark',
  sound: true,
  increment5: false
};
let editingPlayerId = null;

// Temporary score tracking
const activeCounters = {}; // { playerId: { timer, delta } }

// Predefined colors (Vibrant)
const colors = [
  '#ef4444', '#f97316', '#eab308', '#84cc16', 
  '#22c55e', '#14b8a6', '#06b6d4', '#3b82f6', 
  '#6366f1', '#8b5cf6', '#d946ef', '#ec4899'
];
let selectedColor = colors[0];

// Initialization
function init() {
  loadSettings();
  applySettings();
  setupEventListeners();
  setupColorPicker();

  document.addEventListener('pointerdown', initAudio, { once: true });
  document.addEventListener('keydown', initAudio, { once: true });

  onDataChanged((data) => {
    if (data.length === 0 && !localStorage.getItem('scorekeeper_initialized')) {
      localStorage.setItem('scorekeeper_initialized', 'true');
      
      const now = Date.now();
      const defaultPlayers = [
        { id: now.toString() + '1', name: 'Inky', color: colors[6], score: 0, createdAt: now }, // Cyan
        { id: now.toString() + '2', name: 'Blinky', color: colors[0], score: 0, createdAt: now }, // Red
        { id: now.toString() + '3', name: 'Clyde', color: colors[1], score: 0, createdAt: now } // Orange
      ];
      
      defaultPlayers.forEach(p => savePlayer(p));
      return; // Will trigger another onDataChanged
    }
    localStorage.setItem('scorekeeper_initialized', 'true');
    players = data;
    renderPlayers();
  });

  initDb();
}

function loadSettings() {
  const saved = localStorage.getItem('scorekeeper_settings');
  if (saved) {
    settings = { ...settings, ...JSON.parse(saved) };
  }
}

function saveSettings() {
  localStorage.setItem('scorekeeper_settings', JSON.stringify(settings));
}

function applySettings() {
  document.documentElement.setAttribute('data-theme', settings.theme);
  themeToggle.checked = settings.theme === 'dark';
  soundToggle.checked = settings.sound;
  incrementToggle.checked = settings.increment5;
}

function setupEventListeners() {
  // Menu
  hamburgerBtn.addEventListener('click', openMenu);
  closeMenuBtn.addEventListener('click', closeMenu);
  menuOverlay.addEventListener('click', closeMenu);

  // Toggles
  themeToggle.addEventListener('change', (e) => {
    settings.theme = e.target.checked ? 'dark' : 'light';
    applySettings();
    saveSettings();
  });
  soundToggle.addEventListener('change', (e) => {
    settings.sound = e.target.checked;
    saveSettings();
  });
  incrementToggle.addEventListener('change', (e) => {
    settings.increment5 = e.target.checked;
    saveSettings();
  });

  // Bottom Actions
  addPlayerBtn.addEventListener('click', () => openModal());
  resetScoresBtn.addEventListener('click', async () => {
    const confirmed = await showConfirmDialog("Reset Scores", "Are you sure you want to reset all scores to 0?");
    if (confirmed) {
      resetAllScores();
    }
  });
  sortOrderBtn.addEventListener('click', cycleSortMode);

  // Modal Actions
  modalCancelBtn.addEventListener('click', closeModal);
  modalSaveBtn.addEventListener('click', saveCurrentPlayer);
  modalDeleteBtn.addEventListener('click', deleteCurrentPlayer);

  // Score Modal Actions
  scoreModalCancelBtn.addEventListener('click', closeScoreModal);
  scoreModalSaveBtn.addEventListener('click', saveCustomScore);
  playerScoreInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      saveCustomScore();
    }
  });

  window.addEventListener('resize', updateScoreColumnWidth);
}

function setupColorPicker() {
  colorPicker.innerHTML = '';
  colors.forEach(c => {
    const swatch = document.createElement('div');
    swatch.className = 'color-swatch';
    swatch.style.backgroundColor = c;
    swatch.addEventListener('click', () => {
      selectedColor = c;
      updateColorSelection();
    });
    colorPicker.appendChild(swatch);
  });
}

function updateColorSelection() {
  Array.from(colorPicker.children).forEach(swatch => {
    if (swatch.style.backgroundColor === selectedColor || rgb2hex(swatch.style.backgroundColor) === selectedColor) {
      swatch.classList.add('selected');
    } else {
      swatch.classList.remove('selected');
    }
  });
}

// Convert rgb(r,g,b) to hex for comparison if needed
function rgb2hex(rgb) {
  if (rgb.search("rgb") === -1) return rgb;
  const match = rgb.match(/^rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*(\d+(?:\.\d+)?))?\)$/);
  if (!match) return rgb;
  function hex(x) { return ("0" + parseInt(x).toString(16)).slice(-2); }
  return "#" + hex(match[1]) + hex(match[2]) + hex(match[3]);
}

// Menu
function openMenu() {
  hamburgerMenu.classList.remove('closed');
  menuOverlay.classList.remove('hidden');
}

function closeMenu() {
  hamburgerMenu.classList.add('closed');
  menuOverlay.classList.add('hidden');
}

// Modal
function openModal(player = null) {
  if (player) {
    editingPlayerId = player.id;
    modalTitle.textContent = 'Edit Player';
    playerNameInput.value = player.name;
    selectedColor = player.color;
    modalDeleteBtn.classList.remove('hidden');
  } else {
    editingPlayerId = null;
    modalTitle.textContent = 'Add Player';
    playerNameInput.value = '';
    selectedColor = colors[Math.floor(Math.random() * colors.length)];
    modalDeleteBtn.classList.add('hidden');
  }
  updateColorSelection();
  playerModal.showModal();
}

function closeModal() {
  playerModal.close();
}

function saveCurrentPlayer() {
  const rawName = playerNameInput.value.trim();
  if (!rawName) return;
  
  // Auto-capitalize properly (e.g., "john DOE" -> "John Doe")
  const name = rawName.toLowerCase().replace(/\b\w/g, l => l.toUpperCase());
  
  const player = {
    id: editingPlayerId,
    name,
    color: selectedColor,
    score: editingPlayerId ? players.find(p => p.id === editingPlayerId).score : 0
  };
  savePlayer(player);
  closeModal();
}

async function deleteCurrentPlayer() {
  if (editingPlayerId) {
    const confirmed = await showConfirmDialog("Delete Player", "Are you sure you want to delete this player?", true);
    if (confirmed) {
      deletePlayer(editingPlayerId);
      closeModal();
    }
  }
}

// Custom Confirm Dialog
function showConfirmDialog(title, message, isDanger = false) {
  return new Promise((resolve) => {
    confirmTitle.textContent = title;
    confirmMessage.textContent = message;
    
    if (isDanger) {
      confirmOkBtn.classList.remove('success');
      confirmOkBtn.classList.add('danger');
    } else {
      confirmOkBtn.classList.remove('danger');
      confirmOkBtn.classList.add('success');
    }

    const cleanup = () => {
      confirmCancelBtn.removeEventListener('click', onCancel);
      confirmOkBtn.removeEventListener('click', onOk);
      confirmModal.close();
    };

    const onCancel = () => { cleanup(); resolve(false); };
    const onOk = () => { cleanup(); resolve(true); };

    confirmCancelBtn.addEventListener('click', onCancel);
    confirmOkBtn.addEventListener('click', onOk);

    confirmModal.showModal();
  });
}

// Score Modal Functions
function openScoreModal(player) {
  if (activeCounters[player.id]) {
    commitScore(player);
  }
  editingScorePlayerId = player.id;
  scoreModalTitle.textContent = `Set Score - ${player.name}`;
  playerScoreInput.value = player.score;
  scoreModal.showModal();
  setTimeout(() => {
    playerScoreInput.focus();
    playerScoreInput.select();
  }, 50);
}

function closeScoreModal() {
  scoreModal.close();
  editingScorePlayerId = null;
}

function saveCustomScore() {
  if (!editingScorePlayerId) return;
  const p = players.find(p => p.id === editingScorePlayerId);
  if (!p) return;

  const parsed = parseInt(playerScoreInput.value, 10);
  const newScore = isNaN(parsed) ? 0 : parsed;

  if (p.score !== newScore) {
    if (settings.sound) playWhoosh();
    p.score = newScore;
    updatePlayerScore(p.id, newScore);
    renderPlayers();
  }

  closeScoreModal();
}

function attachScoreLongPressListener(scoreEl, player) {
  let timer = null;

  function stop() {
    scoreEl.classList.remove('holding');
    if (timer) {
      clearTimeout(timer);
      timer = null;
    }
  }

  function start(e) {
    if (e.button !== undefined && e.button !== 0) return;
    stop();
    scoreEl.classList.add('holding');

    timer = setTimeout(() => {
      stop();
      if (navigator.vibrate) {
        try { navigator.vibrate(40); } catch (err) {}
      }
      openScoreModal(player);
    }, 450);
  }

  scoreEl.addEventListener('pointerdown', start);
  scoreEl.addEventListener('pointerup', stop);
  scoreEl.addEventListener('pointercancel', stop);
  scoreEl.addEventListener('pointerleave', stop);
  scoreEl.addEventListener('contextmenu', (e) => e.preventDefault());
}

// Sorting
function cycleSortMode() {
  if (sortMode === 'desc') sortMode = 'asc';
  else sortMode = 'desc';
  
  // Update icon
  const icon = sortOrderBtn.querySelector('svg path');
  if (sortMode === 'desc') {
    // 3 2 1
    icon.setAttribute('d', 'M3 18h6v-2H3v2zM3 6v2h18V6H3zm0 7h12v-2H3v2z');
  } else {
    // 1 2 3
    icon.setAttribute('d', 'M3 6h6v2H3V6zm0 7h12v-2H3v2zm0 7h18v-2H3v2z');
  }
  renderPlayers();
}

function getSortedPlayers() {
  const arr = [...players];
  if (sortMode === 'desc') {
    arr.sort((a, b) => b.score - a.score);
  } else if (sortMode === 'asc') {
    arr.sort((a, b) => a.score - b.score);
  }
  return arr;
}

// Dynamic column sizing
function updateScoreColumnWidth() {
  const scoreElements = playerList.querySelectorAll('.player-score');
  if (scoreElements.length === 0) return;

  const isMobile = window.innerWidth <= 480;
  const maxDigits = Math.max(1, ...players.map(p => String(p.score).length));

  // Dynamic font sizing so 4+ digits fit comfortably without overflowing
  let fontSizeDesktop = '2rem';
  let fontSizeMobile = '1.5rem';
  let minBaseWidth = isMobile ? 60 : 80;

  if (maxDigits === 3) {
    fontSizeDesktop = '1.85rem';
    fontSizeMobile = '1.4rem';
    minBaseWidth = isMobile ? 68 : 88;
  } else if (maxDigits === 4) {
    fontSizeDesktop = '1.65rem';
    fontSizeMobile = '1.25rem';
    minBaseWidth = isMobile ? 76 : 98;
  } else if (maxDigits === 5) {
    fontSizeDesktop = '1.45rem';
    fontSizeMobile = '1.15rem';
    minBaseWidth = isMobile ? 86 : 108;
  } else if (maxDigits >= 6) {
    fontSizeDesktop = '1.25rem';
    fontSizeMobile = '1.05rem';
    minBaseWidth = isMobile ? 96 : 120;
  }

  playerList.style.setProperty('--score-font-size', isMobile ? fontSizeMobile : fontSizeDesktop);

  // Clear column width so scrollWidth measures natural text width with font size applied
  playerList.style.removeProperty('--score-column-width');

  let maxW = minBaseWidth;
  scoreElements.forEach(el => {
    const w = el.scrollWidth + (isMobile ? 12 : 24);
    if (w > maxW) maxW = w;
  });

  playerList.style.setProperty('--score-column-width', `${Math.ceil(maxW)}px`);
}

// Rendering
function renderPlayers() {
  // Store previous bounding rects for FLIP animation
  const oldRects = {};
  Array.from(playerList.children).forEach(el => {
    oldRects[el.id] = el.getBoundingClientRect();
  });

  playerList.innerHTML = '';
  const sorted = getSortedPlayers();
  
  if (sorted.length === 0) {
    playerList.innerHTML = `<div class="empty-state-text">Please add players</div>`;
    return;
  }
  
  sorted.forEach(player => {
    const row = document.createElement('div');
    row.className = 'player-row';
    row.style.backgroundColor = player.color;
    row.id = `player-row-${player.id}`;

    // Active state from counters
    const active = activeCounters[player.id];
    let overlayHtml = '';
    if (active) {
      const sign = active.delta > 0 ? '+' : '';
      overlayHtml = `<div class="counter-overlay active">${sign}${active.delta}</div>`;
    } else {
      overlayHtml = `<div class="counter-overlay"></div>`;
    }

    row.innerHTML = `
      <div class="player-info">
        <span class="player-name">${player.name}</span>
        ${overlayHtml}
      </div>
      <div class="player-score">${player.score}</div>
      <div class="player-controls">
        <button class="control-btn minus-btn" aria-label="Decrease score">&minus;</button>
        <button class="control-btn plus-btn" aria-label="Increase score">&plus;</button>
      </div>
    `;

    // Event listeners for row
    const infoArea = row.querySelector('.player-info');
    infoArea.addEventListener('click', () => openModal(player));

    const plusBtn = row.querySelector('.plus-btn');
    const minusBtn = row.querySelector('.minus-btn');
    const scoreArea = row.querySelector('.player-score');

    attachScoreHoldListener(plusBtn, player, true);
    attachScoreHoldListener(minusBtn, player, false);
    attachScoreLongPressListener(scoreArea, player);

    playerList.appendChild(row);
  });

  // Synchronize score column width to the widest score box
  updateScoreColumnWidth();

  // Execute FLIP animation
  requestAnimationFrame(() => {
    Array.from(playerList.children).forEach(el => {
      const oldRect = oldRects[el.id];
      if (oldRect) {
        const newRect = el.getBoundingClientRect();
        const deltaY = oldRect.top - newRect.top;
        if (deltaY !== 0) {
          // Invert
          el.style.transform = `translateY(${deltaY}px)`;
          el.style.transition = 'none';
          // Play
          requestAnimationFrame(() => {
            el.style.transform = '';
            el.style.transition = 'transform 0.4s cubic-bezier(0.4, 0, 0.2, 1)';
          });
        } else {
          el.style.transition = 'transform 0.4s cubic-bezier(0.4, 0, 0.2, 1)';
        }
      } else {
        el.style.transition = 'transform 0.4s cubic-bezier(0.4, 0, 0.2, 1)';
      }
    });
  });
}

function attachScoreHoldListener(btn, player, isPlus) {
  let holdTimer = null;
  let currentInterval = 220;
  const minInterval = 45;
  const acceleration = 0.85;

  function stop() {
    if (holdTimer) {
      clearTimeout(holdTimer);
      holdTimer = null;
    }
  }

  function start(e) {
    if (e.button !== undefined && e.button !== 0) return;
    e.preventDefault();
    stop();

    if (btn.setPointerCapture && e.pointerId !== undefined) {
      try {
        btn.setPointerCapture(e.pointerId);
      } catch (err) {}
    }

    // Immediate first click
    handleScoreClick(player, isPlus);

    currentInterval = 220;
    function tick() {
      handleScoreClick(player, isPlus);
      currentInterval = Math.max(minInterval, currentInterval * acceleration);
      holdTimer = setTimeout(tick, currentInterval);
    }

    holdTimer = setTimeout(tick, 350);
  }

  function end(e) {
    stop();
    if (btn.releasePointerCapture && e.pointerId !== undefined) {
      try {
        btn.releasePointerCapture(e.pointerId);
      } catch (err) {}
    }
  }

  btn.addEventListener('pointerdown', start);
  btn.addEventListener('pointerup', end);
  btn.addEventListener('pointercancel', end);
  btn.addEventListener('pointerleave', (e) => {
    if (!btn.hasPointerCapture || !btn.hasPointerCapture(e.pointerId)) {
      stop();
    }
  });
  btn.addEventListener('click', (e) => e.preventDefault());
  btn.addEventListener('contextmenu', (e) => e.preventDefault());
}

function handleScoreClick(player, isPlus) {
  if (settings.sound) playChime(isPlus);
  
  const incAmount = settings.increment5 ? 5 : 1;
  const delta = isPlus ? incAmount : -incAmount;

  if (!activeCounters[player.id]) {
    activeCounters[player.id] = { delta: 0, timer: null };
  }
  
  activeCounters[player.id].delta += delta;
  
  if (activeCounters[player.id].timer) {
    clearTimeout(activeCounters[player.id].timer);
  }

  // Update UI immediately for overlay
  updateCounterOverlay(player.id, activeCounters[player.id].delta);

  // Set timeout to commit
  activeCounters[player.id].timer = setTimeout(() => {
    commitScore(player);
  }, 1500);
}

function updateCounterOverlay(playerId, delta) {
  const row = document.getElementById(`player-row-${playerId}`);
  if (row) {
    const overlay = row.querySelector('.counter-overlay');
    if (overlay) {
      if (delta !== 0) {
        const sign = delta > 0 ? '+' : '';
        overlay.textContent = `${sign}${delta}`;
        overlay.classList.add('active');
      } else {
        overlay.classList.remove('active');
      }
    }
  }
}

function commitScore(player) {
  const state = activeCounters[player.id];
  if (!state) return;
  
  const delta = state.delta;
  
  if (delta !== 0) {
    if (settings.sound) playWhoosh();
    
    const newScore = player.score + delta;
    updatePlayerScore(player.id, newScore);
    
    // Force a re-render to ensure LocalStorage reflects changes synchronously
    const pIndex = players.findIndex(p => p.id === player.id);
    if (pIndex !== -1) {
      players[pIndex].score = newScore;
    }
  }
  
  updateCounterOverlay(player.id, 0); // Hide the overlay immediately
  delete activeCounters[player.id];
  
  if (delta !== 0) {
    renderPlayers();
  }
}

// Start
init();
