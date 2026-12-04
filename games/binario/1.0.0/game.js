// Binario (Takuzu): a square grid of 0s and 1s — never three alike in a line, as many 0s as 1s in every row and
// column, no two rows and no two columns the same. A full grid from the number, then digits taken away one by one
// for as long as the puzzle keeps exactly one solution.
function level(input, random) {
  const russian = input.language === 'ru';
  const EMPTY = -1;
  // The side of the grid and the share of cells left given (the search stops there, or earlier if nothing more can go).
  const [size, share] = { easy: [6, 0.5], medium: [8, 0.4], hard: [10, 0.34] }[input.difficulty] || [8, 0.4];
  const half = size / 2;
  const cells = size * size;

  // Would `value` at this cell be one of three alike in a line, across or down?
  function makesThree(grid, row, column, value) {
    const same = (r, c) => r >= 0 && r < size && c >= 0 && c < size && grid[r * size + c] === value;
    return (same(row, column - 1) && (same(row, column - 2) || same(row, column + 1))) || (same(row, column + 1) && same(row, column + 2))
      || (same(row - 1, column) && (same(row - 2, column) || same(row + 1, column))) || (same(row + 1, column) && same(row + 2, column));
  }

  // A row (step 1) or a column (step `size`) as it stands: neither digit over half and, once full, unlike every
  // other line of its kind.
  function lineHolds(grid, index, step) {
    const jump = step === 1 ? size : 1;
    const start = index * jump;
    let zeros = 0, ones = 0;
    for (let along = 0; along < size; along += 1) {
      const value = grid[start + along * step];
      if (value === 0) zeros += 1;
      else if (value === 1) ones += 1;
    }
    if (zeros > half || ones > half) return false;
    if (zeros + ones < size) return true;
    for (let other = 0; other < size; other += 1) {
      if (other === index) continue;
      let alike = true;
      for (let along = 0; alike && along < size; along += 1) alike = grid[other * jump + along * step] === grid[start + along * step];
      if (alike) return false;
    }
    return true;
  }

  function fits(grid, index, value) {
    const row = Math.floor(index / size), column = index % size;
    if (makesThree(grid, row, column, value)) return false;
    grid[index] = value;
    const holds = lineHolds(grid, row, 1) && lineHolds(grid, column, size);
    grid[index] = EMPTY;
    return holds;
  }

  function solved() {
    const grid = Array(cells).fill(EMPTY);
    let steps = 0;
    const filled = (function fill(index) {
      if (index >= cells) return true;
      steps += 1;
      if (steps > 200000) return false;
      for (const value of random.shuffle([0, 1])) {
        if (!fits(grid, index, value)) continue;
        grid[index] = value;
        if (fill(index + 1)) return true;
        grid[index] = EMPTY;
      }
      return false;
    })(0);
    if (!filled) throw new Error('no puzzle came out for this number: ask for another');
    return grid;
  }

  // How many ways the grid can be finished, counted up to `limit`.
  function solutions(start, limit = 2) {
    const grid = start.slice();
    let found = 0, steps = 0;
    (function search(from) {
      // A search this long is counted as "more than one": the digit stays, and the search ends.
      steps += 1;
      if (steps > 20000) { found = limit; return; }
      let index = from;
      while (index < cells && grid[index] !== EMPTY) index += 1;
      if (index >= cells) { found += 1; return; }
      for (const value of [0, 1]) {
        if (!fits(grid, index, value)) continue;
        grid[index] = value;
        search(index + 1);
        grid[index] = EMPTY;
        if (found >= limit) return;
      }
    })(0);
    return found;
  }

  const solution = solved();
  const puzzle = solution.slice();
  const wanted = Math.max(Math.floor(cells * share), size * 2);
  let given = cells;
  for (const index of random.shuffle(Array.from({ length: cells }, (_, at) => at))) {
    if (given <= wanted) break;
    puzzle[index] = EMPTY;
    if (solutions(puzzle) === 1) given -= 1;
    else puzzle[index] = solution[index];
  }

  function draw(canvas, digits, cell) {
    const height = Math.round(cell * 0.6);
    const origin = canvas.grid(size, size, cell);
    digits.forEach((digit, index) => {
      if (digit === EMPTY) return;
      // In the answer, what was given is heavy and what was to be found is lighter.
      canvas.label(digit, origin.x + cell * (index % size), origin.y + cell * Math.floor(index / size) + (cell - height * 1.25) / 2, cell, height * 1.25,
        height, puzzle[index] !== EMPTY, 'center');
    });
  }

  const paper = input.paper;
  // Small grids don't stretch across the whole sheet: a cell stays a comfortable size to write in.
  const cell = Math.min(Math.floor(paper.content / size), Math.round(60 * paper.scale));
  const field = sapphire.canvas(paper);
  draw(field, puzzle, cell);
  field.space(8);
  const answer = sapphire.canvas(paper);
  draw(answer, solution, Math.floor(cell * 0.7));
  answer.space(6);

  return {
    subtitle: size + '×' + size,
    rule: russian
      ? 'Заполните клетки нулями и единицами: не больше двух одинаковых цифр подряд, в каждой строке и столбце нулей и единиц поровну. Одинаковых строк и одинаковых столбцов нет.'
      : 'Fill the cells with 0s and 1s: no more than two alike in a line, as many 0s as 1s in every row and column. No two rows and no two columns are the same.',
    field: field.done(),
    answer: answer.done(),
    data: { size, puzzle, solution, given },
  };
}
