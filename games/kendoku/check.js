// Kendoku's promises, checked apart from its module: the solution is a Latin square, the cages cover the grid in
// connected pieces, every target is right for its operation, the difficulty's size and operations are kept, and the
// cages allow exactly one square.
'use strict';

const sizes = { easy: 4, medium: 5, hard: 6 };

function value(op, digits) {
  const sorted = digits.slice().sort((a, b) => a - b);
  if (op === '') return sorted.length === 1 ? sorted[0] : NaN;
  if (op === '+') return sorted.reduce((total, digit) => total + digit, 0);
  if (op === '×') return sorted.reduce((total, digit) => total * digit, 1);
  if (sorted.length !== 2) return NaN;
  if (op === '−') return sorted[1] - sorted[0];
  if (op === '÷') return sorted[1] / sorted[0];
  return NaN;
}

function connected(cells) {
  const left = new Set(cells.map(([row, column]) => row + ',' + column));
  const queue = [cells[0]];
  left.delete(cells[0][0] + ',' + cells[0][1]);
  while (queue.length > 0) {
    const [row, column] = queue.pop();
    for (const [nextRow, nextColumn] of [[row - 1, column], [row + 1, column], [row, column - 1], [row, column + 1]]) {
      if (left.delete(nextRow + ',' + nextColumn)) queue.push([nextRow, nextColumn]);
    }
  }
  return left.size === 0;
}

// Squares that fit the cages, counted up to two: the open cell with the fewest digits left is tried first.
function count(size, cages) {
  const grid = Array.from({ length: size }, () => Array(size).fill(0));
  const cageOf = Array.from({ length: size }, () => Array(size).fill(null));
  for (const cage of cages) for (const [row, column] of cage.cells) cageOf[row][column] = cage;

  const allowed = (row, column, digit) => {
    for (let at = 0; at < size; at += 1) if (grid[row][at] === digit || grid[at][column] === digit) return false;
    const cage = cageOf[row][column];
    const digits = cage.cells.map(([r, c]) => (r === row && c === column ? digit : grid[r][c])).filter((each) => each !== 0);
    const open = cage.cells.length - digits.length;
    if (open === 0) return value(cage.op, digits) === cage.target;
    if (cage.op === '+') {
      const sum = digits.reduce((total, each) => total + each, 0);
      return sum + open <= cage.target && sum + open * size >= cage.target;
    }
    if (cage.op === '×') return cage.target % digits.reduce((total, each) => total * each, 1) === 0;
    return true;
  };

  let found = 0;
  (function search() {
    if (found > 1) return;
    let best = null, choices = null;
    for (let row = 0; row < size; row += 1) {
      for (let column = 0; column < size; column += 1) {
        if (grid[row][column] !== 0) continue;
        const fitting = [];
        for (let digit = 1; digit <= size; digit += 1) if (allowed(row, column, digit)) fitting.push(digit);
        if (fitting.length === 0) return;
        if (!choices || fitting.length < choices.length) { best = [row, column]; choices = fitting; }
      }
    }
    if (!best) { found += 1; return; }
    for (const digit of choices) {
      grid[best[0]][best[1]] = digit;
      search();
    }
    grid[best[0]][best[1]] = 0;
  })();
  return found;
}

module.exports = {
  promise(data, input) {
    if (!data) return 'no data beside the drawing';
    const { size, cages, solution } = data;
    if (size !== sizes[input.difficulty]) return `${size}×${size} for ${input.difficulty}`;

    if (!Array.isArray(solution) || solution.length !== size || solution.some((row) => !Array.isArray(row) || row.length !== size)) {
      return 'the solution isn\'t a square of the size';
    }
    const complete = (digits) => digits.every((digit) => Number.isInteger(digit) && digit >= 1 && digit <= size) && new Set(digits).size === size;
    for (let at = 0; at < size; at += 1) {
      if (!complete(solution[at])) return `row ${at + 1} of the solution isn't 1…${size} once each`;
      if (!complete(solution.map((row) => row[at]))) return `column ${at + 1} of the solution isn't 1…${size} once each`;
    }

    const seen = new Set();
    for (const cage of cages) {
      if (!cage.cells.length) return 'an empty cage';
      for (const [row, column] of cage.cells) {
        if (!Number.isInteger(row) || !Number.isInteger(column) || row < 0 || row >= size || column < 0 || column >= size) return 'a cage cell off the grid';
        const key = row * size + column;
        if (seen.has(key)) return `cell ${row + 1},${column + 1} is in two cages`;
        seen.add(key);
      }
      if (!connected(cage.cells)) return `the cage ${cage.target}${cage.op} is in pieces`;
      if (!['', '+', '−', '×', '÷'].includes(cage.op)) return `“${cage.op}” isn't an operation`;
      if ((cage.op === '') !== (cage.cells.length === 1)) return 'a lone cell with an operation, or a cage without one';
      if ((cage.op === '−' || cage.op === '÷') && cage.cells.length !== 2) return `${cage.op} over ${cage.cells.length} cells`;
      if (input.difficulty === 'easy' && (cage.op === '×' || cage.op === '÷')) return `${cage.op} in an easy puzzle`;
      if (!Number.isInteger(cage.target) || cage.target < 1) return `the target ${cage.target}`;
      if (value(cage.op, cage.cells.map(([row, column]) => solution[row][column])) !== cage.target) return `the cage ${cage.target}${cage.op} isn't what its digits give`;
    }
    if (seen.size !== size * size) return `${size * size - seen.size} cells are in no cage`;

    const found = count(size, cages);
    return found === 1 ? null : `${found === 0 ? 'no' : 'more than one'} solution`;
  },
};
