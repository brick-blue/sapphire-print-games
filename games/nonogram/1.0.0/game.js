// Nonogram: a picture hidden in a grid; the numbers beside a row and above a column say how long its runs of filled
// cells are, in order. Only pictures that the numbers alone lead to (one line at a time) are printed.
function level(input, random) {
  const russian = input.language === 'ru';
  const size = { easy: 5, medium: 8, hard: 10 }[input.difficulty] || 8;

  const runs = (line) => {
    const found = [];
    let run = 0;
    for (const cell of line) { if (cell) run += 1; else if (run) { found.push(run); run = 0; } }
    if (run) found.push(run);
    return found;
  };

  // Every way a line's runs can lie, given what's known of it (1 filled, 0 empty, -1 not known).
  function ways(clue, known) {
    const all = [];
    const length = known.length;
    (function place(index, from, line) {
      if (index === clue.length) {
        for (let at = from; at < length; at += 1) if (known[at] === 1) return;
        all.push(line.concat(Array(length - line.length).fill(0)));
        return;
      }
      const rest = clue.slice(index + 1).reduce((sum, run) => sum + run + 1, 0);
      for (let start = from; start + clue[index] + rest <= length; start += 1) {
        let fits = true;
        for (let at = from; at < start && fits; at += 1) fits = known[at] !== 1;
        for (let at = start; at < start + clue[index] && fits; at += 1) fits = known[at] !== 0;
        if (fits && start + clue[index] < length) fits = known[start + clue[index]] !== 1;
        if (!fits) continue;
        const next = line.concat(Array(start - line.length).fill(0), Array(clue[index]).fill(1));
        if (start + clue[index] < length) next.push(0);
        place(index + 1, start + clue[index] + 1, next);
      }
    })(0, 0, []);
    return all;
  }

  // Solves by lines alone; true when every cell comes out.
  function solvable(rows, columns) {
    const grid = Array.from({ length: size }, () => Array(size).fill(-1));
    for (let pass = 0; pass < size * 4; pass += 1) {
      let changed = false;
      for (let which = 0; which < size * 2; which += 1) {
        const isRow = which < size, at = isRow ? which : which - size;
        const known = isRow ? grid[at].slice() : grid.map((row) => row[at]);
        const possible = ways(isRow ? rows[at] : columns[at], known);
        if (!possible.length) return false;
        for (let cell = 0; cell < size; cell += 1) {
          if (known[cell] !== -1) continue;
          const first = possible[0][cell];
          if (possible.every((line) => line[cell] === first)) {
            if (isRow) grid[at][cell] = first; else grid[cell][at] = first;
            changed = true;
          }
        }
      }
      if (!changed) break;
    }
    return grid.every((row) => row.every((cell) => cell !== -1));
  }

  let picture, rows, columns;
  for (let attempt = 0; attempt < 400; attempt += 1) {
    // A picture with a mirror in it reads as a figure, not as noise.
    const half = Math.ceil(size / 2);
    picture = Array.from({ length: size }, () => {
      const left = Array.from({ length: half }, () => (random.below(100) < 58 ? 1 : 0));
      return left.concat(left.slice(0, size - half).reverse());
    });
    rows = picture.map(runs);
    columns = picture[0].map((_, column) => runs(picture.map((row) => row[column])));
    if (rows.every((clue) => clue.length) && columns.every((clue) => clue.length) && solvable(rows, columns)) break;
    picture = null;
  }
  if (!picture) throw new Error('no puzzle came out for this number: ask for another');

  function draw(canvas, cell, filled) {
    const most = Math.max(...rows.map((clue) => clue.length), ...columns.map((clue) => clue.length));
    const type = Math.max(14, Math.round(cell * 0.5));
    // A gap between the numbers and the grid's heavy frame.
    const gap = 8;
    const side = most * type * 0.95 + gap, top = most * type * 1.15 + gap;
    const start = canvas.y;
    canvas.space(top);
    const origin = canvas.grid(size, size, cell, { thickEvery: 5, offset: side });
    for (let column = 0; column < size; column += 1) {
      const clue = columns[column];
      clue.forEach((run, index) => {
        canvas.label(run, origin.x + cell * column, start + top - gap - (clue.length - index) * type * 1.15, cell, type * 1.15, type);
      });
    }
    for (let row = 0; row < size; row += 1) {
      const clue = rows[row];
      // Each number in a place of its own, the last one next to the grid.
      clue.forEach((run, index) => {
        const x = origin.x - gap - (clue.length - index) * type * 0.95;
        canvas.label(run, x, origin.y + cell * row + (cell - type * 1.2) / 2, type * 0.95, type * 1.2, type);
      });
    }
    if (filled) {
      for (let row = 0; row < size; row += 1) for (let column = 0; column < size; column += 1) {
        if (picture[row][column]) canvas.fill(origin.x + cell * column + 3, origin.y + cell * row + 3, cell - 6, cell - 6, 0);
      }
    }
  }

  const field = sapphire.canvas(input.paper);
  const most = Math.max(...rows.map((clue) => clue.length));
  // The largest cell with which the numbers at the side and the grid still fit across the paper.
  let cell = Math.round(44 * input.paper.scale);
  while (cell > 16 && most * Math.max(14, Math.round(cell * 0.5)) * 0.95 + 8 + cell * size > input.paper.content) cell -= 1;
  draw(field, cell, false);
  const answer = sapphire.canvas(input.paper);
  draw(answer, Math.round(cell * 0.6), true);

  return {
    subtitle: size + '×' + size,
    rule: russian ? 'Числа — длины закрашенных отрезков в строке и в столбце, по порядку.' : 'The numbers are the lengths of the filled runs in a row and a column, in order.',
    field: field.done(),
    answer: answer.done(),
  };
}
