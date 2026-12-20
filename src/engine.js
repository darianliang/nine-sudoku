// Sudoku board: 81 digits in row order. Zero represents an empty cell.
const range = n => Array.from({length: n}, (_, i) => i);
const ids = range(81);
const row = i => Math.floor(i / 9);
const col = i => i % 9;
const box = i => 3 * Math.floor(i / 27) + Math.floor(col(i) / 3);

function shuffle(items) {
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}

// first=true returns one randomized solution, or undefined if impossible.
// Otherwise count solutions up to two (two means at least two).
function solve(grid, first = false) {
  if (!Array.isArray(grid) || grid.length !== 81 ||
      ids.some(i => !Number.isInteger(grid[i]) || grid[i] < 0 || grid[i] > 9)) {
    throw new TypeError('Expected 81 integer cells from 0 through 9');
  }
  const board = grid.slice();
  const masks = Array(27).fill(0); // 9 rows, 9 columns, 9 boxes
  let answer;
  let count = 0;

  function used(i) {
    return masks[row(i)] | masks[9 + col(i)] | masks[18 + box(i)];
  }

  function toggle(i, bit) {
    masks[row(i)] ^= bit;
    masks[9 + col(i)] ^= bit;
    masks[18 + box(i)] ^= bit;
  }

  for (const i of ids) {
    if (!board[i]) continue;
    const bit = 1 << board[i];
    if (used(i) & bit) return first ? undefined : 0;
    toggle(i, bit);
  }

  function search() {
    // Try the most constrained cell first. Bits 1 through 9 represent digits.
    let cell = -1;
    let choices;
    for (const i of ids) {
      if (board[i]) continue;
      const available = 0b1111111110 & ~used(i);
      if (!available) return;
      const options = [];
      for (let n = 1; n <= 9; n++) {
        if (available & (1 << n)) options.push(n);
      }
      if (cell === -1 || options.length < choices.length) {
        cell = i;
        choices = options;
        if (options.length === 1) break;
      }
    }
    if (cell === -1) {
      count++;
      answer = board.slice();
      return;
    }
    if (first) shuffle(choices);
    for (const digit of choices) {
      board[cell] = digit;
      toggle(cell, 1 << digit);
      search();
      // Restore the previous state before trying the next choice.
      toggle(cell, 1 << digit);
      board[cell] = 0;
      if (count >= (first ? 1 : 2)) return;
    }
  }

  search();
  return first ? answer : count;
}

function generateSolution() {
  return solve(Array(81).fill(0), true);
}

const units=[row,col,box].flatMap(key=>range(9).map(n=>ids.filter(i=>key(i)===n)))
const peers=ids.map(i=>ids.filter(j=>i!==j&&(row(i)===row(j)||col(i)===col(j)||box(i)===box(j))))
const single=m=>m!==0&&(m&(m-1))===0
// A puzzle must stall on singles, then finish logically without branching.
function rate(given){
 const candidates=given.map((v,i)=>v?0:peers[i].reduce((mask,j)=>mask&~(1<<given[j]),1022))
 let steps=0
 function place(i,bit){
  candidates[i]=0
  for(const j of peers[i]) candidates[j]&=~bit
 }
 function remove(group,mask,except){
  let changed=false
  for(const j of group)if((candidates[j]&mask)&&!except.includes(j)){
   candidates[j]&=~mask
   changed=true
  }
  return changed
 }
 solving:while(true){
  const i=candidates.findIndex(single)
  if(i>=0){place(i,candidates[i]);continue}
  if(!candidates.some(Boolean))return steps
  const locks=[]
  for(const group of units){
   for(let bit=2;bit<=512;bit*=2){
    const spots=group.filter(j=>candidates[j]&bit)
    if(spots.length===1){place(spots[0],bit);continue solving}
    if(spots.length===2||spots.length===3)locks.push([group,bit,spots])
   }
  }
  // Pointing and claiming within a box and a line.
  for(const [group,bit,spots] of locks){
   for(const target of [units[row(spots[0])],units[9+col(spots[0])],units[18+box(spots[0])]]){
    if(group!==target&&spots.every(j=>target.includes(j))&&remove(target,bit,spots)){
     steps++;continue solving
    }
   }
  }
  // Naked pairs.
  for(const group of units)for(const j of group){
   const mask=candidates[j]
   if(!single(mask&(mask-1)))continue
   const pair=group.filter(k=>candidates[k]===mask)
   if(pair.length===2&&remove(group,mask,pair)){steps++;continue solving}
  }
  return -1
 }
}

// Target 54 blanks. Keep a clue if removing it would allow another solution.
function generatePuzzle() {
  while (true) {
    const solution = generateSolution();
    const given = solution.slice();
    let blanks = 0;
    for (const i of shuffle(ids.slice())) {
      given[i] = 0;
      if (solve(given) !== 1) {
        given[i] = solution[i];
      } else if (++blanks === 54) {
        break;
      }
    }

    // Require at least one locked-candidate or naked-pair elimination.
    const steps = rate(given);
    if (steps > 0) return {given, solution, steps};
  }
}

if (typeof module !== 'undefined') {
  module.exports = {solve, generateSolution, generatePuzzle, rate};
}
