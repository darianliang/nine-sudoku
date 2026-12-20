const boardElement = document.querySelector('#board');
const summary = document.querySelector('#summary');
const pad = document.querySelector('#pad');
const answerButton = document.querySelector('#answer');
const guessButton = document.querySelector('#guess');
let puzzle, values, selected, notes, guessing;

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
    cell.className = styles.join(' ');
    cell.setAttribute('aria-pressed', String(i === selected));
    cell.setAttribute('aria-label', 'Row ' + (row(i) + 1) + ', column ' +
      (col(i) + 1) + ', ' + (value || description) + (fixed ? ', fixed' : ''));
  });

  keys.forEach((key, i) => {
    const count = values.filter(n => n === i + 1).length;
    key.className = count >= 9 ? 'filled' : '';
    key.disabled = Boolean(puzzle.given[selected]);
  });
  const empty = values.filter(v => !v).length;
  summary.textContent = empty ? empty + ' empty' :
    values.every((n, i) => n === puzzle.solution[i]) ? 'Solved!' : 'Check your answers';
}

function enterDigit(n) {
  if (puzzle.given[selected]) return;
  const i = selected;
  if (guessing) {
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

function newPuzzle() {
  puzzle = generatePuzzle();
  values = puzzle.given.slice();
  notes = Array(81).fill(0);
  setMode(false);
  selected = values.indexOf(0);
  renderBoard();
}

document.addEventListener('keydown', event => {
  if (event.metaKey || event.ctrlKey || event.altKey) return;
  if (event.key === ' ') {
    event.preventDefault();
    if (!event.repeat) setMode(!guessing);
  }
  if (/^[1-9]$/.test(event.key)) enterDigit(Number(event.key));
});

document.querySelector('#fresh').onclick = () => {
  if ((notes.some(Boolean) || values.some((v, i) => v !== puzzle.given[i])) &&
      !confirm('Replace this puzzle and discard your entries?')) return;
  newPuzzle();
};
newPuzzle();
