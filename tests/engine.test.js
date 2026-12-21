import test from 'node:test';
import assert from 'node:assert/strict';
import { GRID_COLS, GRID_ROWS, LEVELS, TOWER_TYPES } from '../src/levels.js';
import { canPlaceTower, createGame, getTowerAt, isPathCell, placeTower, sellTower, startWave, updateGame } from '../src/engine.js';

function makeLevel(overrides = {}) {
  return {
    ...LEVELS[0],
    id: 'test-level',
    lives: 5,
    coins: 500,
    hpScale: 1,
    speedScale: 1,
    spawnDelay: 0.1,
    path: [{ col: 0, row: 0 }, { col: 1, row: 0 }, { col: 2, row: 0 }],
    waves: [['grunt']],
    ...overrides,
  };
}

test('les niveaux ont des grilles et des vagues valides', () => {
  assert.equal(LEVELS.length, 3);
  for (const level of LEVELS) {
    assert.ok(level.path.length > 2);
    assert.ok(level.waves.length >= 3);
    const keys = new Set();
    for (const cell of level.path) {
      assert.ok(cell.col >= 0 && cell.col < GRID_COLS);
      assert.ok(cell.row >= 0 && cell.row < GRID_ROWS);
      const key = `${cell.col},${cell.row}`;
      assert.equal(keys.has(key), false, `case dupliquée ${key} dans ${level.id}`);
      keys.add(key);
    }
    for (let index = 1; index < level.path.length; index += 1) {
      const previous = level.path[index - 1];
      const current = level.path[index];
      assert.equal(Math.abs(previous.col - current.col) + Math.abs(previous.row - current.row), 1);
    }
    assert.ok(level.waves.every((wave) => wave.length > 0));
  }
});

test('une tour ne peut être placée que sur une case libre et payable', () => {
  const game = createGame(makeLevel());
  const pathCell = game.level.path[0];
  assert.equal(placeTower(game, pathCell.col, pathCell.row, 'pulse').reason, 'path');
  assert.equal(placeTower(game, 0, 1, 'pulse').ok, true);
  assert.equal(game.coins, 500 - TOWER_TYPES.pulse.cost);
  assert.equal(placeTower(game, 0, 1, 'pulse').reason, 'occupied');
  assert.equal(placeTower(game, 1, 1, 'cannon').ok, true);
  game.coins = 0;
  assert.equal(canPlaceTower(game, 2, 1, 'pulse').reason, 'insufficient-coins');
  assert.equal(getTowerAt(game, 0, 1).type, 'pulse');
});

test('la vente rembourse une partie du prix et libère la case', () => {
  const game = createGame(makeLevel());
  const placed = placeTower(game, 0, 1, 'pulse');
  const coinsAfterPurchase = game.coins;
  const result = sellTower(game, placed.tower.id);
  assert.equal(result.ok, true);
  assert.equal(result.refund, Math.floor(TOWER_TYPES.pulse.cost * 0.6));
  assert.equal(game.coins, coinsAfterPurchase + result.refund);
  assert.equal(getTowerAt(game, 0, 1), undefined);
});

test('le lancement d’une vague fait apparaître ses ennemis', () => {
  const game = createGame(makeLevel());
  assert.equal(startWave(game).ok, true);
  assert.equal(game.wave, 1);
  assert.equal(game.waveActive, true);
  assert.equal(startWave(game).reason, 'wave-active');
  updateGame(game, 0.3);
  assert.equal(game.enemies.length, 1);
  assert.equal(game.enemies[0].type, 'grunt');
});

test('une tour inflige des dégâts et attribue les récompenses', () => {
  const game = createGame(makeLevel());
  placeTower(game, 0, 1, 'pulse');
  startWave(game);
  updateGame(game, 0.3);
  const enemy = game.enemies[0];
  enemy.hp = 1;
  game.towers[0].cooldown = 0;
  const coinsBeforeShot = game.coins;
  updateGame(game, 0.1);
  assert.equal(game.enemies.length, 0);
  assert.ok(game.coins > coinsBeforeShot);
  assert.ok(game.score > 0);
});

test('un ennemi qui atteint le cœur coûte une vie', () => {
  const game = createGame(makeLevel({ waves: [['grunt', 'grunt']] }));
  startWave(game);
  updateGame(game, 0.3);
  updateGame(game, 1);
  updateGame(game, 1);
  assert.ok(game.lives < 5);
});

test('la dernière vague terminée fait gagner le niveau', () => {
  const game = createGame(makeLevel({ waves: [[]] }));
  startWave(game);
  updateGame(game, 0.1);
  assert.equal(game.status, 'won');
  assert.equal(game.waveActive, false);
  assert.ok(game.lastBonus > 0);
});

test('isPathCell reconnaît les cases du tracé', () => {
  const level = makeLevel();
  assert.equal(isPathCell(level, 1, 0), true);
  assert.equal(isPathCell(level, 1, 1), false);
});
