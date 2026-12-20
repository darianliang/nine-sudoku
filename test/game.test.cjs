// Exercise the board handlers with a simulated document and clock.
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');

function setup(localStorage = {getItem() {return null;}, setItem() {}}) {
  const nodes = {}, events = {};
  let now = 0, tick;
  const element = () => ({
    append() {}, focus() {}, replaceChildren() {},
    setAttribute(name, value) { this[name] = value; },
    showModal() { this.open = true; },
    close() { this.open = false; this.onclose(); }
  });
  const document = {
    hidden: false, createElement: element,
    querySelector: id => nodes[id] ??= element(),
    addEventListener: (name, fn) => { events[name] = fn; }
  };
  const context = vm.createContext({
    localStorage, document, performance: {now: () => now},
    setInterval: fn => { tick = fn; }, confirm: () => true
  });
  const run = code => vm.runInContext(code, context);
  for (const name of ['engine', 'board']) {
    run(fs.readFileSync(path.join(__dirname, '../src', name + '.js'), 'utf8'));
  }
  return {run, events, document, nodes, advance(ms) { now += ms; tick(); }};
}

test('duplicate warnings, deferred checks, undo, hints and guesses', () => {
  const {run, nodes} = setup();
  run('selected = ids.find(i => !values[i] && peers[i].some(j => values[j]))');
  run('enterDigit(values[peers[selected].find(j => values[j])])');
  const styles = () => run('cells[selected].cell.className');
  assert.match(styles(), /bad/);
  assert.match(styles(), /conflict/);
  assert.equal(run('checks'), 1);
  nodes['#check'].onclick();
  assert.doesNotMatch(styles(), /bad/);
  assert.match(styles(), /conflict/);
  run('enterDigit(0); enterDigit(2); enterDigit(3); undoMove()');
  assert.equal(run('pending.size'), 1);
  nodes['#check'].onclick();
  assert.equal(run('checks'), 2);
  run('setMode(true); enterDigit(5); giveHint()');
  assert.equal(run('checks'), 2);
  run('newPuzzle()');
  assert.equal(run('checks'), 0);
});

test('clock excludes pauses and hidden time, stops at completion and resets', () => {
  const {run, nodes, events, document, advance} = setup();
  const time = () => nodes['#time'].textContent;
  advance(1500);
  nodes['#pause'].onclick();
  advance(9000);
  events.keydown({key: '4'});
  assert.equal(run('moves.length'), 0);
  assert.equal(time(), '00:01');
  nodes['#resume'].onclick();
  advance(500);
  assert.equal(time(), '00:02');
  document.hidden = true;
  events.visibilitychange();
  advance(8000);
  document.hidden = false;
  events.visibilitychange();
  advance(1000);
  assert.equal(time(), '00:03');
  run('values = puzzle.solution.slice(); renderBoard()');
  advance(9000);
  assert.equal(time(), '00:03');
  run('newPuzzle()');
  assert.equal(time(), '00:00');
});

test('reload restores moves, notes, settings and elapsed time', () => {
  let saved;
  const storage = {getItem: () => saved, setItem: (_, value) => { saved = value; }};
  const a = setup(storage);
  a.advance(3200);
  a.nodes['#check'].onclick();
  a.run('enterDigit(3); setMode(true); enterDigit(7)');
  const b = setup(storage);
  assert.equal(b.nodes['#time'].textContent, '00:03');
  assert.ok(b.run('guessing && !autoCheck && notes[selected] === 68'));
  b.run('undoMove()');
  assert.ok(b.run('values[selected] === 3 && pending.has(selected)'));
});

test('history pauses time and counts each completed board once across reloads', () => {
  let saved;
  const storage = {getItem: () => saved, setItem: (_, value) => { saved = value; }};
  const a = setup(storage);
  a.advance(3000);
  a.nodes['#history'].onclick();
  a.advance(9000);
  a.nodes['#back'].onclick();
  a.run('values = puzzle.solution.slice(); renderBoard(); renderBoard()');
  const b = setup(storage);
  b.run('newPuzzle()');
  b.advance(7000);
  b.run('values = puzzle.solution.slice(); renderBoard()');
  b.nodes['#history'].onclick();
  assert.equal(b.nodes['#solves'].textContent, 2);
  assert.equal(b.nodes['#best'].textContent, '00:03');
  assert.equal(b.nodes['#average'].textContent, '00:05');
});

test('arrow keys wrap and leave just one cell in the tab order', () => {
  const {run, events} = setup();
  run('selected = 0');
  const press = key => events.keydown({key, preventDefault() {}});
  press('ArrowLeft');
  assert.equal(run('selected'), 8);
  press('ArrowUp');
  assert.equal(run('selected'), 80);
  press('ArrowRight');
  press('ArrowDown');
  assert.equal(run('selected'), 0);
  assert.equal(run('cells.filter(c => c.cell.tabIndex === 0).length'), 1);
});

test('reset keeps the board and clears moves, checks, notes and elapsed time', () => {
  const {run, nodes, advance} = setup();
  const before = run('puzzle.given.join()');
  run('enterDigit(4); setMode(true); enterDigit(5)');
  advance(3500);
  nodes['#reset'].onclick();
  assert.equal(run('values.join()'), before);
  assert.ok(run('!notes.some(Boolean) && !moves.length && !checks && !guessing'));
  assert.equal(nodes['#time'].textContent, '00:00');
});

test('undo restores pencil marks after hint and erase', () => {
  const {run} = setup();
  run('setMode(true); enterDigit(2); enterDigit(8); giveHint(); undoMove()');
  assert.equal(run('notes[selected]'), 130);
  run('enterDigit(0); undoMove()');
  assert.equal(run('notes[selected]'), 130);
});

test('fixed cells reject user answers and a completed board is recorded only once', () => {
  const {run, nodes} = setup();
  run('selected = puzzle.given.findIndex(Boolean); enterDigit(0); enterDigit(2)');
  assert.equal(run('moves.length'), 0);
  run('for (let i = 0; i < 81; i++) { selected = i; enterDigit(puzzle.solution[i]); }');
  assert.equal(nodes['#summary'].textContent, 'Solved!');
  run('undoMove(); giveHint()');
  assert.equal(run('results.length'), 1);
});
