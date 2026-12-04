// Sudoku: a full grid from the number, then digits taken away in opposite pairs for as long as the puzzle keeps
// exactly one solution.
function level(input, random) {
  const russian = input.language === 'ru';
  const box = (index) => Math.floor(index / 27) * 3 + Math.floor((index % 9) / 3);

  // The digits still open at a cell, as bits 1…9.
  function open(grid, index) {
    let used = 0;
    const row = Math.floor(index / 9), column = index % 9, own = box(index);
    for (let other = 0; other < 81; other += 1) {
      if (grid[other] !== 0 && (Math.floor(other / 9) === row || other % 9 === column || box(other) === own)) used |= 1 << grid[other];
    }
    return ~used & 0b1111111110;
  }

  const bits = (value) => { let count = 0; for (let digit = 1; digit <= 9; digit += 1) if (value & (1 << digit)) count += 1; return count; };

  // How many ways the grid can be finished, counted up to `limit`.
  function solutions(start, limit = 2) {
    const grid = start.slice();
    let found = 0, steps = 0;
    (function search() {
      // A search this long means a grid too open to be a puzzle: counted as "more than one", and it ends.
      steps += 1;
      if (steps > 100000) { found = limit; return; }
      // The cell with the fewest digits left: the search stays short.
      let best = -1, bestOpen = 0, fewest = 10;
      for (let index = 0; index < 81; index += 1) {
        if (grid[index] !== 0) continue;
        const free = open(grid, index), count = bits(free);
        if (count < fewest) { best = index; bestOpen = free; fewest = count; }
        if (count <= 1) break;
      }
      if (best < 0) { found += 1; return; }
      if (fewest === 0) return;
      for (let digit = 1; digit <= 9; digit += 1) {
        if (!(bestOpen & (1 << digit))) continue;
        grid[best] = digit;
        search();
        if (found >= limit) break;
      }
      grid[best] = 0;
    })();
    return found;
  }

  function solved() {
    const grid = Array(81).fill(0);
    (function fill(index) {
      if (index >= 81) return true;
      const free = open(grid, index);
      for (const digit of random.shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9])) {
        if (!(free & (1 << digit))) continue;
        grid[index] = digit;
        if (fill(index + 1)) return true;
      }
      grid[index] = 0;
      return false;
    })(0);
    return grid;
  }

  const [least, most] = { easy: [42, 48], medium: [30, 35], hard: [22, 27] }[input.difficulty] || [30, 35];
  const solution = solved();
  const clues = least + random.below(most - least + 1);
  const puzzle = solution.slice();
  let given = 81;
  // One of each opposite pair (and the centre, which is its own).
  for (const index of random.shuffle(Array.from({ length: 41 }, (_, at) => at))) {
    if (given <= clues) break;
    const opposite = 80 - index;
    const kept = [puzzle[index], puzzle[opposite]];
    puzzle[index] = 0;
    puzzle[opposite] = 0;
    if (solutions(puzzle) === 1) given -= index === opposite ? 1 : 2;
    else { puzzle[index] = kept[0]; puzzle[opposite] = kept[1]; }
  }

  function draw(canvas, digits, cell) {
    const size = Math.round(cell * 0.62);
    const origin = canvas.grid(9, 9, cell, { thickEvery: 3 });
    digits.forEach((digit, index) => {
      if (digit === 0) return;
      // In the answer, what was given is heavy and what was to be found is lighter.
      canvas.label(digit, origin.x + cell * (index % 9), origin.y + cell * Math.floor(index / 9) + (cell - size * 1.25) / 2, cell, size * 1.25, size,
        puzzle[index] !== 0, 'center');
    });
  }

  const paper = input.paper;
  const field = sapphire.canvas(paper);
  draw(field, puzzle, Math.floor(paper.content / 9));
  field.space(8);
  const answer = sapphire.canvas(paper);
  draw(answer, solution, Math.floor((paper.content / 9) * 0.75));
  answer.space(6);

  const count = puzzle.filter((digit) => digit !== 0).length;
  return {
    subtitle: russian ? 'дано ' + count : count + ' given',
    rule: russian ? 'В каждой строке, столбце и квадрате 3×3 — цифры от 1 до 9 по одному разу.' : 'Each row, column and 3×3 box holds 1 to 9 once.',
    field: field.done(),
    answer: answer.done(),
    data: { puzzle, solution, clues },
  };
}
