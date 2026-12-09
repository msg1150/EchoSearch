// 범위는 좌상단:우하단 순서이며 양쪽 좌표를 모두 포함한다.
const records = [
  ['첫 잔향', 3, 1, 'A1:B2=1 B1:C2=1 A2:B3=0'],
  ['같은 유물 두 번', 3, 2, 'A2:C3=2 A1:C2=2 B1:C3=2'],
  ['지표 조사', 5, 3, 'B1:C2=1 A3:B4=1 A1:B3=0 B2:C4=0 D3:E4=1 D2:E3=0 C3:D4=0'],
  ['두 개의 흔적', 5, 2, 'C1:D3=1 C2:D4=2 A4:C5=0 D1:E2=1 A2:B4=0'],
  ['묻힌 통로', 5, 3, 'B3:C5=1 C3:D4=2 B2:D3=2 D1:E3=0 A1:B3=1'],
  ['맞물린 수로', 5, 4, 'B3:D4=3 A2:C3=0 B3:C5=2 B4:D5=2 D3:E4=2 D1:E3=1 A4:B5=1'],
  ['사라진 경계', 5, 4, 'D2:E4=2 B1:C2=1 A1:B2=1 C1:D3=3 C1:E2=1 A2:C3=2 D3:E5=1'],
  ['침식된 석실', 5, 5, 'A1:B3=0 D1:E3=2 C3:D5=1 B2:C4=2 A3:C4=1 D3:E4=3 C2:D4=2'],
  ['메아리의 축', 5, 5, 'D3:E5=3 A3:B5=1 C2:E3=2 A2:C3=2 B2:D3=3 D2:E4=1 B3:C4=1'],
  ['마지막 단층', 5, 6, 'C1:D3=2 A2:B3=3 D2:E4=1 B2:C4=1 A1:C2=1 D1:E2=2 D1:E3=3'],
];

export function coordinate(size, index) {
  return `${String.fromCharCode(65 + index % size)}${Math.floor(index / size) + 1}`;
}

export function scanNumber(id) {
  return String(id + 1).padStart(2, '0');
}

function readScan(text) {
  const [, left, top, right, bottom, count] = text.match(/^([A-E])([1-5]):([A-E])([1-5])=(\d+)$/);
  const x = left.charCodeAt(0) - 65;
  const y = Number(top) - 1;
  return {
    x, y, width: right.charCodeAt(0) - 64 - x, height: Number(bottom) - y,
    count: Number(count), range: `${left}${top}–${right}${bottom}`,
  };
}

export const levels = records.map(([title, size, total, scans], index) => ({
  title, size, total, scans: scans.split(' ').map(readScan),
  series: index < 2 ? '튜토리얼' : '탐사', number: index < 2 ? index + 1 : index - 1,
}));
