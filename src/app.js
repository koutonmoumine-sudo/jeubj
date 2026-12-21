import { GRID_COLS, GRID_ROWS, LEVELS, TOWER_TYPES, getLevel } from './levels.js';
import { createGame, getTowerAt, isPathCell, placeTower, sellTower, startWave, updateGame } from './engine.js';

const $ = (selector) => document.querySelector(selector);
const levelSelect = $('#level-select');
const gameScreen = $('#game-screen');
const levelList = $('#level-list');
const canvas = $('#game-canvas');
const context = canvas.getContext('2d');
const resultModal = $('#result-modal');
const storageKey = 'tower-rush-progress-v1';
const errorMessages = {
  path: 'Cette case fait partie du chemin ennemi. Choisis une case libre.',
  occupied: 'Une tour occupe déjà cette case.',
  'insufficient-coins': 'Pas assez de pièces pour cette tour.',
  'game-over': 'La partie est terminée. Rejoue pour réessayer.',
  'out-of-bounds': 'Cette case est en dehors du plateau.',
  'unknown-tower': 'Ce type de tour est indisponible.',
  'wave-active': 'La vague est déjà en cours.',
  'no-waves': 'Toutes les vagues ont été lancées.',
};

let currentLevel = null;
let game = null;
let selectedTowerType = 'pulse';
let selectedTowerId = null;
let hoverCell = null;
let paused = false;
let speed = 1;
let lastFrame = 0;
let resultVisible = false;
let messageTimer = null;
let completedLevels = loadProgress();

function loadProgress() {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) || '[]');
    return new Set(Array.isArray(saved) ? saved.filter((id) => getLevel(id)) : []);
  } catch {
    return new Set();
  }
}

function saveProgress() {
  try {
    localStorage.setItem(storageKey, JSON.stringify([...completedLevels]));
  } catch {
    return;
  }
}

function renderLevelList() {
  levelList.innerHTML = LEVELS.map((level) => {
    const complete = completedLevels.has(level.id);
    return `
      <button class="level-card" type="button" data-level="${level.id}" style="--level-color: ${level.color}" aria-label="Jouer au niveau ${level.number} : ${level.name}">
        <span class="level-card-top">
          <span class="level-number">SECTEUR 0${level.number}</span>
          <span class="level-status ${complete ? 'complete' : ''}">${complete ? '✓ TERMINÉ' : '● À JOUER'}</span>
        </span>
        <h3>${level.name}</h3>
        <p>${level.subtitle}</p>
        <span class="level-card-bottom"><span>${level.waves.length} vagues · ${level.difficulty}</span><span class="level-arrow">↗</span></span>
      </button>`;
  }).join('');
  $('#progress-pill').textContent = `${completedLevels.size}/${LEVELS.length} terminés`;
}

function showLevelSelect() {
  currentLevel = null;
  game = null;
  selectedTowerId = null;
  hoverCell = null;
  resultVisible = false;
  paused = false;
  resultModal.hidden = true;
  gameScreen.hidden = true;
  levelSelect.hidden = false;
  renderLevelList();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function openLevel(levelId) {
  const level = getLevel(levelId);
  if (!level) return;
  currentLevel = level;
  game = createGame(level);
  selectedTowerType = 'pulse';
  selectedTowerId = null;
  hoverCell = null;
  paused = false;
  speed = 1;
  resultVisible = false;
  resultModal.hidden = true;
  levelSelect.hidden = true;
  gameScreen.hidden = false;
  $('#level-kicker').textContent = `SECTEUR 0${level.number} · ${level.difficulty.toUpperCase()}`;
  $('#level-name').textContent = level.name;
  $('#level-objective').textContent = `Survis à ${level.waves.length} vagues et protège le cœur de ${level.name}.`;
  updateTowerButtons();
  updateHUD();
  setMessage('Choisis une tour, puis touche une case libre.', '');
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function setMessage(text, tone = '') {
  const element = $('#game-message');
  window.clearTimeout(messageTimer);
  element.textContent = text;
  element.className = `game-message ${tone}`.trim();
  if (tone) {
    messageTimer = window.setTimeout(() => {
      element.textContent = 'Touche une tour placée pour la vendre, ou choisis une case libre.';
      element.className = 'game-message';
    }, 3200);
  }
}

function updateTowerButtons() {
  document.querySelectorAll('[data-tower]').forEach((button) => {
    const selected = button.dataset.tower === selectedTowerType;
    button.classList.toggle('selected', selected);
    button.setAttribute('aria-pressed', String(selected));
    button.disabled = !game || game.status === 'won' || game.status === 'lost';
  });
}

function updateHUD() {
  if (!game || !currentLevel) return;
  const ended = game.status === 'won' || game.status === 'lost';
  const totalWaves = currentLevel.waves.length;
  $('#lives-value').textContent = game.lives;
  $('#coins-value').textContent = game.coins;
  $('#wave-value').textContent = `${game.wave}/${totalWaves}`;
  const waveButton = $('#wave-button');
  waveButton.disabled = ended || game.waveActive;
  if (ended) {
    waveButton.innerHTML = game.status === 'won' ? 'Secteur sauvé <span>★</span>' : 'La ville a été submergée';
  } else if (game.waveActive) {
    waveButton.innerHTML = `Vague ${game.wave} en cours <span>≋</span>`;
  } else {
    waveButton.innerHTML = `Lancer la vague ${Math.min(game.wave + 1, totalWaves)} <span>→</span>`;
  }
  $('#pause-button').disabled = ended;
  $('#pause-button').innerHTML = paused ? '▶ <span>Reprendre</span>' : 'Ⅱ <span>Pause</span>';
  $('#speed-button').innerHTML = `${speed}× <span>Vitesse</span>`;
  const badge = $('#canvas-badge');
  if (ended) badge.textContent = game.status === 'won' ? 'SECTEUR SAUVÉ' : 'DÉFAITE';
  else if (paused) badge.textContent = 'PAUSE';
  else if (game.waveActive) badge.textContent = `VAGUE ${game.wave} EN COURS`;
  else if (game.status === 'ready') badge.textContent = 'PRÊT À DÉPLOYER';
  else badge.textContent = `PRÊT POUR LA VAGUE ${game.wave + 1}`;
  const selectedTower = game.towers.find((tower) => tower.id === selectedTowerId);
  const sellButton = $('#sell-button');
  sellButton.hidden = !selectedTower || ended;
  if (selectedTower) {
    $('#sell-refund').textContent = `+✦ ${Math.floor(TOWER_TYPES[selectedTower.type].cost * 0.6)}`;
  }
  updateTowerButtons();
}

function showResult() {
  if (!game || resultVisible || (game.status !== 'won' && game.status !== 'lost')) return;
  resultVisible = true;
  paused = true;
  const won = game.status === 'won';
  if (won) {
    completedLevels.add(currentLevel.id);
    saveProgress();
    renderLevelList();
  }
  $('#result-symbol').textContent = won ? '★' : '♥';
  $('#result-symbol').style.color = won ? 'var(--cyan)' : 'var(--pink)';
  $('#result-symbol').style.borderColor = won ? 'var(--cyan)' : 'var(--pink)';
  $('#result-kicker').textContent = won ? 'SECTEUR SAUVÉ' : 'LA VILLE A TENDU';
  $('#result-title').textContent = won ? 'Belle défense !' : 'On se relève ?';
  $('#result-copy').textContent = won
    ? `${currentLevel.name} est protégé. Le prochain secteur t’attend.`
    : 'Les ennemis sont passés. Place tes tours plus près du chemin et réessaie.';
  $('#result-stats').innerHTML = `
    <div class="result-stat"><strong>${game.lives}</strong><span>VIES</span></div>
    <div class="result-stat"><strong>${game.score}</strong><span>SCORE</span></div>
    <div class="result-stat"><strong>${game.wave}/${currentLevel.waves.length}</strong><span>VAGUES</span></div>`;
  const levelIndex = LEVELS.findIndex((level) => level.id === currentLevel.id);
  const hasNextLevel = won && levelIndex < LEVELS.length - 1;
  $('#next-level-button').hidden = !hasNextLevel;
  $('#next-level-button').innerHTML = 'Secteur suivant <span>→</span>';
  resultModal.hidden = false;
  updateHUD();
}

function roundedRect(ctx, x, y, width, height, radius) {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + width, y, x + width, y + height, r);
  ctx.arcTo(x + width, y + height, x, y + height, r);
  ctx.arcTo(x, y + height, x, y, r);
  ctx.arcTo(x, y, x + width, y, r);
  ctx.closePath();
}

function colorWithAlpha(hex, alpha) {
  const value = hex.replace('#', '');
  const number = Number.parseInt(value, 16);
  const red = (number >> 16) & 255;
  const green = (number >> 8) & 255;
  const blue = number & 255;
  return `rgba(${red}, ${green}, ${blue}, ${alpha})`;
}

function drawGrid() {
  const cellWidth = canvas.width / GRID_COLS;
  const cellHeight = canvas.height / GRID_ROWS;
  context.fillStyle = '#0c1929';
  context.fillRect(0, 0, canvas.width, canvas.height);
  for (let row = 0; row < GRID_ROWS; row += 1) {
    for (let col = 0; col < GRID_COLS; col += 1) {
      context.fillStyle = (row + col) % 2 === 0 ? '#102237' : '#0e1e31';
      context.fillRect(col * cellWidth + 2, row * cellHeight + 2, cellWidth - 4, cellHeight - 4);
      context.strokeStyle = 'rgba(83, 126, 154, 0.13)';
      context.lineWidth = 1;
      context.strokeRect(col * cellWidth + 2, row * cellHeight + 2, cellWidth - 4, cellHeight - 4);
    }
  }
}

function drawPath() {
  const cellWidth = canvas.width / GRID_COLS;
  const cellHeight = canvas.height / GRID_ROWS;
  const points = currentLevel.path.map((cell) => ({
    x: (cell.col + 0.5) * cellWidth,
    y: (cell.row + 0.5) * cellHeight,
  }));
  context.lineCap = 'round';
  context.lineJoin = 'round';
  context.beginPath();
  points.forEach((point, index) => {
    if (index === 0) context.moveTo(point.x, point.y);
    else context.lineTo(point.x, point.y);
  });
  context.strokeStyle = '#1b354a';
  context.lineWidth = cellWidth * 0.82;
  context.stroke();
  context.strokeStyle = '#2b5067';
  context.lineWidth = cellWidth * 0.62;
  context.stroke();
  context.strokeStyle = 'rgba(85, 230, 255, 0.22)';
  context.lineWidth = 2;
  context.setLineDash([10, 18]);
  context.stroke();
  context.setLineDash([]);
  const start = points[0];
  const end = points[points.length - 1];
  context.fillStyle = '#55e6ff';
  context.beginPath();
  context.arc(start.x, start.y, 8, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = '#ff7b9c';
  context.beginPath();
  context.arc(end.x, end.y, 13, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = '#0c1929';
  context.font = '900 15px system-ui';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillText('♥', end.x, end.y + 1);
  context.fillStyle = '#7ca4b9';
  context.font = '800 12px system-ui';
  context.fillText('DÉPART', start.x, start.y - 28);
  context.fillText('CŒUR', end.x, end.y + 34);
}

function drawRange(tower, type) {
  const cellWidth = canvas.width / GRID_COLS;
  const cellHeight = canvas.height / GRID_ROWS;
  context.fillStyle = colorWithAlpha(type.color, 0.055);
  context.strokeStyle = colorWithAlpha(type.color, 0.35);
  context.lineWidth = 2;
  context.setLineDash([8, 10]);
  context.beginPath();
  context.ellipse(tower.x * cellWidth, tower.y * cellHeight, type.range * cellWidth, type.range * cellHeight, 0, 0, Math.PI * 2);
  context.fill();
  context.stroke();
  context.setLineDash([]);
}

function drawPlacementPreview() {
  if (!hoverCell || !selectedTowerType || paused || !game || game.status === 'won' || game.status === 'lost') return;
  const type = TOWER_TYPES[selectedTowerType];
  const cellWidth = canvas.width / GRID_COLS;
  const cellHeight = canvas.height / GRID_ROWS;
  const tower = { x: hoverCell.col + 0.5, y: hoverCell.row + 0.5 };
  if (!isPathCell(currentLevel, hoverCell.col, hoverCell.row) && !getTowerAt(game, hoverCell.col, hoverCell.row)) {
    drawRange(tower, type);
  }
  context.strokeStyle = isPathCell(currentLevel, hoverCell.col, hoverCell.row) ? '#ff7b9c' : type.color;
  context.lineWidth = 4;
  roundedRect(context, hoverCell.col * cellWidth + 7, hoverCell.row * cellHeight + 7, cellWidth - 14, cellHeight - 14, 14);
  context.stroke();
}

function drawTowers() {
  const cellWidth = canvas.width / GRID_COLS;
  const cellHeight = canvas.height / GRID_ROWS;
  game.towers.forEach((tower) => {
    const type = TOWER_TYPES[tower.type];
    const x = tower.x * cellWidth;
    const y = tower.y * cellHeight;
    if (tower.id === selectedTowerId) drawRange(tower, type);
    context.save();
    context.shadowColor = colorWithAlpha(type.color, 0.35);
    context.shadowBlur = 18;
    context.fillStyle = '#122b3e';
    context.strokeStyle = type.color;
    context.lineWidth = 4;
    roundedRect(context, x - 31, y - 31, 62, 62, 17);
    context.fill();
    context.stroke();
    context.shadowBlur = 0;
    context.fillStyle = type.color;
    context.font = '900 36px system-ui';
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillText(type.icon, x, y + 2);
    context.restore();
  });
}

function drawEnemies() {
  const cellWidth = canvas.width / GRID_COLS;
  const cellHeight = canvas.height / GRID_ROWS;
  game.enemies.forEach((enemy) => {
    const x = enemy.x * cellWidth;
    const y = enemy.y * cellHeight;
    const radius = enemy.radius * cellWidth;
    context.save();
    context.shadowColor = enemy.color;
    context.shadowBlur = 16;
    context.fillStyle = colorWithAlpha(enemy.color, 0.28);
    context.strokeStyle = enemy.color;
    context.lineWidth = 4;
    context.beginPath();
    context.arc(x, y, radius, 0, Math.PI * 2);
    context.fill();
    context.stroke();
    context.shadowBlur = 0;
    context.fillStyle = enemy.color;
    context.beginPath();
    context.arc(x, y, radius * 0.38, 0, Math.PI * 2);
    context.fill();
    if (enemy.slowTimer > 0) {
      context.strokeStyle = '#c4a7ff';
      context.lineWidth = 3;
      context.beginPath();
      context.arc(x, y, radius + 8, 0, Math.PI * 2);
      context.stroke();
    }
    const barWidth = 54;
    const barY = y - radius - 17;
    context.fillStyle = 'rgba(3, 9, 17, 0.75)';
    roundedRect(context, x - barWidth / 2, barY, barWidth, 7, 4);
    context.fill();
    context.fillStyle = enemy.hp / enemy.maxHp > 0.35 ? '#8df0c1' : '#ff7b9c';
    roundedRect(context, x - barWidth / 2 + 1, barY + 1, (barWidth - 2) * Math.max(0, enemy.hp / enemy.maxHp), 5, 3);
    context.fill();
    context.restore();
  });
}

function drawShots() {
  const cellWidth = canvas.width / GRID_COLS;
  const cellHeight = canvas.height / GRID_ROWS;
  game.shots.forEach((shot) => {
    context.globalAlpha = Math.min(1, shot.ttl * 8);
    context.strokeStyle = shot.color;
    context.lineWidth = 5;
    context.lineCap = 'round';
    context.beginPath();
    context.moveTo(shot.x1 * cellWidth, shot.y1 * cellHeight);
    context.lineTo(shot.x2 * cellWidth, shot.y2 * cellHeight);
    context.stroke();
    context.globalAlpha = 1;
  });
}

function render() {
  if (!game || !currentLevel || gameScreen.hidden) return;
  drawGrid();
  drawPath();
  drawPlacementPreview();
  drawTowers();
  drawEnemies();
  drawShots();
  if (paused && !resultVisible) {
    context.fillStyle = 'rgba(5, 12, 22, 0.58)';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.fillStyle = '#f3f8fc';
    context.font = '900 48px system-ui';
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillText('PAUSE', canvas.width / 2, canvas.height / 2);
  }
}

function handleBoardPress(event) {
  if (!game || paused || game.status === 'won' || game.status === 'lost') return;
  event.preventDefault();
  const rect = canvas.getBoundingClientRect();
  const col = Math.floor(((event.clientX - rect.left) / rect.width) * GRID_COLS);
  const row = Math.floor(((event.clientY - rect.top) / rect.height) * GRID_ROWS);
  if (col < 0 || row < 0 || col >= GRID_COLS || row >= GRID_ROWS) return;
  const existingTower = getTowerAt(game, col, row);
  if (existingTower) {
    selectedTowerId = existingTower.id;
    setMessage(`${TOWER_TYPES[existingTower.type].name} sélectionnée. Utilise le bouton de vente si besoin.`);
    updateHUD();
    return;
  }
  selectedTowerId = null;
  const result = placeTower(game, col, row, selectedTowerType);
  if (result.ok) {
    setMessage(`${TOWER_TYPES[selectedTowerType].name} déployée. À toi de tenir la ligne !`, 'success');
  } else {
    setMessage(errorMessages[result.reason] || 'Placement impossible.', 'error');
  }
  updateHUD();
}

levelList.addEventListener('click', (event) => {
  const card = event.target.closest('[data-level]');
  if (card) openLevel(card.dataset.level);
});

document.querySelectorAll('[data-tower]').forEach((button) => {
  button.addEventListener('click', () => {
    if (!game || game.status === 'won' || game.status === 'lost') return;
    selectedTowerType = button.dataset.tower;
    selectedTowerId = null;
    updateTowerButtons();
    updateHUD();
    setMessage(`${TOWER_TYPES[selectedTowerType].name} sélectionnée · ${TOWER_TYPES[selectedTowerType].description}.`);
  });
});

canvas.addEventListener('pointerdown', handleBoardPress);
canvas.addEventListener('pointermove', (event) => {
  if (!game || event.pointerType === 'touch') return;
  const rect = canvas.getBoundingClientRect();
  const col = Math.floor(((event.clientX - rect.left) / rect.width) * GRID_COLS);
  const row = Math.floor(((event.clientY - rect.top) / rect.height) * GRID_ROWS);
  hoverCell = col >= 0 && row >= 0 && col < GRID_COLS && row < GRID_ROWS ? { col, row } : null;
});
canvas.addEventListener('pointerleave', () => { hoverCell = null; });

$('#wave-button').addEventListener('click', () => {
  const result = startWave(game);
  if (result.ok) {
    selectedTowerId = null;
    setMessage(`Vague ${result.wave} arrivante. Garde la ligne !`, 'success');
  } else {
    setMessage(errorMessages[result.reason] || 'Impossible de lancer la vague.', 'error');
  }
  updateHUD();
});

$('#pause-button').addEventListener('click', () => {
  if (!game || game.status !== 'playing') return;
  paused = !paused;
  setMessage(paused ? 'Pause. Prends le temps de réfléchir.' : 'C’est parti, mode défense activé.');
  updateHUD();
});

$('#speed-button').addEventListener('click', () => {
  speed = speed === 1 ? 2 : 1;
  updateHUD();
});

$('#sell-button').addEventListener('click', () => {
  if (!game || selectedTowerId == null) return;
  const result = sellTower(game, selectedTowerId);
  if (result.ok) {
    selectedTowerId = null;
    setMessage(`Tour revendue · +✦ ${result.refund} pièces`, 'success');
  }
  updateHUD();
});

$('#restart-button').addEventListener('click', () => { if (currentLevel) openLevel(currentLevel.id); });
$('#retry-button').addEventListener('click', () => { if (currentLevel) openLevel(currentLevel.id); });
$('#back-to-levels').addEventListener('click', showLevelSelect);
$('#brand-home').addEventListener('click', showLevelSelect);
$('#result-levels-button').addEventListener('click', showLevelSelect);
$('#next-level-button').addEventListener('click', () => {
  if (!currentLevel) return;
  const index = LEVELS.findIndex((level) => level.id === currentLevel.id);
  if (index < LEVELS.length - 1) openLevel(LEVELS[index + 1].id);
  else showLevelSelect();
});
$('#quick-play').addEventListener('click', () => {
  const nextLevel = LEVELS.find((level) => !completedLevels.has(level.id)) || LEVELS[0];
  openLevel(nextLevel.id);
});

document.addEventListener('visibilitychange', () => {
  if (document.hidden && game && game.status === 'playing' && !paused) {
    paused = true;
    updateHUD();
  }
});

function frame(timestamp) {
  const delta = lastFrame ? Math.min((timestamp - lastFrame) / 1000, 0.05) : 0;
  lastFrame = timestamp;
  if (game && !paused && game.status === 'playing') {
    const iterations = speed === 2 ? 2 : 1;
    for (let index = 0; index < iterations; index += 1) updateGame(game, delta);
    if (game.status === 'won' || game.status === 'lost') showResult();
  }
  render();
  updateHUD();
  window.requestAnimationFrame(frame);
}

renderLevelList();
window.requestAnimationFrame(frame);
