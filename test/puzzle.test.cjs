const test = require('node:test');
const assert = require('node:assert/strict');
const {solve, generatePuzzle, rate} = require('../src/engine.js');

test('an empty board has multiple solutions; counting stops at two', () => {
  assert.equal(solve(Array(81).fill(0)), 2);
});

test('contradictory clues have no solution', () => {
  assert.equal(solve([1, 1, ...Array(79).fill(0)]), 0);
});

test('generated puzzles preserve clues and have one matching solution', () => {
  for (let n = 0; n < 5; n++) {
    const {given, solution, steps} = generatePuzzle();
    const blanks = given.filter(x => x === 0).length;
    assert.ok(blanks > 0 && blanks <= 54);
    assert.equal(solve(given), 1);
    assert.deepEqual(solve(given, true), solution);
    assert.ok(given.every((v, i) => v === 0 || v === solution[i]));
    assert.equal(rate(given), steps);
    assert.ok(steps > 0);
  }
});

test('a single blank does not need advanced techniques', () => {
  const {solution} = generatePuzzle();
  solution[0] = 0;
  assert.equal(rate(solution), 0);
});
