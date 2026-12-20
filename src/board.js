const boardElement = document.querySelector('#board');
const summary = document.querySelector('#summary');
const pad = document.querySelector('#pad');
const answerButton = document.querySelector('#answer');
const guessButton = document.querySelector('#guess');
const undoButton = document.querySelector('#undo');
const eraseButton = document.querySelector('#erase');
const hintButton = document.querySelector('#hint');
const moves = [];
let puzzle, values, selected, notes, guessing;

const checkButton = document.querySelector('#check');
const pauseButton = document.querySelector('#pause');
const timeLabel = document.querySelector('#time');
const paused = document.querySelector('#paused');
const pending = new Set();
let autoCheck = true;
let checks = 0;
let elapsedMs = 0;
let startedAt = null;
let solved = false;

const scores = document.querySelector('#scores');
const historyButton = document.querySelector('#history');
const storageKey = 'nine.game.v1';
let results = [];
let recorded = false;

function saveGame() {
  if (!puzzle) return;
  try {
    localStorage.setItem(storageKey, JSON.stringify({
      puzzle, values, notes, selected, guessing, autoCheck, checks, moves,
      pending: [...pending], elapsedMs, results, recorded
    }));
  } catch {
    document.querySelector('#warning').hidden = false;
  }
}

function restoreGame() {
  try {
    const data = JSON.parse(localStorage.getItem(storageKey));
    if (!data) return false;
    const valid = (a, max) => Array.isArray(a) && a.length === 81 &&
      a.every(n => Number.isInteger(n) && n >= 0 && n <= max);
    if (!valid(data.puzzle.given, 9) || !valid(data.puzzle.solution, 9) ||
        !valid(data.values, 9) || !valid(data.notes, 511) ||
        !ids.includes(data.selected) || !Array.isArray(data.moves) ||
        !Array.isArray(data.pending) || !Array.isArray(data.results) ||
        !Number.isFinite(data.elapsedMs)) return false;
    ({puzzle, values, notes, selected, autoCheck, checks, elapsedMs, results, recorded} = data);
    data.moves.forEach(move => moves.push(move));
    data.pending.forEach(i => pending.add(i));
    setMode(data.guessing);
    renderBoard();
    return true;
  } catch {
    return false;
  }
}

function duration(seconds) {
  return [Math.floor(seconds / 60), seconds % 60]
    .map(n => String(n).padStart(2, '0')).join(':');
}

historyButton.onclick = () => {
  const times = results.map(r => r.seconds);
  const total = times.reduce((sum, t) => sum + t, 0);
  document.querySelector('#solves').textContent = times.length;
  document.querySelector('#best').textContent = times.length ?
    duration(times.reduce((a, b) => Math.min(a, b))) : '—';
  document.querySelector('#average').textContent = times.length ?
    duration(Math.round(total / times.length)) : '—';
  const rows = document.querySelector('#rows');
  rows.replaceChildren();
  document.querySelector('#empty').hidden = times.length > 0;
  results.slice().reverse().forEach((result, i) => {
    const tr = document.createElement('tr');
    for (const field of [times.length - i, result.date, duration(result.seconds), result.checks]) {
      const td = document.createElement('td');
      td.textContent = field;
      tr.append(td);
    }
    rows.append(tr);
  });
  scores.showModal();
  syncClock();
};
document.querySelector('#back').onclick = () => scores.close();
scores.onclose = syncClock;

// Keep partial seconds across pauses. The interval only refreshes the display.
function updateClock() {
  const total = elapsedMs + (startedAt === null ? 0 : performance.now() - startedAt);
  const seconds = Math.floor(total / 1000);
  timeLabel.textContent = [Math.floor(seconds / 60), seconds % 60]
    .map(n => String(n).padStart(2, '0')).join(':');
}

function syncClock() {
  const now = performance.now();
  if (startedAt !== null) elapsedMs += now - startedAt;
  startedAt = document.hidden || paused.open || scores.open || solved ? null : now;
  updateClock();
}

function checkpoint() {
  syncClock();
  saveGame();
}
document.addEventListener('visibilitychange', checkpoint);
if (typeof window !== 'undefined') window.addEventListener('pagehide', checkpoint);
setInterval(() => { if (startedAt !== null) checkpoint(); }, 1000);
setInterval(updateClock, 250);
pauseButton.onclick = () => {
  if (solved) return;
  paused.showModal();
  syncClock();
  document.querySelector('#elapsed').textContent = 'Elapsed time ' + timeLabel.textContent;
};
document.querySelector('#resume').onclick = () => paused.close();
paused.onclose = syncClock;

checkButton.onclick = () => {
  autoCheck = !autoCheck;
  if (autoCheck) {
    checks += pending.size;
    pending.clear();
  }
  renderBoard();
};

function setMode(useGuesses) {
  guessing = useGuesses;
  answerButton.setAttribute('aria-pressed', String(!guessing));
  guessButton.setAttribute('aria-pressed', String(guessing));
}

answerButton.onclick = () => setMode(false);
guessButton.onclick = () => setMode(true);

const cells = ids.map(index => {
  const cell = document.createElement('button');
  cell.type = 'button';
  const digit = document.createElement('span');
  digit.className = 'digit';
  const marks = document.createElement('span');
  marks.className = 'notes';
  const slots = range(9).map(() => document.createElement('span'));
  marks.append(...slots);
  cell.append(digit, marks);
  cell.onclick = () => {
    selected = index;
    renderBoard();
  };
  boardElement.append(cell);
  return {cell, digit, marks, slots};
});

const keys = range(9).map(index => {
  const n = index + 1;
  const key = document.createElement('button');
  key.type = 'button';
  key.textContent = n;
  key.onclick = () => enterDigit(n);
  pad.append(key);
  return key;
});

function renderBoard() {
  cells.forEach(({cell, digit, marks, slots}, i) => {
    const value = values[i];
    const fixed = puzzle.given[i] !== 0;
    cell.tabIndex = i === selected ? 0 : -1;
    digit.textContent = value || '';
    marks.hidden = !notes[i];
    const candidates = [];
    slots.forEach((slot, j) => {
      const present = notes[i] & (1 << j);
      slot.textContent = present ? j + 1 : '';
      if (present) candidates.push(j + 1);
    });
    const description = candidates.length ? 'guesses ' + candidates.join(', ') : 'empty';
    const styles = ['cell'];
    if (fixed) styles.push('fixed');
    if (peers[selected].includes(i)) styles.push('peer');
    if (value && value === values[selected]) styles.push('same');
    if (i === selected) styles.push('selected');
    const bad = autoCheck && value && value !== puzzle.solution[i];
    const conflict = value && !fixed && peers[i].some(j => values[j] === value);
    if (bad) styles.push('bad');
    if (conflict) styles.push('conflict');
    cell.className = styles.join(' ');
    cell.setAttribute('aria-pressed', String(i === selected));
    cell.setAttribute('aria-label', 'Row ' + (row(i) + 1) + ', column ' +
      (col(i) + 1) + ', ' + (value || description) + (fixed ? ', fixed' : '') +
      (bad ? ', incorrect' : '') + (conflict ? ', duplicate' : ''));
  });

  keys.forEach((key, i) => {
    const count = values.filter(n => n === i + 1).length;
    key.className = count >= 9 ? 'filled' : '';
    key.setAttribute('aria-label', (i + 1) + ', ' + count + ' on the board');
    key.disabled = Boolean(puzzle.given[selected]);
  });
  undoButton.disabled = moves.length === 0;
  eraseButton.disabled = Boolean(puzzle.given[selected]) || !(values[selected] || notes[selected]);
  hintButton.disabled = values.every((v, i) => v === puzzle.solution[i]);
  checkButton.setAttribute('aria-checked', String(autoCheck));
  document.querySelector('#count').textContent = checks + (checks === 1 ? ' check' : ' checks');
  solved = hintButton.disabled;
  pauseButton.disabled = solved;
  document.querySelector('#reset').disabled = solved || !moves.length;
  document.querySelector('#fresh').textContent = solved ? 'Next puzzle' : 'New puzzle';
  syncClock();
  if (solved && !recorded) {
    recorded = true;
    results.push({date: new Date().toLocaleDateString(), seconds: Math.floor(elapsedMs / 1000), checks});
  }
  saveGame();
  const empty = values.filter(v => !v).length;
  summary.textContent = empty ? empty + ' empty' :
    values.every((n, i) => n === puzzle.solution[i]) ? 'Solved!' : 'Check your answers';
}

function enterDigit(n, hint = false) {
  if (puzzle.given[selected]) return;
  const i = selected;
  const pencil = guessing && !hint && n !== 0;
  if (!pencil && values[i] === n && !notes[i]) return;

  // Each action edits exactly one cell. Save its previous contents.
  moves.push({index: i, value: values[i], marks: notes[i], pending: pending.has(i)});
  pending.delete(i);
  if (n && !pencil && !hint) {
    if (autoCheck) checks++;
    else pending.add(i);
  }
  if (pencil) {
    // Bits 0 through 8 represent pencil marks 1 through 9.
    const bit = 1 << (n - 1);
    if (values[i]) {
      notes[i] = (1 << (values[i] - 1)) | bit;
      values[i] = 0;
    } else {
      notes[i] ^= bit;
    }
  } else {
    values[i] = n;
    notes[i] = 0;
  }
  renderBoard();
}

function undoMove() {
  const last = moves.pop();
  if (!last) return;
  selected = last.index;
  pending.delete(selected);
  if (last.pending) {
    if (autoCheck) checks++;
    else pending.add(selected);
  }
  values[selected] = last.value;
  notes[selected] = last.marks;
  renderBoard();
}

function giveHint() {
  // If this cell is correct, reveal the first unfinished or incorrect one.
  const i = values[selected] !== puzzle.solution[selected] ? selected :
    values.findIndex((v, j) => v !== puzzle.solution[j]);
  if (i < 0) return;
  selected = i;
  enterDigit(puzzle.solution[i], true);
}

undoButton.onclick = undoMove;
eraseButton.onclick = () => enterDigit(0);
hintButton.onclick = giveHint;

function newPuzzle() {
  puzzle = generatePuzzle();
  resetProgress();
}

document.querySelector('#reset').onclick = () => {
  if (!solved && confirm('Clear your entries and restart this puzzle?')) resetProgress();
};

function resetProgress() {
  recorded = false;
  moves.length = 0;
  checks = 0;
  pending.clear();
  elapsedMs = 0;
  startedAt = null;
  values = puzzle.given.slice();
  notes = Array(81).fill(0);
  setMode(false);
  selected = values.indexOf(0);
  renderBoard();
}

document.addEventListener('keydown', event => {
  if (paused.open || scores.open || event.altKey) return;
  if (event.metaKey || event.ctrlKey) {
    if (!event.shiftKey && event.key.toLowerCase() === 'z') {
      event.preventDefault();
      undoMove();
    }
    return;
  }
  const delta = {ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [-1, 0], ArrowDown: [1, 0]}[event.key];
  if (delta) {
    event.preventDefault();
    selected = ((row(selected) + delta[0] + 9) % 9) * 9 + (col(selected) + delta[1] + 9) % 9;
    renderBoard();
    cells[selected].cell.focus({preventScroll: true});
    return;
  }
  if (['Backspace', 'Delete', '0'].includes(event.key)) {
    event.preventDefault();
    enterDigit(0);
    return;
  }
  if (event.key === ' ') {
    if (event.target?.tagName === 'BUTTON' && !boardElement.contains(event.target)) return;
    event.preventDefault();
    if (!event.repeat) setMode(!guessing);
  }
  if (/^[1-9]$/.test(event.key)) enterDigit(Number(event.key));
});

document.querySelector('#fresh').onclick = () => {
  if (!solved && (notes.some(Boolean) || values.some((v, i) => v !== puzzle.given[i])) &&
      !confirm('Replace this puzzle and discard your entries?')) return;
  newPuzzle();
};
if (!restoreGame()) newPuzzle();
