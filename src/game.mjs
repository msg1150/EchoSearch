// 표시값: 0은 미표시, 1은 유물 후보, 2는 빈칸 메모다.
export const marks = { unknown: 0, relic: 1, empty: 2 };

export function createGame(level) {
  return {
    level, board: Array(level.size ** 2).fill(marks.unknown), history: [], selected: [],
    mode: marks.relic, failed: [], cleared: false,
  };
}

export function toggleScan(game, id) {
  const index = game.selected.indexOf(id);
  game.selected = index < 0 ? [...game.selected.slice(-1), id] : game.selected.filter((item) => item !== id);
}

export function markCell(game, index) {
  if (game.cleared) return;
  const previous = game.board[index];
  game.history.push({ index, previous });
  game.board[index] = previous === game.mode ? marks.unknown : game.mode;
  game.failed = [];
}

export function undo(game) {
  const change = game.history.pop();
  if (!change) return;
  game.board[change.index] = change.previous;
  game.failed = [];
  game.cleared = false;
}

export function placed(game) {
  return game.board.filter((value) => value === marks.relic).length;
}

export function verify(game) {
  if (placed(game) !== game.level.total) return false;
  const { scans, size } = game.level;
  game.failed = [];
  for (const [id, scan] of scans.entries()) {
    let count = 0;
    for (let row = scan.y; row < scan.y + scan.height; row += 1) {
      for (let col = scan.x; col < scan.x + scan.width; col += 1) {
        if (game.board[row * size + col] === marks.relic) count += 1;
      }
    }
    if (count !== scan.count) game.failed.push(id);
  }
  game.cleared = game.failed.length === 0;
  return game.cleared;
}
