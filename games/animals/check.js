// The sheet's promises: the grid is full, the animal asked for is there as many times as the answer says (and more
// than once), and nothing else on the sheet is that animal.
module.exports = {
  promise(data, input) {
    const [columns, rows] = { easy: [4, 5], medium: [5, 7], hard: [6, 9] }[input.difficulty];
    if (data.columns !== columns || data.rows !== rows || data.cells.length !== columns * rows) return 'not the grid for this difficulty';
    const there = data.cells.filter((animal) => animal === data.target).length;
    if (there !== data.count) return `the answer says ${data.count}, the sheet has ${there}`;
    if (data.count < 2) return 'the animal is there only once';
    if (new Set(data.cells).size < 3) return 'too few kinds of animals';
    return null;
  },
};
