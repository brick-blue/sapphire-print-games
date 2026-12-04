// Akari (Light Up): bulbs go into white cells so that every white cell is lit, no two bulbs see each other, and each
// number has that many bulbs beside it. Black cells are scattered, bulbs are placed to light everything, the black
// cells are numbered from them, and black cells are added until the puzzle has exactly one solution.
function level(input, random) {
  const russian = input.language === 'ru';
  const size = { easy: 7, medium: 9, hard: 10 }[input.difficulty] || 9;
  const count = size * size;
  const steps = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  const all = Array.from({ length: count }, (_, cell) => cell);

  function scatteredBlack() {
    const black = Array(count).fill(false);
    const density = 0.18 + random.unit() * 0.12;
    for (let cell = 0; cell < count; cell += 1) black[cell] = random.unit() < density;
    // No row and no column entirely black.
    for (let row = 0; row < size; row += 1) {
      if (all.every((cell) => Math.floor(cell / size) !== row || black[cell])) black[row * size + random.below(size)] = false;
    }
    for (let column = 0; column < size; column += 1) {
      if (all.every((cell) => cell % size !== column || black[cell])) black[random.below(size) * size + column] = false;
    }
    return black;
  }

  // For every white cell, the cells a bulb in it would light besides its own.
  function sightLines(black) {
    return all.map((cell) => {
      const seen = [];
      if (black[cell]) return seen;
      for (const [down, across] of steps) {
        let row = Math.floor(cell / size) + down, column = (cell % size) + across;
        while (row >= 0 && column >= 0 && row < size && column < size && !black[row * size + column]) {
          seen.push(row * size + column);
          row += down;
          column += across;
        }
      }
      return seen;
    });
  }

  function beside(cell) {
    const row = Math.floor(cell / size), column = cell % size, near = [];
    for (const [down, across] of steps) {
      if (row + down >= 0 && row + down < size && column + across >= 0 && column + across < size) near.push((row + down) * size + column + across);
    }
    return near;
  }

  const lights = (bulbs, sees) => {
    const lit = bulbs.slice();
    bulbs.forEach((bulb, cell) => { if (bulb) for (const other of sees[cell]) lit[other] = true; });
    return lit;
  };

  // A bulb into every cell, in a chance order, that is still dark; nothing if a cell stays dark.
  function placedBulbs(black, sees) {
    const bulbs = Array(count).fill(false), lit = Array(count).fill(false);
    for (const cell of random.shuffle(all)) {
      if (black[cell] || lit[cell]) continue;
      bulbs[cell] = true;
      lit[cell] = true;
      for (const other of sees[cell]) lit[other] = true;
    }
    return all.every((cell) => black[cell] || lit[cell]) ? bulbs : null;
  }

  // Up to two ways to solve the puzzle, each as its bulbs.
  function solutions(black, numbers, sees) {
    const BULB = 1, EMPTY = 2;
    const state = Array(count).fill(0), lit = Array(count).fill(0);
    const numbered = all.filter((cell) => black[cell]).map((cell) => ({ need: numbers[cell], near: beside(cell).filter((other) => !black[other]) }));
    const whites = all.filter((cell) => !black[cell]);
    const open = (cell) => state[cell] === 0 && lit[cell] === 0;
    const found = [];
    let visited = 0;
    (function search() {
      // A search this long means a grid too loose to be a puzzle: it ends, and counts as "more than one".
      visited += 1;
      if (visited > 20000) { while (found.length < 2) found.push(null); return; }
      let next = -1, tightest = 99;
      for (const { need, near } of numbered) {
        const bulbs = near.filter((cell) => state[cell] === BULB).length, free = near.filter(open);
        if (bulbs > need || bulbs + free.length < need) return;
        const slack = bulbs + free.length - need;
        if (bulbs < need && slack < tightest) { tightest = slack; next = free[0]; }
      }
      let dark = false, fewest = 99, lighter = -1;
      for (const cell of whites) {
        if (lit[cell] > 0) continue;
        dark = true;
        const ways = sees[cell].filter(open);
        if (open(cell)) ways.push(cell);
        if (ways.length === 0) return;
        if (ways.length < fewest) { fewest = ways.length; lighter = ways[0]; }
      }
      if (next < 0 && !dark) { found.push(state.map((value) => value === BULB)); return; }
      // A cell that must hold a bulb goes first, so the search stays short.
      if (next < 0 || (fewest === 1 && tightest > 0)) next = lighter;

      state[next] = BULB;
      lit[next] += 1;
      for (const other of sees[next]) lit[other] += 1;
      search();
      lit[next] -= 1;
      for (const other of sees[next]) lit[other] -= 1;
      if (found.length < 2) { state[next] = EMPTY; search(); }
      state[next] = 0;
    })();
    return found;
  }

  // One puzzle with one solution, or nothing if these black cells can't be made into one.
  function puzzle() {
    const black = scatteredBlack();
    let sees = sightLines(black);
    const bulbs = placedBulbs(black, sees);
    if (!bulbs) return null;
    const numbers = () => all.map((cell) => (black[cell] ? beside(cell).filter((other) => bulbs[other]).length : -1));
    for (let added = 0; added <= size; added += 1) {
      const found = solutions(black, numbers(), sees);
      if (found.length === 1) return { black, numbers: numbers(), bulbs };
      const other = found.find((way) => way && way.some((bulb, cell) => bulb !== bulbs[cell]));
      if (!other) return null;
      // The other solution is ruled out by a black cell where it has a bulb, if the bulbs meant still light the rest.
      const wall = random.shuffle(all.filter((cell) => other[cell] && !bulbs[cell])).find((cell) => {
        black[cell] = true;
        const lit = lights(bulbs, sightLines(black));
        const whole = all.every((at) => black[at] || lit[at]);
        black[cell] = false;
        return whole;
      });
      if (wall === undefined) return null;
      black[wall] = true;
      sees = sightLines(black);
    }
    return null;
  }

  let made = null;
  for (let attempt = 0; attempt < 60 && !made; attempt += 1) made = puzzle();
  if (!made) throw new Error('no puzzle came out for this number: ask for another');
  const { black, numbers, bulbs } = made;

  function draw(canvas, cell, solved) {
    const origin = canvas.grid(size, size, cell);
    const digit = Math.max(12, Math.round(cell * 0.5)), frame = Math.max(3, Math.round(cell * 0.14));
    for (let at = 0; at < count; at += 1) {
      const x = origin.x + cell * (at % size), y = origin.y + cell * Math.floor(at / size);
      if (black[at]) {
        // Type is black only, so the number stands on a white square inside the black cell.
        canvas.fill(x + 1, y + 1, cell - 2, cell - 2, 0);
        canvas.fill(x + frame, y + frame, cell - frame * 2, cell - frame * 2, 1);
        canvas.label(numbers[at], x, y + (cell - digit * 1.25) / 2, cell, digit * 1.25, digit, true, 'center');
      } else if (solved && bulbs[at]) {
        // A bulb: a ring of short lines.
        const radius = cell * 0.24, sides = 12;
        for (let side = 0; side < sides; side += 1) {
          const from = (side / sides) * Math.PI * 2, to = ((side + 1) / sides) * Math.PI * 2;
          canvas.line(x + cell / 2 + Math.cos(from) * radius, y + cell / 2 + Math.sin(from) * radius,
            x + cell / 2 + Math.cos(to) * radius, y + cell / 2 + Math.sin(to) * radius, canvas.thin);
        }
      }
    }
  }

  const paper = input.paper;
  const field = sapphire.canvas(paper);
  draw(field, Math.floor(paper.content / size), false);
  field.space(8);
  const answer = sapphire.canvas(paper);
  draw(answer, Math.floor((paper.content / size) * 0.7), true);
  answer.space(6);

  return {
    subtitle: size + '×' + size,
    rule: russian
      ? 'Расставьте лампочки в белых клетках: лампочка светит по строке и столбцу до чёрной клетки. Осветите все белые клетки так, чтобы лампочки не светили друг на друга; число — сколько лампочек рядом с клеткой.'
      : 'Put bulbs into white cells: a bulb lights its row and column up to a black cell. Light every white cell so that no bulb shines on another; a number says how many bulbs are beside that cell.',
    field: field.done(),
    answer: answer.done(),
    data: { size, black, numbers, solution: bulbs },
  };
}
