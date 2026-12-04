// Slitherlink: one closed loop along the dots; a number says how many sides of its cell the loop takes. A loop is
// walked at random, every cell gets its number, then numbers are taken away for as long as the puzzle keeps exactly
// one solution.
function level(input, random) {
  const russian = input.language === 'ru';
  // `kept`: the share of the cells that keep a number even when the loop would stay the only one without it.
  const { size, kept } = { easy: { size: 5, kept: 0.6 }, medium: { size: 6, kept: 0.45 }, hard: { size: 7, kept: 0 } }[input.difficulty]
    || { size: 6, kept: 0.45 };
  const side = size + 1, across = side * size, edgeCount = across * 2;
  // Corners are numbered row by row; so are the edges going across (size to a row of corners), then the ones going
  // down (side to a row of cells).
  const edgeAcross = (row, column) => row * size + column;
  const edgeDown = (row, column) => across + row * side + column;
  const edgeBetween = (corner, other) => {
    const first = Math.min(corner, other), row = Math.floor(first / side), column = first % side;
    return Math.abs(corner - other) === 1 ? edgeAcross(row, column) : edgeDown(row, column);
  };

  const cornerEdges = Array.from({ length: side * side }, () => []);
  const edgeCorners = [];
  for (let row = 0; row < side; row += 1) {
    for (let column = 0; column < side; column += 1) {
      const corner = row * side + column;
      for (const other of [column < size ? corner + 1 : -1, row < size ? corner + side : -1]) {
        if (other < 0) continue;
        const edge = edgeBetween(corner, other);
        edgeCorners[edge] = [corner, other];
        cornerEdges[corner].push(edge);
        cornerEdges[other].push(edge);
      }
    }
  }
  const cellEdges = Array.from({ length: size * size }, (_, cell) => {
    const row = Math.floor(cell / size), column = cell % size;
    return [edgeAcross(row, column), edgeAcross(row + 1, column), edgeDown(row, column), edgeDown(row, column + 1)];
  });

  // A walk from a random corner that may come back to where it began once it is `least` edges long, stepping back
  // out of dead ends. A walk that wanders for too long is given up (the next one starts elsewhere).
  function loop(least) {
    const edges = new Uint8Array(edgeCount), degree = new Uint8Array(side * side);
    const start = random.below(side * side);
    let length = 0, steps = 0;
    function walk(corner) {
      steps += 1;
      if (steps > 400) return false;
      const row = Math.floor(corner / side), column = corner % side;
      const next = [];
      if (row > 0) next.push(corner - side);
      if (row < size) next.push(corner + side);
      if (column > 0) next.push(corner - 1);
      if (column < size) next.push(corner + 1);
      for (const other of random.shuffle(next)) {
        if (degree[other] === 2) continue;
        // Only the start has one edge and may be come to — to close the loop, when it's long enough.
        if (degree[other] === 1 && (other !== start || length + 1 < least)) continue;
        const edge = edgeBetween(corner, other);
        edges[edge] = 1; degree[corner] += 1; degree[other] += 1; length += 1;
        if (other === start || walk(other)) return true;
        edges[edge] = 0; degree[corner] -= 1; degree[other] -= 1; length -= 1;
      }
      return false;
    }
    return walk(start) ? edges : null;
  }

  const UNKNOWN = 0, ON = 1, OFF = 2;

  // What follows for sure from the numbers and from "a corner has two of the loop's edges or none", until nothing
  // more does. False when the edges contradict each other.
  function settle(edges, clues) {
    for (let changed = true; changed;) {
      changed = false;
      for (const around of cornerEdges) {
        let on = 0, unknown = 0;
        for (const edge of around) { if (edges[edge] === ON) on += 1; else if (edges[edge] === UNKNOWN) unknown += 1; }
        if (on > 2 || (on === 1 && unknown === 0)) return false;
        if (unknown === 0) continue;
        const forced = on === 2 || (on === 0 && unknown === 1) ? OFF : on === 1 && unknown === 1 ? ON : UNKNOWN;
        if (forced === UNKNOWN) continue;
        for (const edge of around) if (edges[edge] === UNKNOWN) edges[edge] = forced;
        changed = true;
      }
      for (let cell = 0; cell < clues.length; cell += 1) {
        if (clues[cell] < 0) continue;
        let on = 0, unknown = 0;
        for (const edge of cellEdges[cell]) { if (edges[edge] === ON) on += 1; else if (edges[edge] === UNKNOWN) unknown += 1; }
        if (on > clues[cell] || on + unknown < clues[cell]) return false;
        if (unknown === 0) continue;
        const forced = on === clues[cell] ? OFF : on + unknown === clues[cell] ? ON : UNKNOWN;
        if (forced === UNKNOWN) continue;
        for (const edge of cellEdges[cell]) if (edges[edge] === UNKNOWN) edges[edge] = forced;
        changed = true;
      }
    }
    return true;
  }

  // 'open': no loop is closed yet. 'solved': the edges drawn are one closed loop and every number agrees with it
  // (what isn't decided stays empty). 'broken': a loop is closed and something is left over.
  function closure(edges, clues) {
    const degree = new Uint8Array(side * side);
    let drawn = 0, first = -1;
    for (let edge = 0; edge < edgeCount; edge += 1) {
      if (edges[edge] !== ON) continue;
      drawn += 1;
      if (first < 0) first = edge;
      degree[edgeCorners[edge][0]] += 1;
      degree[edgeCorners[edge][1]] += 1;
    }
    // Every piece with a loose end is followed from that end; an edge no such walk reaches lies on a closed loop.
    const reached = new Uint8Array(edgeCount);
    let loose = 0, walked = 0;
    for (let corner = 0; corner < degree.length; corner += 1) {
      if (degree[corner] !== 1) continue;
      loose += 1;
      for (let at = corner, from = -1; ;) {
        const edge = cornerEdges[at].find((candidate) => edges[candidate] === ON && candidate !== from);
        if (edge === undefined || reached[edge]) break;
        reached[edge] = 1;
        walked += 1;
        from = edge;
        at = edgeCorners[edge][0] === at ? edgeCorners[edge][1] : edgeCorners[edge][0];
      }
    }
    if (walked === drawn) return 'open';
    if (loose > 0) return 'broken';
    let length = 0;
    for (let at = edgeCorners[first][0], from = -1; ;) {
      const edge = cornerEdges[at].find((candidate) => edges[candidate] === ON && candidate !== from);
      length += 1;
      from = edge;
      at = edgeCorners[edge][0] === at ? edgeCorners[edge][1] : edgeCorners[edge][0];
      if (at === edgeCorners[first][0]) break;
    }
    if (length !== drawn) return 'broken';
    for (let cell = 0; cell < clues.length; cell += 1) {
      if (clues[cell] >= 0 && cellEdges[cell].filter((edge) => edges[edge] === ON).length !== clues[cell]) return 'broken';
    }
    return 'solved';
  }

  // How many loops the numbers allow, counted up to two.
  function solutions(clues) {
    let found = 0, steps = 0;
    (function search(edges) {
      // A search this long means numbers too few to work the loop out: counted as "more than one", and it ends.
      steps += 1;
      if (steps > 150) { found = 2; return; }
      if (!settle(edges, clues)) return;
      const state = closure(edges, clues);
      if (state === 'solved') found += 1;
      if (state !== 'open') return;
      // The loose end with the fewest ways on: exactly one of them is the loop's.
      let ways = null;
      for (const around of cornerEdges) {
        if (around.filter((edge) => edges[edge] === ON).length !== 1) continue;
        const open = around.filter((edge) => edges[edge] === UNKNOWN);
        if (!ways || open.length < ways.length) ways = open;
      }
      if (ways) {
        for (const edge of ways) {
          const next = edges.slice();
          next[edge] = ON;
          search(next);
          if (found >= 2) return;
        }
        return;
      }
      // Nothing drawn yet: an edge beside the largest number still open (or any edge, with none) is tried both ways.
      let edge = edges.indexOf(UNKNOWN), largest = 0;
      for (let cell = 0; cell < clues.length; cell += 1) {
        const open = cellEdges[cell].find((candidate) => edges[candidate] === UNKNOWN);
        if (clues[cell] > largest && open !== undefined) { edge = open; largest = clues[cell]; }
      }
      if (edge < 0) return;
      for (const value of [ON, OFF]) {
        const next = edges.slice();
        next[edge] = value;
        search(next);
        if (found >= 2) return;
      }
    })(new Uint8Array(edgeCount));
    return found;
  }

  let solution = null;
  for (let attempt = 0; attempt < 80 && !solution; attempt += 1) solution = loop(size * 4);
  if (!solution) throw new Error('no puzzle came out for this number: ask for another');

  const clues = cellEdges.map((around) => around.filter((edge) => solution[edge] === 1).length);
  if (solutions(clues) !== 1) throw new Error('no puzzle came out for this number: ask for another');
  let given = clues.length;
  const least = Math.round(clues.length * kept);
  for (const cell of random.shuffle(clues.map((_, index) => index))) {
    if (given <= least) break;
    const clue = clues[cell];
    clues[cell] = -1;
    if (solutions(clues) === 1) given -= 1;
    else clues[cell] = clue;
  }

  const paper = input.paper;
  function draw(canvas, cell, withLoop) {
    const dot = Math.max(4, Math.round(cell / 12));
    const heavy = Math.max(paper.thick, Math.round(cell * 0.18));
    const left = paper.margin + Math.floor((paper.content - cell * size) / 2);
    const around = withLoop ? heavy : dot;
    const top = canvas.y + around;
    const x = (corner) => left + cell * (corner % side), y = (corner) => top + cell * Math.floor(corner / side);
    if (withLoop) {
      solution.forEach((on, edge) => {
        if (!on) return;
        const [from, to] = edgeCorners[edge];
        // Half a width longer at both ends: the loop's corners come out square, with no notch.
        const alongX = to - from === 1 ? heavy / 2 : 0, alongY = heavy / 2 - alongX;
        canvas.line(x(from) - alongX, y(from) - alongY, x(to) + alongX, y(to) + alongY, heavy);
      });
    }
    for (let corner = 0; corner < side * side; corner += 1) canvas.fill(x(corner) - dot / 2, y(corner) - dot / 2, dot, dot);
    const digit = Math.round(cell * 0.55);
    clues.forEach((clue, index) => {
      if (clue < 0) return;
      canvas.label(clue, left + cell * (index % size), top + cell * Math.floor(index / size) + (cell - digit * 1.25) / 2, cell, digit * 1.25, digit, true, 'center');
    });
    canvas.space(around + cell * size + around);
  }

  const fieldCell = Math.floor((paper.content - 8) / size);
  const field = sapphire.canvas(paper);
  draw(field, fieldCell, false);
  const answer = sapphire.canvas(paper);
  draw(answer, Math.floor(fieldCell * 0.66), true);

  const horizontal = [], vertical = [];
  for (let row = 0; row <= size; row += 1) for (let column = 0; column < size; column += 1) horizontal.push(solution[edgeAcross(row, column)]);
  for (let row = 0; row < size; row += 1) for (let column = 0; column <= size; column += 1) vertical.push(solution[edgeDown(row, column)]);

  return {
    subtitle: size + '×' + size,
    rule: russian
      ? 'Соедините соседние точки в одну замкнутую петлю без пересечений. Число показывает, сколько сторон его клетки занято петлёй.'
      : 'Join neighbouring dots into one closed loop that never crosses itself. A number says how many sides of its cell the loop takes.',
    field: field.done(),
    answer: answer.done(),
    // clues: a row after a row, -1 where no number is given; horizontal: (rows + 1) × columns edges, 1 on the loop;
    // vertical: rows × (columns + 1).
    data: { rows: size, columns: size, clues, horizontal, vertical },
  };
}
