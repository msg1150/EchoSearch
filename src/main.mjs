import { coordinate, levels, scanNumber } from './levels.mjs';
import { deduce, cellsIn, scanMask } from './deduction.mjs';
import { createGame, markCell, marks, placed, toggleScan, undo, verify } from './game.mjs';
import { hintText, nextHint } from './hints.mjs';

const ui = Object.fromEntries([...document.querySelectorAll('[id]')].map((node) => [node.id, node]));
const sessions = levels.map(createGame);
const deductions = levels.map(deduce);
const levelButtons = [];
const markLabels = ['미표시', '유물 후보', '빈칸 메모'];
const tutorialCopy = [
  '스캔 두 장에서 유물이 각각 1개라면, 두 구역에서 같은 유물을 셌을 수도 있습니다. 0개 구역도 지도에 대어 보세요.',
  '보드 전체의 유물 수와 스캔의 숫자가 같다면, 그 스캔 바깥에는 유물이 없습니다.',
];

let levelIndex = 0;
let cellButtons = [];
let scanButtons = [];
let scanMasks = [];
let hint = null;
let hintPhase = 0;

function make(tag, className, text = '') {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = text;
  return node;
}

function button(className, text = '') {
  const node = make('button', className, text);
  node.type = 'button';
  return node;
}

function drawLevelPicker() {
  for (const series of ['튜토리얼', '탐사']) {
    const group = make('div', 'level-group');
    const buttons = make('div', 'level-buttons');
    const options = document.createElement('optgroup');
    options.label = series;
    group.append(make('span', 'level-group-label', series), buttons);
    ui.levels.append(group);
    ui['level-menu'].append(options);
    for (const [index, level] of levels.entries()) {
      if (level.series !== series) continue;
      const item = button('level-button', level.number);
      item.addEventListener('click', () => loadLevel(index));
      levelButtons[index] = item;
      buttons.append(item);
      const option = document.createElement('option');
      option.value = index;
      options.append(option);
    }
  }
}

function drawBoard(game) {
  const { size } = game.level;
  ui.map.style.setProperty('--size', size);
  ui.letters.replaceChildren(...Array.from({ length: size }, (_, index) => make('span', '', coordinate(size, index)[0])));
  ui.numbers.replaceChildren(...Array.from({ length: size }, (_, index) => make('span', '', index + 1)));
  cellButtons = game.board.map((_, index) => {
    const cell = button('cell');
    cell.dataset.right = index % size === size - 1;
    cell.dataset.bottom = index >= size * (size - 1);
    cell.tabIndex = index === 0 ? 0 : -1;
    cell.addEventListener('focus', () => {
      for (const item of cellButtons) item.tabIndex = item === cell ? 0 : -1;
    });
    cell.addEventListener('click', () => {
      if (game.cleared) return;
      markCell(game, index);
      clearHint();
      render();
    });
    cell.addEventListener('keydown', (event) => moveFocus(event, index, size));
    return cell;
  });
  ui.cells.replaceChildren(...cellButtons);
}

function moveFocus(event, index, size) {
  const row = Math.floor(index / size);
  const column = index % size;
  const offsets = {
    ArrowLeft: column > 0 ? -1 : 0,
    ArrowRight: column < size - 1 ? 1 : 0,
    ArrowUp: row > 0 ? -size : 0,
    ArrowDown: row < size - 1 ? size : 0,
  };
  if (!Object.hasOwn(offsets, event.key)) return;
  event.preventDefault();
  cellButtons[index + offsets[event.key]].focus();
}

function rectangle(className, scan) {
  const area = make('span', className);
  area.style.setProperty('--row', scan.y + 1);
  area.style.setProperty('--column', scan.x + 1);
  area.style.setProperty('--width', scan.width);
  area.style.setProperty('--height', scan.height);
  return area;
}

function drawScans(game) {
  const { size, scans } = game.level;
  ui.scans.style.setProperty('--size', size);
  scanMasks = scans.map((scan) => scanMask(size, scan));
  scanButtons = scans.map((scan, id) => {
    const card = button('scan-card');
    const miniMap = make('span', 'mini-map');
    miniMap.setAttribute('aria-hidden', 'true');
    miniMap.append(rectangle('mini-area', scan));
    const label = make('span', 'scan-label');
    label.append(make('span', 'scan-id', `스캔 ${scanNumber(id)}`), make('span', 'scan-range', scan.range));
    const value = make('span', 'scan-value');
    value.append(make('strong', '', scan.count), make('small', '', '개'));
    card.append(miniMap, label, value);
    card.addEventListener('click', () => {
      toggleScan(game, id);
      clearHint();
      render();
    });
    return card;
  });
  ui.scans.replaceChildren(...scanButtons);
}

function clearHint() {
  hint = null;
  hintPhase = 0;
}

function loadLevel(index, focusTitle = false) {
  levelIndex = index;
  ui['level-menu'].value = index;
  const game = sessions[index];
  const { level } = game;
  clearHint();
  ui['stage-id'].textContent = `${level.series} ${level.number} · ${level.size}×${level.size}`;
  ui['stage-title'].textContent = level.title;
  ui.tutorial.hidden = !tutorialCopy[index];
  ui.tutorial.textContent = tutorialCopy[index] ?? '';
  drawBoard(game);
  drawScans(game);
  render();
  if (focusTitle) ui['stage-title'].focus();
}

function renderMap(game) {
  const hinted = hintPhase === 3 && hint ? hint.missing[0] : -1;
  const outlines = game.selected.map((id, slot) => rectangle(`scan-outline ${slot === 0 ? 'first' : 'second'}`, game.level.scans[id]));
  ui.outlines.replaceChildren(...outlines);
  for (const [index, cell] of cellButtons.entries()) {
    const membership = game.selected.filter((id) => (scanMasks[id] & (1 << index)) !== 0);
    const coverage = membership.reduce((mask, id) => mask | (1 << game.selected.indexOf(id)), 0);
    const mark = game.board[index];
    const label = [coordinate(game.level.size, index), markLabels[mark]];
    if (membership.length) label.push(`스캔 ${membership.map(scanNumber).join(', ')} 범위`);
    cell.setAttribute('aria-label', label.join(', '));
    cell.setAttribute('aria-disabled', game.cleared);
    cell.dataset.scan = coverage;
    cell.dataset.hint = index === hinted;
    if (cell.dataset.mark === String(mark)) continue;
    cell.dataset.mark = mark;
    cell.replaceChildren();
    if (mark !== marks.unknown) {
      const marker = make('span', mark === marks.relic ? 'gem' : 'cross');
      marker.setAttribute('aria-hidden', 'true');
      cell.append(marker);
    }
  }
}

function renderScans(game) {
  ui['scan-count'].textContent = `${game.selected.length} / 2`;
  for (const [id, card] of scanButtons.entries()) {
    const scan = game.level.scans[id];
    const slot = game.selected.indexOf(id) + 1;
    const failed = game.failed.includes(id);
    card.dataset.slot = slot;
    card.dataset.failed = failed;
    card.setAttribute('aria-pressed', Boolean(slot));
    card.setAttribute('aria-label', `스캔 ${scanNumber(id)}, ${scan.range}, 유물 ${scan.count}개${failed ? ', 개수 불일치' : ''}`);
  }
}

function renderActions(game) {
  const count = placed(game);
  const { total } = game.level;
  const remaining = total - count;
  const tallyText = `${count} / ${total}`;
  if (ui['tally-count'].textContent !== tallyText) ui['tally-count'].textContent = tallyText;
  ui.tally.dataset.over = remaining < 0;
  ui['relic-mode'].setAttribute('aria-pressed', game.mode === marks.relic);
  ui['empty-mode'].setAttribute('aria-pressed', game.mode === marks.empty);
  ui.undo.disabled = !game.history.length;
  ui['hint-button'].disabled = game.cleared;
  ui['hint-button'].textContent = hintPhase === 0 ? '힌트' : hint && hintPhase < 3 ? '힌트 더 보기' : '힌트 닫기';
  ui['hint-button'].setAttribute('aria-expanded', hintPhase > 0);
  ui.hint.hidden = hintPhase === 0;
  ui['hint-phase'].textContent = hint ? `힌트 ${hintPhase}/3` : '힌트';
  const message = hintPhase ? hintText(game, hint, hintPhase) : '';
  if (ui['hint-text'].textContent !== message) ui['hint-text'].textContent = message;

  ui.verify.disabled = game.cleared ? levelIndex === levels.length - 1 : remaining !== 0;
  ui.verify.textContent = game.cleared ? (ui.verify.disabled ? '클리어' : '다음 퍼즐') : '검증';
  let status = '유물 수가 맞으면 검증할 수 있습니다.';
  let state = '';
  if (remaining < 0) status = `유물 후보를 ${-remaining}개 지우세요.`;
  if (game.failed.length) {
    state = 'failed';
    status = `유물 수가 맞지 않는 스캔은 ${game.failed.map(scanNumber).join(', ')}입니다.`;
  }
  if (game.cleared) {
    state = 'cleared';
    status = '클리어! 모든 스캔의 유물 수가 맞습니다.';
  }
  if (ui.status.textContent !== status) ui.status.textContent = status;
  ui.status.dataset.state = state;
}

function render() {
  const game = sessions[levelIndex];
  for (const [index, item] of levelButtons.entries()) {
    const { level, cleared } = sessions[index];
    if (index === levelIndex) item.setAttribute('aria-current', 'step');
    else item.removeAttribute('aria-current');
    item.classList.toggle('is-cleared', cleared);
    item.setAttribute('aria-label', `${level.series} ${level.number}, ${level.title}${cleared ? ', 클리어' : ''}`);
    const optionLabel = `${level.series} ${level.number} · ${level.title}${cleared ? ' (클리어)' : ''}`;
    const option = ui['level-menu'].options[index];
    if (option.textContent !== optionLabel) option.textContent = optionLabel;
  }
  renderMap(game);
  renderScans(game);
  renderActions(game);
}

for (const [id, mode] of [['relic-mode', marks.relic], ['empty-mode', marks.empty]]) {
  ui[id].addEventListener('click', () => {
    sessions[levelIndex].mode = mode;
    render();
  });
}
ui.undo.addEventListener('click', () => {
  undo(sessions[levelIndex]);
  clearHint();
  render();
});
ui['hint-button'].addEventListener('click', () => {
  const game = sessions[levelIndex];
  if (hintPhase === 0) {
    hint = nextHint(game, deductions[levelIndex]);
    hintPhase = 1;
    if (hint) game.selected = hint.step.sources.filter((id) => id >= 0);
  } else if (hint && hintPhase < 3) {
    hintPhase += 1;
  } else {
    clearHint();
  }
  render();
  // 마지막 단계에서는 안내하는 칸이 모바일 화면에도 들어오게 한다.
  if (hint && hintPhase === 3) cellButtons[hint.missing[0]].scrollIntoView({ block: 'nearest' });
});
ui.verify.addEventListener('click', () => {
  const game = sessions[levelIndex];
  if (game.cleared) {
    loadLevel(levelIndex + 1, true);
    return;
  }
  clearHint();
  verify(game);
  render();
});
ui['level-menu'].addEventListener('change', (event) => loadLevel(Number(event.currentTarget.value)));

drawLevelPicker();
loadLevel(0);
