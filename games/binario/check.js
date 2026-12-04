// What a binario promises: a full grid that obeys the rules, givens that are the solution's, and exactly one way
// to finish the puzzle — counted here by a search of its own (whole rows at a time, not the module's cell by cell).
// `data`: { size, puzzle, solution } — grids row by row in one array, -1 for an empty cell.
'use strict';

const sizes = { easy: 6, medium: 8, hard: 10 };

function lines(grid, size) {
  const rows = [], columns = [];
  for (let at = 0; at < size; at += 1) {
    rows.push(Array.from({ length: size }, (_, along) => grid[at * size + along]));
    columns.push(Array.from({ length: size }, (_, along) => grid[along * size + at]));
  }
  return { rows, columns };
}

function broken(solution, size) {
  if (solution.length !== size * size || solution.some((digit) => digit !== 0 && digit !== 1)) return 'the full grid isn\'t all 0s and 1s';
  const { rows, columns } = lines(solution, size);
  for (const [kind, set] of [['row', rows], ['column', columns]]) {
    for (const line of set) {
      if (line.filter((digit) => digit === 1).length !== size / 2) return `a ${kind} without as many 0s as 1s`;
      for (let along = 0; along + 2 < size; along += 1) {
        if (line[along] === line[along + 1] && line[along] === line[along + 2]) return `three alike in a ${kind}`;
      }
    }
    if (new Set(set.map((line) => line.join(''))).size !== size) return `two ${kind}s the same`;
  }
  return null;
}

// Every way a single row can look: half ones, never three alike. As bits, the first cell the highest.
function rowPatterns(size) {
  const patterns = [];
  for (let bits = 0; bits < 1 << size; bits += 1) {
    const row = Array.from({ length: size }, (_, along) => (bits >> (size - 1 - along)) & 1);
    if (row.filter((digit) => digit === 1).length !== size / 2) continue;
    if (row.some((digit, along) => along >= 2 && digit === row[along - 1] && digit === row[along - 2])) continue;
    patterns.push(row);
  }
  return patterns;
}

// The ways to finish the puzzle, counted up to two: rows laid one under another, the columns watched as they grow.
function count(puzzle, size) {
  const patterns = rowPatterns(size);
  const candidates = Array.from({ length: size }, (_, row) =>
    patterns.filter((pattern) => pattern.every((digit, column) => puzzle[row * size + column] === -1 || puzzle[row * size + column] === digit)));
  const laid = [];
  let found = 0;
  (function lay(row) {
    if (found > 1) return;
    if (row === size) {
      const columns = new Set(Array.from({ length: size }, (_, column) => laid.map((line) => line[column]).join('')));
      if (columns.size === size) found += 1;
      return;
    }
    for (const pattern of candidates[row]) {
      if (laid.includes(pattern)) continue;
      const fits = pattern.every((digit, column) => {
        if (row >= 2 && laid[row - 1][column] === digit && laid[row - 2][column] === digit) return false;
        let alike = 1;
        for (const line of laid) if (line[column] === digit) alike += 1;
        return alike <= size / 2;
      });
      if (!fits) continue;
      laid.push(pattern);
      lay(row + 1);
      laid.pop();
    }
  })(0);
  return found;
}

module.exports = {
  promise(data, input) {
    const { size, puzzle, solution } = data;
    if (size !== sizes[input.difficulty]) return `${size}×${size} for ${input.difficulty}`;
    const rules = broken(solution, size);
    if (rules) return rules;
    if (puzzle.length !== solution.length) return 'the puzzle isn\'t the size of its solution';
    if (puzzle.some((digit, index) => digit !== -1 && digit !== solution[index])) return 'a given digit isn\'t the solution\'s';
    const given = puzzle.filter((digit) => digit !== -1).length;
    if (given < size || given > size * size * 0.6) return `${given} digits given on ${size}×${size}`;
    const found = count(puzzle, size);
    return found === 1 ? null : `${found === 0 ? 'no' : 'more than one'} solution`;
  },
};
