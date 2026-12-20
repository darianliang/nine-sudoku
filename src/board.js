const boardElement = document.querySelector('#board');
const summary = document.querySelector('#summary');
let puzzle;

function renderBoard() {
  const cells = puzzle.given.map((value, index) => {
    const cell = document.createElement('div');
    cell.className = value ? 'cell fixed' : 'cell';
    cell.setAttribute('role', 'img');
    cell.setAttribute('aria-label',
      'Row ' + (row(index) + 1) + ', column ' + (col(index) + 1) +
      ', ' + (value || 'empty'));
    if (value) {
      const digit = document.createElement('span');
      digit.className = 'digit';
      digit.textContent = value;
      cell.append(digit);
    }
    return cell;
  });
  boardElement.replaceChildren(...cells);
  const clues = puzzle.given.filter(Boolean).length;
  summary.textContent = clues + ' clues · ' + (81 - clues) + ' empty';
}

function newPuzzle() {
  puzzle = generatePuzzle();
  renderBoard();
}

document.querySelector('#fresh').addEventListener('click', newPuzzle);
newPuzzle();
