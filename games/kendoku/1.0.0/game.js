// Kendoku (a KenKen-style puzzle): a Latin square cut into cages, each with a target and an operation that its
// digits must give. A square and its cages come from the number; they're kept only if the puzzle has one solution.
function level(input, random) {
  const russian = input.language === 'ru';
  const { size, largest, plain } = {
    easy: { size: 4, largest: 3, plain: true },
    medium: { size: 5, largest: 4, plain: false },
    hard: { size: 6, largest: 4, plain: false },
  }[input.difficulty] || { size: 5, largest: 4, plain: false };
  const count = size * size;
  const digits = Array.from({ length: size }, (_, index) => index + 1);
  const row = (cell) => Math.floor(cell / size), column = (cell) => cell % size;

  function neighbours(cell) {
    const around = [];
    if (row(cell) > 0) around.push(cell - size);
    if (row(cell) < size - 1) around.push(cell + size);
    if (column(cell) > 0) around.push(cell - 1);
    if (column(cell) < size - 1) around.push(cell + 1);
    return around;
  }

  // A full square: each digit once in every row and column.
  function latinSquare() {
    const grid = Array(count).fill(0), rows = Array(size).fill(0), columns = Array(size).fill(0);
    (function fill(cell) {
      if (cell === count) return true;
      for (const digit of random.shuffle(digits)) {
        const bit = 1 << digit;
        if ((rows[row(cell)] | columns[column(cell)]) & bit) continue;
        grid[cell] = digit; rows[row(cell)] |= bit; columns[column(cell)] |= bit;
        if (fill(cell + 1)) return true;
        rows[row(cell)] &= ~bit; columns[column(cell)] &= ~bit;
      }
      grid[cell] = 0;
      return false;
    })(0);
    return grid;
  }

  // The square cut into connected groups of 1…largest cells, each grown from a cell taken at random.
  function cut() {
    const taken = Array(count).fill(false), groups = [];
    const free = (cell) => neighbours(cell).filter((other) => !taken[other]);
    for (const start of random.shuffle(Array.from({ length: count }, (_, cell) => cell))) {
      if (taken[start]) continue;
      const wanted = 1 + random.below(largest), cells = [start];
      taken[start] = true;
      let frontier = random.shuffle(free(start));
      while (cells.length < wanted && frontier.length > 0) {
        const next = frontier.pop();
        if (taken[next]) continue;
        cells.push(next);
        taken[next] = true;
        frontier = random.shuffle(frontier.concat(free(next)));
      }
      groups.push(cells.sort((a, b) => a - b));
    }
    return groups;
  }

  // A group's operation and target from the solution's digits: − and ÷ only for two cells.
  function cage(cells, solution) {
    const values = cells.map((cell) => solution[cell]).sort((a, b) => a - b);
    const sum = values.reduce((total, value) => total + value, 0), product = values.reduce((total, value) => total * value, 1);
    if (values.length === 1) return { cells, op: '', target: values[0] };
    if (values.length === 2) {
      const [small, large] = values;
      const choices = [{ op: '+', target: sum }, { op: '−', target: large - small }];
      if (!plain) {
        choices.push({ op: '×', target: product });
        if (large % small === 0) choices.push({ op: '÷', target: large / small });
      }
      return { cells, ...random.pick(choices) };
    }
    return plain || random.unit() < 0.6 ? { cells, op: '+', target: sum } : { cells, op: '×', target: product };
  }

  // How many squares fit the cages, counted up to two. A search that runs too long counts as "more than one".
  function solutions(cages) {
    const cageOf = Array(count), grid = Array(count).fill(0), rows = Array(size).fill(0), columns = Array(size).fill(0);
    const state = cages.map((each) => ({ ...each, left: each.cells.length, sum: 0, product: 1 }));
    state.forEach((each) => each.cells.forEach((cell) => { cageOf[cell] = each; }));
    let found = 0, steps = 0;

    // Whether the cage can still reach its target with `digit` put in.
    function fits(own, cell, digit) {
      const left = own.left - 1;
      if (own.op === '') return digit === own.target;
      if (own.op === '+') {
        const sum = own.sum + digit;
        return sum + left <= own.target && sum + left * size >= own.target;
      }
      if (own.op === '×') {
        const product = own.product * digit;
        return own.target % product === 0 && (left > 0 || product === own.target);
      }
      if (left > 0) return true;
      const other = grid[own.cells[0] === cell ? own.cells[1] : own.cells[0]];
      const small = Math.min(other, digit), large = Math.max(other, digit);
      return own.op === '−' ? large - small === own.target : small * own.target === large;
    }

    (function search(cell) {
      if (found > 1) return;
      steps += 1;
      if (steps > 60000) { found = 2; return; }
      if (cell === count) { found += 1; return; }
      const own = cageOf[cell];
      for (const digit of digits) {
        const bit = 1 << digit;
        if ((rows[row(cell)] | columns[column(cell)]) & bit || !fits(own, cell, digit)) continue;
        grid[cell] = digit; rows[row(cell)] |= bit; columns[column(cell)] |= bit;
        own.left -= 1; own.sum += digit; own.product *= digit;
        search(cell + 1);
        own.left += 1; own.sum -= digit; own.product /= digit;
        grid[cell] = 0; rows[row(cell)] &= ~bit; columns[column(cell)] &= ~bit;
      }
    })(0);
    return found;
  }

  function puzzle() {
    for (let attempt = 0; attempt < 500; attempt += 1) {
      const solution = latinSquare();
      const cages = cut().map((cells) => cage(cells, solution));
      // A sheet of given digits isn't a puzzle: at most one cell in six may stand alone.
      if (cages.filter((each) => each.cells.length === 1).length * 6 > count) continue;
      if (solutions(cages) === 1) return { solution, cages };
    }
    throw new Error('no puzzle came out for this number: ask for another');
  }

  const { solution, cages } = puzzle();
  const cageAt = Array(count);
  cages.forEach((each, index) => each.cells.forEach((cell) => { cageAt[cell] = index; }));

  // The grid: thin lines inside a cage, heavy ones between cages and around; the corners of heavy lines are closed.
  function draw(canvas, cell, { targets, filled }) {
    const paper = input.paper, half = paper.thick / 2;
    canvas.space(half);
    const left = paper.margin + Math.floor((paper.content - cell * size) / 2), top = canvas.y;
    for (let line = 0; line <= size; line += 1) {
      for (let along = 0; along < size; along += 1) {
        const from = along * cell, to = from + cell, at = line * cell;
        const edge = line === 0 || line === size;
        const heavyAcross = edge || cageAt[(line - 1) * size + along] !== cageAt[line * size + along];
        const heavyDown = edge || cageAt[along * size + line - 1] !== cageAt[along * size + line];
        if (heavyAcross) canvas.line(left + from - half, top + at, left + to + half, top + at, paper.thick);
        else canvas.line(left + from, top + at, left + to, top + at, paper.thin);
        if (heavyDown) canvas.line(left + at, top + from - half, left + at, top + to + half, paper.thick);
        else canvas.line(left + at, top + from, left + at, top + to, paper.thin);
      }
    }
    if (targets) {
      // In the corner of the cage's top left cell, never below what reads on thermal paper.
      const type = Math.max(sapphire.type.least, Math.round(cell * 0.28));
      for (const each of cages) {
        const first = each.cells[0];
        canvas.label(each.target + each.op, left + column(first) * cell + half + 3, top + row(first) * cell + half + 1,
          cell - paper.thick - 4, Math.round(type * 1.25), type, false, 'left');
      }
    }
    if (filled) {
      const type = Math.round(cell * 0.6), height = Math.round(type * 1.25);
      solution.forEach((digit, index) => {
        canvas.label(digit, left + column(index) * cell, top + row(index) * cell + (cell - height) / 2, cell, height, type, false, 'center');
      });
    }
    canvas.space(cell * size + half);
  }

  const fieldCell = Math.floor((input.paper.content - input.paper.thick) / size);
  const field = sapphire.canvas(input.paper);
  draw(field, fieldCell, { targets: true, filled: false });
  field.space(8);
  const answer = sapphire.canvas(input.paper);
  draw(answer, Math.floor(fieldCell * 0.7), { targets: false, filled: true });
  answer.space(6);

  return {
    subtitle: `${size}×${size}`,
    rule: russian
      ? `В каждой строке и столбце — цифры от 1 до ${size} по одному разу. Цифры блока дают его число указанным действием; в блоке цифры могут повторяться.`
      : `Each row and column holds 1 to ${size} once. A cage's digits make its number with its operation; digits may repeat inside a cage.`,
    field: field.done(),
    answer: answer.done(),
    data: {
      size,
      cages: cages.map((each) => ({ cells: each.cells.map((cell) => [row(cell), column(cell)]), op: each.op, target: each.target })),
      solution: Array.from({ length: size }, (_, at) => solution.slice(at * size, at * size + size)),
    },
  };
}
