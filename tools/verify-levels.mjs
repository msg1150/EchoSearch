import assert from 'node:assert/strict';
import { cellsIn, deduce } from '../src/deduction.mjs';
import { createGame, markCell, marks, undo, verify } from '../src/game.mjs';
import { nextHint, sourceName } from '../src/hints.mjs';
import { coordinate, levels } from '../src/levels.mjs';

function enumerate(level) {
  // 힌트 계산과 별개로 총 유물 수를 만족하는 모든 배치를 확인한다.
  let combinations = 0;
  const solutions = [];
  const board = Array(level.size ** 2).fill(0);
  const scanCells = level.scans.map(({ x, y, width, height }) => board.flatMap((_, index) => {
    const row = Math.floor(index / level.size);
    const col = index % level.size;
    return row >= y && row < y + height && col >= x && col < x + width ? [index] : [];
  }));
  function visit(start, remaining) {
    if (remaining === 0) {
      combinations += 1;
      const matches = scanCells.every((cells, index) => cells.reduce((sum, cell) => sum + board[cell], 0) === level.scans[index].count);
      if (matches) solutions.push(board.flatMap((value, index) => value ? [index] : []));
      return;
    }
    for (let index = start; index <= board.length - remaining; index += 1) {
      board[index] = 1;
      visit(index + 1, remaining - 1);
      board[index] = 0;
    }
  }
  visit(0, level.total);
  return { combinations, solutions };
}

assert.equal(levels.length, 10);
for (const [index, level] of levels.entries()) {
  assert.equal(level.size, index < 2 ? 3 : 5);
  if (index >= 2) assert.ok(level.scans.length >= 5 && level.scans.length <= 7);
  assert.ok(level.total > 0 && level.total < level.size ** 2);
  assert.equal(new Set(level.scans.map(({ range }) => range)).size, level.scans.length);
  for (const { x, y, width, height, count } of level.scans) {
    assert.ok(x >= 0 && y >= 0 && x + width <= level.size && y + height <= level.size);
    assert.ok(width * height === 4 || width * height === 6);
    assert.ok(count >= 0 && count <= width * height);
  }
  const { combinations, solutions } = enumerate(level);
  assert.equal(solutions.length, 1, `${level.title}의 해가 유일해야 합니다.`);
  const deduction = deduce(level);
  assert.equal(deduction.complete, true, `${level.title}의 논리 풀이가 완결되어야 합니다.`);
  assert.deepEqual(cellsIn(deduction.relics), solutions[0]);

  const game = createGame(level);
  assert.equal(verify(game), false);
  for (const step of deduction.steps) {
    assert.equal(nextHint(game, deduction).step, step);
    game.mode = step.relic ? marks.relic : marks.empty;
    for (const cell of cellsIn(step.mask)) markCell(game, cell);
  }
  assert.equal(nextHint(game, deduction), null);
  assert.equal(verify(game), true);
  undo(game);
  assert.equal(game.cleared, false);

  const labels = (cells) => cells.map((cell) => coordinate(level.size, cell)).join(', ');
  console.log(`${level.series} ${level.number} ${level.title} | ${combinations}개 배치 | 유일해 ${labels(solutions[0])}`);
  if (process.argv.includes('--steps')) {
    for (const step of deduction.steps) {
      const source = step.sources.map(sourceName).join(' + ');
      const calculation = step.kind === 'direct'
        ? `남은 유물 ${step.count}개`
        : `남은 유물 ${step.counts.join('개 / ')}개${step.totalUsed === null ? '' : `, 보드 전체 ${step.totalUsed}개`}, 교집합 ${step.minimum}~${step.maximum}개`;
      console.log(`  ${source} / ${calculation} / ${step.relic ? '유물' : '빈칸'} ${labels(cellsIn(step.mask))}`);
    }
  }
}
