import { cellsIn } from './deduction.mjs';
import { marks } from './game.mjs';
import { coordinate, scanNumber } from './levels.mjs';

export function sourceName(id) {
  return id < 0 ? '보드 전체' : `스캔 ${scanNumber(id)}`;
}

export function explain(step) {
  if (step.kind === 'direct') {
    return step.relic
      ? '남은 유물 수와 미확정 칸 수가 같습니다. 그 칸마다 유물이 있습니다.'
      : '이 구역에서 더 찾을 유물이 0개입니다. 남은 칸은 모두 비어 있습니다.';
  }
  const [first, second] = step.counts;
  const shared = step.minimum === step.maximum ? `${step.minimum}개` : `${step.minimum}~${step.maximum}개`;
  const total = step.totalUsed === null ? '' : `보드 전체에는 ${step.totalUsed}개가 남았습니다. `;
  return `이미 확정한 칸을 빼면 두 구역의 유물은 순서대로 ${first}개, ${second}개입니다. `
    + `${total}겹치는 칸의 유물 수는 ${shared}입니다. 따라서 ${step.label}에는 ${step.relic ? '모두 유물이 있습니다' : '유물이 없습니다'}.`;
}

export function nextHint(game, deduction) {
  // 플레이어의 추측을 논리의 전제로 삼지 않고, 확정 가능한 표시부터 안내한다.
  for (const step of deduction.steps) {
    const target = step.relic ? marks.relic : marks.empty;
    const missing = cellsIn(step.mask).filter((index) => game.board[index] !== target);
    if (missing.length) return { step, missing };
  }
  return null;
}

export function hintText(game, hint, phase) {
  if (!hint) return '모든 칸의 판단이 단서와 같습니다. 검증 버튼을 눌러 보세요.';
  const { step, missing } = hint;
  if (phase === 1) {
    const sources = step.sources.map(sourceName).join(' · ');
    return `${sources}의 유물 수를 ${step.kind === 'compare' ? '비교하세요' : '살펴보세요'}.`;
  }
  if (phase === 2) return explain(step);
  const index = missing[0];
  const label = coordinate(game.level.size, index);
  return `${label} 칸에 ${step.relic ? '유물 후보를 표시' : '빈칸 메모를 표시'}하세요.`;
}
