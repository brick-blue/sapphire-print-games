// Akari's promises: the bulbs given as the solution keep the rules, and no other bulbs do.
'use strict';

module.exports = {
  promise(data, input) {
    const { size, black, numbers, solution } = data;
    const wanted = { easy: 7, medium: 9, hard: 10 }[input.difficulty];
    if (size !== wanted) return `${size}×${size} for ${input.difficulty}`;
    const count = size * size;
    if (black.length !== count || numbers.length !== count || solution.length !== count) return 'the grid isn\'t whole';

    const rowOf = (cell) => Math.floor(cell / size), columnOf = (cell) => cell % size;
    const neighbours = (cell) => [cell - size, cell + size, columnOf(cell) > 0 ? cell - 1 : -1, columnOf(cell) < size - 1 ? cell + 1 : -1]
      .filter((other) => other >= 0 && other < count);
    // The cells in one line with a cell, with no black cell between them.
    const visible = (cell) => {
      const seen = [];
      for (const step of [-size, size, -1, 1]) {
        let at = cell;
        for (;;) {
          const next = at + step;
          if (next < 0 || next >= count || black[next]) break;
          if (Math.abs(step) === 1 && rowOf(next) !== rowOf(cell)) break;
          seen.push(next);
          at = next;
        }
      }
      return seen;
    };
    const sight = black.map((isBlack, cell) => (isBlack ? [] : visible(cell)));

    // What is wrong with a full set of bulbs, or null.
    const wrong = (bulbs) => {
      for (let cell = 0; cell < count; cell += 1) {
        if (black[cell]) {
          if (bulbs[cell]) return 'a bulb in a black cell';
          if (numbers[cell] < 0) continue;
          const beside = neighbours(cell).filter((other) => bulbs[other]).length;
          if (beside !== numbers[cell]) return `${beside} bulbs beside a ${numbers[cell]}`;
        } else if (bulbs[cell]) {
          if (sight[cell].some((other) => bulbs[other])) return 'two bulbs see each other';
        } else if (!sight[cell].some((other) => bulbs[other])) {
          return 'a white cell is left dark';
        }
      }
      return null;
    };

    for (let cell = 0; cell < count; cell += 1) {
      if (black[cell] ? numbers[cell] > 4 : numbers[cell] !== -1) return 'a number where none can be';
    }
    if (!black.some(Boolean)) return 'no black cells';
    const broken = wrong(solution);
    if (broken) return 'the solution: ' + broken;

    // Every way to place the bulbs, cell by cell, counted up to two.
    const bulbs = Array(count).fill(false);
    let ways = 0, other = null;
    const possible = (upTo) => {
      for (let cell = 0; cell < count; cell += 1) {
        if (black[cell]) {
          if (numbers[cell] < 0) continue;
          const near = neighbours(cell).filter((at) => !black[at]);
          const placed = near.filter((at) => bulbs[at]).length, open = near.filter((at) => at > upTo).length;
          if (placed > numbers[cell] || placed + open < numbers[cell]) return false;
        } else if (!bulbs[cell] && !sight[cell].some((at) => bulbs[at]) && cell <= upTo && !sight[cell].some((at) => at > upTo)) {
          return false;
        }
      }
      return true;
    };
    (function place(cell) {
      if (ways > 1) return;
      if (cell === count) {
        if (wrong(bulbs) === null) { ways += 1; if (bulbs.some((bulb, at) => bulb !== solution[at])) other = bulbs.slice(); }
        return;
      }
      if (!black[cell] && !sight[cell].some((at) => bulbs[at])) {
        bulbs[cell] = true;
        if (possible(cell)) place(cell + 1);
        bulbs[cell] = false;
      }
      if (possible(cell)) place(cell + 1);
    })(0);
    if (ways === 0) return 'the search found no solution';
    if (ways > 1 || other) return 'more than one solution';
    return null;
  },
};
