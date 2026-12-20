const boardElement = document.querySelector('#board');
const summary = document.querySelector('#summary');
const pad = document.querySelector('#pad');
let puzzle, values, selected;

const cells = ids.map(index => {
  const cell = document.createElement('button');
  cell.type = 'button';
  const digit = document.createElement('span');
  digit.className = 'digit';
  cell.append(digit);
  cell.onclick = () => {
    selected = index;
    renderBoard();
  };
  boardElement.append(cell);
  return {cell, digit};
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
  cells.forEach(({cell, digit}, i) => {
    const value = values[i];
    const fixed = puzzle.given[i] !== 0;
    digit.textContent = value || '';
    const styles = ['cell'];
    if (fixed) styles.push('fixed');
    if (peers[selected].includes(i)) styles.push('peer');
    if (value && value === values[selected]) styles.push('same');
    if (i === selected) styles.push('selected');
    cell.className = styles.join(' ');
    cell.setAttribute('aria-pressed', String(i === selected));
    cell.setAttribute('aria-label', 'Row ' + (row(i) + 1) + ', column ' +
      (col(i) + 1) + ', ' + (value || 'empty') + (fixed ? ', fixed' : ''));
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
  values[selected] = n;
  renderBoard();
}

function newPuzzle() {
  puzzle = generatePuzzle();
  values = puzzle.given.slice();
  selected = values.indexOf(0);
  renderBoard();
}

document.addEventListener('keydown', event => {
  if (event.metaKey || event.ctrlKey || event.altKey) return;
  if (/^[1-9]$/.test(event.key)) enterDigit(Number(event.key));
});

document.querySelector('#fresh').onclick = () => {
  if (values.some((v, i) => v !== puzzle.given[i]) &&
      !confirm('Replace this puzzle and discard your entries?')) return;
  newPuzzle();
};
newPuzzle();
