// Exercise the board handlers with a simulated document and clock.
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');

function setup() {
  const nodes = {}, events = {};
  let now = 0, tick;
  const element = () => ({
    append() {},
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
    document, performance: {now: () => now},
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
