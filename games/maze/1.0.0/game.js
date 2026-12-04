// Maze: one way through, from the opening at the top to the one at the bottom; no loops.
function level(input, random) {
  const russian = input.language === 'ru';
  const [columns, rows] = { easy: [8, 10], medium: [12, 16], hard: [16, 22] }[input.difficulty] || [12, 16];
  const right = Array(columns * rows).fill(true), below = Array(columns * rows).fill(true);
  const seen = Array(columns * rows).fill(false);
  // Depth first, by a stack (long corridors, and no recursion to run out of).
  const stack = [[Math.floor(rows / 2), Math.floor(columns / 2)]];
  seen[stack[0][0] * columns + stack[0][1]] = true;
  while (stack.length) {
    const [row, column] = stack[stack.length - 1];
    const next = random.shuffle([[row - 1, column], [row + 1, column], [row, column - 1], [row, column + 1]])
      .find(([r, c]) => r >= 0 && r < rows && c >= 0 && c < columns && !seen[r * columns + c]);
    if (!next) { stack.pop(); continue; }
    if (next[0] === row) right[row * columns + Math.min(column, next[1])] = false;
    else below[Math.min(row, next[0]) * columns + column] = false;
    seen[next[0] * columns + next[1]] = true;
    stack.push(next);
  }
  const entrance = random.below(columns), exit = random.below(columns);
  const wallRight = (row, column) => right[row * columns + column];
  const wallBelow = (row, column) => below[row * columns + column];

  function canGo(from, to) {
    if (to[0] < 0 || to[0] >= rows || to[1] < 0 || to[1] >= columns) return false;
    if (from[0] === to[0]) return !wallRight(from[0], Math.min(from[1], to[1]));
    return !wallBelow(Math.min(from[0], to[0]), from[1]);
  }

  // The way through, breadth first.
  function way() {
    const start = entrance, goal = (rows - 1) * columns + exit;
    const from = Array(columns * rows).fill(-1);
    from[start] = start;
    const queue = [start];
    for (let head = 0; head < queue.length && from[goal] < 0; head += 1) {
      const cell = queue[head];
      const here = [Math.floor(cell / columns), cell % columns];
      for (const next of [[here[0] - 1, here[1]], [here[0] + 1, here[1]], [here[0], here[1] - 1], [here[0], here[1] + 1]]) {
        if (canGo(here, next) && from[next[0] * columns + next[1]] < 0) {
          from[next[0] * columns + next[1]] = cell;
          queue.push(next[0] * columns + next[1]);
        }
      }
    }
    if (from[goal] < 0) return [];
    const path = [goal];
    while (path[path.length - 1] !== start) path.push(from[path[path.length - 1]]);
    return path.reverse().map((cell) => [Math.floor(cell / columns), cell % columns]);
  }

  const paper = input.paper;
  function draw(canvas, cell, wall, labels, path) {
    const left = paper.margin + Math.floor((paper.content - cell * columns) / 2);
    const indent = (column) => Math.max(0, Math.min(left - paper.margin + cell * column, paper.content - 110));
    if (labels) canvas.text(russian ? '▼ СТАРТ' : '▼ START', sapphire.type.least, { bold: true, indent: indent(entrance) });
    const top = canvas.y;
    const x = (column) => left + cell * column, y = (row) => top + cell * row;
    for (let row = 0; row < rows; row += 1) {
      for (let column = 0; column < columns; column += 1) {
        // The top wall (open where one comes in), and the left one.
        if (row === 0 ? column !== entrance : wallBelow(row - 1, column)) canvas.line(x(column), y(row), x(column + 1), y(row), wall);
        if (column === 0 || wallRight(row, column - 1)) canvas.line(x(column), y(row), x(column), y(row + 1), wall);
      }
      canvas.line(x(columns), y(row), x(columns), y(row + 1), wall);
    }
    for (let column = 0; column < columns; column += 1) if (column !== exit) canvas.line(x(column), y(rows), x(column + 1), y(rows), wall);
    if (path) {
      const points = [[x(entrance) + cell / 2, top]].concat(way().map(([row, column]) => [x(column) + cell / 2, y(row) + cell / 2]));
      points.push([x(exit) + cell / 2, y(rows)]);
      for (let index = 0; index + 1 < points.length; index += 1) {
        canvas.line(points[index][0], points[index][1], points[index + 1][0], points[index + 1][1], Math.max(2, wall), 3);
      }
    }
    canvas.space(cell * rows + 4);
    if (labels) canvas.text(russian ? '▲ ФИНИШ' : '▲ FINISH', sapphire.type.least, { bold: true, indent: indent(exit) });
    canvas.space(6);
  }

  const field = sapphire.canvas(paper);
  draw(field, Math.floor(paper.content / columns), paper.thin + 1, true, false);
  const answer = sapphire.canvas(paper);
  draw(answer, Math.floor((paper.content / columns) * 0.6), 1.5, false, true);

  return {
    subtitle: columns + '×' + rows,
    field: field.done(),
    answer: answer.done(),
    data: { columns, rows, entrance, exit, right, below, way: way() },
  };
}
