// 5×5까지는 칸 집합 하나를 32비트 정수로 표현할 수 있다.
export function countBits(mask) {
  let count = 0;
  while (mask) {
    mask &= mask - 1;
    count += 1;
  }
  return count;
}

export function cellsIn(mask) {
  const cells = [];
  while (mask) {
    const bit = mask & -mask;
    cells.push(31 - Math.clz32(bit));
    mask ^= bit;
  }
  return cells;
}

export function scanMask(size, { x, y, width, height }) {
  let mask = 0;
  for (let row = y; row < y + height; row += 1) {
    for (let column = x; column < x + width; column += 1) {
      mask |= 1 << (row * size + column);
    }
  }
  return mask;
}

function directStep(groups) {
  for (const group of groups) {
    if (group.count === 0 || group.count === countBits(group.mask)) {
      return {
        ...group,
        kind: 'direct',
        sources: [group.id],
        relic: group.count > 0,
      };
    }
  }
  return null;
}

function compareSteps(first, second, total) {
  const overlap = first.mask & second.mask;
  if (!overlap) return [];
  const firstOnly = first.mask & ~second.mask;
  const secondOnly = second.mask & ~first.mask;
  // 한 구역의 바깥 부분이 작거나 두 구역 합이 전체 수보다 크면 일부 유물은 반드시 겹친다.
  const minimumByArea = Math.max(0, first.count - countBits(firstOnly), second.count - countBits(secondOnly));
  const minimum = Math.max(minimumByArea, first.count + second.count - total.count);
  const maximum = Math.min(countBits(overlap), first.count, second.count);
  const parts = [
    { label: '두 구역에 겹치는 칸', mask: overlap, low: minimum, high: maximum },
    { label: '첫 번째 구역에만 있는 칸', mask: firstOnly, low: first.count - maximum, high: first.count - minimum },
    { label: '두 번째 구역에만 있는 칸', mask: secondOnly, low: second.count - maximum, high: second.count - minimum },
  ];
  return parts.filter(({ mask, low, high }) => mask && (high === 0 || low === countBits(mask)))
    .map(({ label, mask, low }) => ({
      kind: 'compare', sources: [first.id, second.id], label, mask, relic: low > 0,
      counts: [first.count, second.count], minimum, maximum,
      totalUsed: minimum > minimumByArea ? total.count : null,
    }));
}

function comparisonStep(scans, total) {
  // 스캔끼리 먼저 비교하고, 필요하면 보드 전체도 하나의 구역으로 사용한다.
  const groups = [...scans, total].filter(({ mask }) => mask);
  for (const [index, first] of groups.entries()) {
    for (const second of groups.slice(index + 1)) {
      const [step] = compareSteps(first, second, total);
      if (step) return step;
    }
  }
  return null;
}

export function deduce(level) {
  const full = (1 << (level.size ** 2)) - 1;
  const scans = level.scans.map((scan, id) => ({ id, count: scan.count, mask: scanMask(level.size, scan) }));
  const groups = [...scans, { id: -1, count: level.total, mask: full }];
  const steps = [];
  let relics = 0;
  let known = 0;
  while (known !== full) {
    const remaining = groups.map(({ id, count, mask }) => ({
      id, count: count - countBits(mask & relics), mask: mask & ~known,
    }));
    const step = directStep(remaining.filter(({ mask }) => mask))
      ?? comparisonStep(remaining.slice(0, -1), remaining.at(-1));
    if (!step) break;
    steps.push(step);
    known |= step.mask;
    if (step.relic) relics |= step.mask;
  }
  return { steps, relics, known, complete: known === full };
}
