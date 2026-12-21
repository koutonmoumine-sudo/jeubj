import { GRID_COLS, GRID_ROWS, TOWER_TYPES, ENEMY_TYPES } from './levels.js';

export function createGame(level) {
  return {
    level,
    status: 'ready',
    lives: level.lives,
    coins: level.coins,
    wave: 0,
    waveActive: false,
    spawnQueue: [],
    spawnTimer: 0,
    enemies: [],
    towers: [],
    shots: [],
    nextId: 1,
    elapsed: 0,
    score: 0,
    lastBonus: 0,
  };
}

export function isPathCell(level, col, row) {
  return level.path.some((cell) => cell.col === col && cell.row === row);
}

export function getTowerAt(game, col, row) {
  return game.towers.find((tower) => tower.col === col && tower.row === row);
}

export function canPlaceTower(game, col, row, typeId) {
  const type = TOWER_TYPES[typeId];
  if (!type) return { ok: false, reason: 'unknown-tower' };
  if (game.status === 'won' || game.status === 'lost') return { ok: false, reason: 'game-over' };
  if (!Number.isInteger(col) || !Number.isInteger(row) || col < 0 || row < 0 || col >= GRID_COLS || row >= GRID_ROWS) {
    return { ok: false, reason: 'out-of-bounds' };
  }
  if (isPathCell(game.level, col, row)) return { ok: false, reason: 'path' };
  if (getTowerAt(game, col, row)) return { ok: false, reason: 'occupied' };
  if (game.coins < type.cost) return { ok: false, reason: 'insufficient-coins' };
  return { ok: true };
}

export function placeTower(game, col, row, typeId) {
  const validation = canPlaceTower(game, col, row, typeId);
  if (!validation.ok) return validation;
  const type = TOWER_TYPES[typeId];
  const tower = {
    id: game.nextId,
    type: typeId,
    col,
    row,
    x: col + 0.5,
    y: row + 0.5,
    cooldown: 0,
  };
  game.nextId += 1;
  game.coins -= type.cost;
  game.towers.push(tower);
  return { ok: true, tower };
}

export function sellTower(game, towerId) {
  const index = game.towers.findIndex((tower) => tower.id === towerId);
  if (index === -1) return { ok: false, reason: 'not-found' };
  if (game.status === 'won' || game.status === 'lost') return { ok: false, reason: 'game-over' };
  const [tower] = game.towers.splice(index, 1);
  const refund = Math.floor(TOWER_TYPES[tower.type].cost * 0.6);
  game.coins += refund;
  return { ok: true, refund, tower };
}

export function startWave(game) {
  if (game.status === 'won' || game.status === 'lost') return { ok: false, reason: 'game-over' };
  if (game.waveActive) return { ok: false, reason: 'wave-active' };
  if (game.wave >= game.level.waves.length) return { ok: false, reason: 'no-waves' };
  game.wave += 1;
  game.waveActive = true;
  game.status = 'playing';
  game.spawnQueue = [...game.level.waves[game.wave - 1]];
  game.spawnTimer = 0.25;
  game.lastBonus = 0;
  return { ok: true, wave: game.wave };
}

function spawnEnemy(game, typeId) {
  const type = ENEMY_TYPES[typeId];
  const start = game.level.path[0];
  const enemy = {
    id: game.nextId,
    type: typeId,
    x: start.col + 0.5,
    y: start.row + 0.5,
    pathIndex: 1,
    hp: Math.round(type.hp * game.level.hpScale),
    maxHp: Math.round(type.hp * game.level.hpScale),
    speed: type.speed * game.level.speedScale,
    reward: type.reward,
    radius: type.radius,
    color: type.color,
    slowTimer: 0,
    dead: false,
  };
  game.nextId += 1;
  game.enemies.push(enemy);
}

function leakEnemy(game, enemy) {
  enemy.dead = true;
  game.lives = Math.max(0, game.lives - 1);
}

function moveEnemy(game, enemy, dt) {
  const slowFactor = enemy.slowTimer > 0 ? 0.45 : 1;
  enemy.slowTimer = Math.max(0, enemy.slowTimer - dt);
  let remaining = enemy.speed * slowFactor * dt;
  const path = game.level.path;
  while (remaining > 0 && !enemy.dead) {
    const target = path[enemy.pathIndex];
    if (!target) {
      leakEnemy(game, enemy);
      return;
    }
    const targetX = target.col + 0.5;
    const targetY = target.row + 0.5;
    const dx = targetX - enemy.x;
    const dy = targetY - enemy.y;
    const distance = Math.hypot(dx, dy);
    if (distance <= remaining) {
      enemy.x = targetX;
      enemy.y = targetY;
      enemy.pathIndex += 1;
      remaining -= distance;
      if (enemy.pathIndex >= path.length) {
        leakEnemy(game, enemy);
        return;
      }
    } else {
      enemy.x += (dx / distance) * remaining;
      enemy.y += (dy / distance) * remaining;
      remaining = 0;
    }
  }
}

function findTarget(game, tower) {
  const range = TOWER_TYPES[tower.type].range;
  return game.enemies
    .filter((enemy) => !enemy.dead && Math.hypot(enemy.x - tower.x, enemy.y - tower.y) <= range)
    .sort((a, b) => b.pathIndex - a.pathIndex || Math.hypot(a.x - tower.x, a.y - tower.y) - Math.hypot(b.x - tower.x, b.y - tower.y))[0];
}

function fireTower(game, tower) {
  const target = findTarget(game, tower);
  if (!target) {
    tower.cooldown = 0;
    return;
  }
  const type = TOWER_TYPES[tower.type];
  target.hp -= type.damage;
  if (type.slow) target.slowTimer = type.slowDuration;
  game.shots.push({
    id: game.nextId,
    x1: tower.x,
    y1: tower.y,
    x2: target.x,
    y2: target.y,
    color: type.color,
    ttl: 0.14,
  });
  game.nextId += 1;
  tower.cooldown = type.cooldown;
  if (target.hp <= 0) {
    target.dead = true;
    game.coins += target.reward;
    game.score += target.reward * 10;
  }
}

export function updateGame(game, deltaSeconds) {
  if (game.status !== 'playing') return;
  const dt = Math.max(0, Math.min(Number(deltaSeconds) || 0, 1));
  if (dt === 0) return;
  game.elapsed += dt;
  game.shots.forEach((shot) => { shot.ttl -= dt; });
  game.shots = game.shots.filter((shot) => shot.ttl > 0);

  if (game.waveActive && game.spawnQueue.length > 0) {
    game.spawnTimer -= dt;
    while (game.spawnQueue.length > 0 && game.spawnTimer <= 0) {
      spawnEnemy(game, game.spawnQueue.shift());
      game.spawnTimer += game.level.spawnDelay;
    }
  }

  game.enemies.forEach((enemy) => moveEnemy(game, enemy, dt));
  game.towers.forEach((tower) => {
    tower.cooldown -= dt;
    if (tower.cooldown <= 0) fireTower(game, tower);
  });
  game.enemies = game.enemies.filter((enemy) => !enemy.dead);

  if (game.lives <= 0) {
    game.status = 'lost';
    game.waveActive = false;
    return;
  }

  if (game.waveActive && game.spawnQueue.length === 0 && game.enemies.length === 0) {
    game.waveActive = false;
    game.lastBonus = 20 + game.wave * 5;
    game.coins += game.lastBonus;
    game.score += 100 * game.wave;
    if (game.wave >= game.level.waves.length) game.status = 'won';
  }
}
