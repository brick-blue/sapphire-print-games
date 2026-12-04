// What a slitherlink sheet promises: the answer is one closed loop, every number counts the loop's sides of its
// cell, and the numbers alone allow no other loop. The search here is its own, not the module's.
'use strict';

module.exports = {
  promise(data, input) {
    const { rows, columns, clues, horizontal, vertical } = data;
    const wanted = { easy: 5, medium: 6, hard: 7 }[input.difficulty];
    if (rows !== wanted || columns !== wanted) return `${columns}×${rows} for ${input.difficulty}`;
    if (clues.length !== rows * columns || horizontal.length !== (rows + 1) * columns || vertical.length !== rows * (columns + 1)) {
      return 'the data isn\'t the size of the grid';
    }
    if (clues.some((clue) => !Number.isInteger(clue) || clue < -1 || clue > 4)) return 'a number that isn\'t 0…4';
    if (!clues.some((clue) => clue >= 0)) return 'no numbers given';

    // Edges as pairs of corners (a corner is row * (columns + 1) + column): the ones across first, then the ones down.
    const wide = columns + 1, corners = (rows + 1) * wide;
    const ends = [];
    for (let row = 0; row <= rows; row += 1) for (let column = 0; column < columns; column += 1) ends.push([row * wide + column, row * wide + column + 1]);
    for (let row = 0; row < rows; row += 1) for (let column = 0; column <= columns; column += 1) ends.push([row * wide + column, (row + 1) * wide + column]);
    const at = Array.from({ length: corners }, () => []);
    ends.forEach(([one, other], edge) => { at[one].push(edge); at[other].push(edge); });
    const sides = clues.map((_, cell) => {
      const row = Math.floor(cell / columns), column = cell % columns, down = (rows + 1) * columns + row * wide + column;
      return [row * columns + column, (row + 1) * columns + column, down, down + 1];
    });

    // One closed loop, or what is wrong with the edges drawn (anything not 1 counts as empty).
    function oneLoop(state) {
      const drawn = ends.map((_, edge) => edge).filter((edge) => state[edge] === 1);
      if (drawn.length === 0) return 'no loop';
      for (let corner = 0; corner < corners; corner += 1) {
        const degree = at[corner].filter((edge) => state[edge] === 1).length;
        if (degree !== 0 && degree !== 2) return `a corner with ${degree} of the loop's edges`;
      }
      const seen = new Set([drawn[0]]), queue = [drawn[0]];
      while (queue.length) {
        for (const corner of ends[queue.pop()]) {
          for (const edge of at[corner]) if (state[edge] === 1 && !seen.has(edge)) { seen.add(edge); queue.push(edge); }
        }
      }
      return seen.size === drawn.length ? null : 'more than one loop';
    }
    const count = (cell, state, value) => sides[cell].reduce((sum, edge) => sum + (state[edge] === value ? 1 : 0), 0);

    const answer = horizontal.concat(vertical).map((on) => (on ? 1 : 0));
    const wrong = oneLoop(answer);
    if (wrong) return 'the answer: ' + wrong;
    for (let cell = 0; cell < clues.length; cell += 1) {
      if (clues[cell] >= 0 && count(cell, answer, 1) !== clues[cell]) return `the number ${clues[cell]} has ${count(cell, answer, 1)} of the loop's edges around it`;
    }

    // Every loop the numbers allow, counted up to two: each edge is 1 (drawn), 0 (empty) or -1 (not known yet).
    let found = 0;
    function forced(state) {
      for (let moved = true; moved;) {
        moved = false;
        const put = (edges, value) => { for (const edge of edges) if (state[edge] === -1) { state[edge] = value; moved = true; } };
        for (let corner = 0; corner < corners; corner += 1) {
          const on = at[corner].filter((edge) => state[edge] === 1).length, open = at[corner].filter((edge) => state[edge] === -1).length;
          if (on > 2 || (on === 1 && open === 0)) return false;
          if (on === 2 || (on === 0 && open === 1)) put(at[corner], 0);
          else if (on === 1 && open === 1) put(at[corner], 1);
        }
        for (let cell = 0; cell < clues.length; cell += 1) {
          if (clues[cell] < 0) continue;
          const on = count(cell, state, 1), open = count(cell, state, -1);
          if (on > clues[cell] || on + open < clues[cell]) return false;
          if (on === clues[cell]) put(sides[cell], 0);
          else if (on + open === clues[cell]) put(sides[cell], 1);
        }
      }
      return true;
    }
    // Whether the drawn edges already close a loop somewhere: an edge joining two corners that are joined already.
    function closed(state) {
      const group = Array.from({ length: corners }, (_, corner) => corner);
      const root = (corner) => { while (group[corner] !== corner) corner = group[corner] = group[group[corner]]; return corner; };
      for (let edge = 0; edge < ends.length; edge += 1) {
        if (state[edge] !== 1) continue;
        const one = root(ends[edge][0]), other = root(ends[edge][1]);
        if (one === other) return true;
        group[one] = other;
      }
      return false;
    }
    (function search(state) {
      if (found > 1 || !forced(state)) return;
      if (closed(state)) {
        // A closed loop ends the drawing: it is a solution only alone and with every number met.
        if (oneLoop(state) === null && clues.every((clue, cell) => clue < 0 || count(cell, state, 1) === clue)) found += 1;
        return;
      }
      // A loose end goes on by exactly one of its open edges; with nothing drawn, an open edge beside the largest
      // number (or any) is tried both ways.
      let ways = null;
      for (let corner = 0; corner < corners; corner += 1) {
        if (at[corner].filter((edge) => state[edge] === 1).length !== 1) continue;
        const open = at[corner].filter((edge) => state[edge] === -1);
        if (!ways || open.length < ways.length) ways = open;
      }
      if (ways) {
        for (const edge of ways) { const next = state.slice(); next[edge] = 1; search(next); }
        return;
      }
      let edge = state.indexOf(-1), largest = 0;
      if (edge < 0) return;
      clues.forEach((clue, cell) => {
        const open = sides[cell].find((side) => state[side] === -1);
        if (clue > largest && open !== undefined) { edge = open; largest = clue; }
      });
      for (const value of [1, 0]) { const next = state.slice(); next[edge] = value; search(next); }
    })(ends.map(() => -1));
    return found === 1 ? null : `${found === 0 ? 'no' : 'more than one'} solution`;
  },
};
