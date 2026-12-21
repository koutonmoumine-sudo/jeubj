export const GRID_COLS = 9;
export const GRID_ROWS = 10;

export const TOWER_TYPES = {
  pulse: {
    id: 'pulse',
    name: 'Impulsion',
    icon: '⌁',
    cost: 45,
    damage: 14,
    range: 2.45,
    cooldown: 0.55,
    color: '#55e6ff',
    description: 'Rapide et précise',
  },
  cannon: {
    id: 'cannon',
    name: 'Cannon',
    icon: '●',
    cost: 75,
    damage: 34,
    range: 2.1,
    cooldown: 1.05,
    color: '#ffb86b',
    description: 'Frappe les blindés',
  },
  frost: {
    id: 'frost',
    name: 'Givre',
    icon: '✦',
    cost: 60,
    damage: 8,
    range: 2.25,
    cooldown: 0.8,
    slow: 0.45,
    slowDuration: 1.8,
    color: '#c4a7ff',
    description: 'Ralentit la horde',
  },
};

export const ENEMY_TYPES = {
  grunt: { name: 'Drone', hp: 45, speed: 1.2, reward: 12, radius: 0.25, color: '#ff7b9c' },
  runner: { name: 'Éclair', hp: 32, speed: 1.85, reward: 11, radius: 0.21, color: '#ffd166' },
  tank: { name: 'Blindé', hp: 135, speed: 0.78, reward: 24, radius: 0.32, color: '#ff8c69' },
  boss: { name: 'Titan', hp: 390, speed: 0.62, reward: 70, radius: 0.42, color: '#ff5d7a' },
};

function makePath(waypoints) {
  const path = [{ col: waypoints[0][0], row: waypoints[0][1] }];
  for (let index = 1; index < waypoints.length; index += 1) {
    const previous = waypoints[index - 1];
    const next = waypoints[index];
    const colStep = Math.sign(next[0] - previous[0]);
    const rowStep = Math.sign(next[1] - previous[1]);
    let col = previous[0];
    let row = previous[1];
    while (col !== next[0] || row !== next[1]) {
      col += colStep;
      row += rowStep;
      path.push({ col, row });
    }
  }
  return path;
}

export const LEVELS = [
  {
    id: 'neon-city',
    number: 1,
    name: 'Néon City',
    subtitle: 'Les rues lumineuses',
    difficulty: 'Facile',
    color: '#55e6ff',
    lives: 20,
    coins: 170,
    hpScale: 1,
    speedScale: 1,
    spawnDelay: 0.72,
    path: makePath([
      [0, 1], [8, 1], [8, 4], [0, 4], [0, 7], [8, 7], [8, 9],
    ]),
    waves: [
      ['grunt', 'grunt', 'grunt', 'grunt', 'grunt'],
      ['grunt', 'runner', 'grunt', 'runner', 'grunt', 'grunt'],
      ['tank', 'grunt', 'runner', 'grunt', 'tank', 'runner'],
    ],
  },
  {
    id: 'sky-bridge',
    number: 2,
    name: 'Sky Bridge',
    subtitle: 'Tient la passerelle',
    difficulty: 'Moyen',
    color: '#ffb86b',
    lives: 16,
    coins: 190,
    hpScale: 1.2,
    speedScale: 1.08,
    spawnDelay: 0.64,
    path: makePath([
      [1, 0], [1, 6], [3, 6], [3, 0], [5, 0], [5, 6], [7, 6], [7, 0], [8, 0], [8, 9],
    ]),
    waves: [
      ['grunt', 'runner', 'grunt', 'runner', 'grunt'],
      ['runner', 'runner', 'tank', 'grunt', 'runner'],
      ['tank', 'tank', 'runner', 'grunt', 'grunt', 'runner'],
      ['boss', 'runner', 'runner', 'tank', 'grunt'],
    ],
  },
  {
    id: 'reactor-09',
    number: 3,
    name: 'Reacteur 09',
    subtitle: 'La dernière ligne',
    difficulty: 'Difficile',
    color: '#c4a7ff',
    lives: 12,
    coins: 210,
    hpScale: 1.45,
    speedScale: 1.16,
    spawnDelay: 0.56,
    path: makePath([
      [0, 1], [2, 1], [2, 0], [4, 0], [4, 3], [0, 3], [0, 6], [4, 6], [4, 9], [8, 9], [8, 5], [6, 5], [6, 8],
    ]),
    waves: [
      ['runner', 'grunt', 'runner', 'grunt', 'runner'],
      ['tank', 'runner', 'runner', 'grunt', 'tank'],
      ['runner', 'tank', 'runner', 'tank', 'grunt', 'runner'],
      ['tank', 'tank', 'runner', 'runner', 'tank'],
      ['boss', 'tank', 'runner', 'runner', 'tank', 'grunt'],
    ],
  },
];

export function getLevel(levelId) {
  return LEVELS.find((level) => level.id === levelId);
}
