// Crossword: the words and clues are the model's, written for the theme asked for; they're laid so that they cross,
// numbered as crosswords are, and the clues are printed under the grid.
function level(input, random) {
  const russian = input.language === 'ru';
  const mostColumns = 10, mostRows = 14;
  const wanted = { easy: 6, medium: 9, hard: 12 }[input.difficulty] || 9;

  const seen = new Set();
  const words = [];
  for (const item of input.words || []) {
    const raw = String(item.word || '').trim();
    const letters = Array.from(raw.toUpperCase().replace(/Ё/g, 'Е')).filter((letter) => /\p{L}/u.test(letter));
    const clue = String(item.clue || '').trim();
    const word = letters.join('');
    if (letters.length < 3 || letters.length > 10 || letters.length !== Array.from(raw).length || !clue || seen.has(word)) continue;
    seen.add(word);
    words.push({ word, letters, clue: Array.from(clue).slice(0, 120).join('') });
  }
  if (words.length < 3) {
    throw new Error('a crossword needs its words: give `data` — a list of {"word", "clue"} (' + wanted
      + ' for this difficulty; one word each, 3–10 letters, no spaces), written by you for the theme the user asked for');
  }

  const key = (row, column) => row + ',' + column;

  function layout() {
    // The long ones first (they give the most to cross), ties in the number's order.
    const order = random.shuffle(words).sort((a, b) => b.letters.length - a.letters.length);
    const letters = new Map();         // "row,column" → { row, column, letter }
    const across = new Set(), down = new Set();
    let placed = [];
    let waiting = order.slice();

    const cells = (word, row, column, isAcross) => word.letters.map((letter, index) => ({
      row: row + (isAcross ? 0 : index), column: column + (isAcross ? index : 0), letter,
    }));

    function crossings(word, row, column, isAcross) {
      const spots = cells(word, row, column, isAcross);
      const length = word.letters.length;
      const before = isAcross ? key(row, column - 1) : key(row - 1, column);
      const after = isAcross ? key(row, column + length) : key(row + length, column);
      if (letters.has(before) || letters.has(after)) return null;
      let crossed = 0;
      for (const spot of spots) {
        const there = letters.get(key(spot.row, spot.column));
        if (there) {
          // Only across a word that goes the other way, on the same letter.
          if (there.letter !== spot.letter || (isAcross ? across : down).has(key(spot.row, spot.column))) return null;
          crossed += 1;
        } else {
          // Beside it, nothing: letters side by side would read as words that aren't there.
          const sides = isAcross ? [key(spot.row - 1, spot.column), key(spot.row + 1, spot.column)] : [key(spot.row, spot.column - 1), key(spot.row, spot.column + 1)];
          if (sides.some((side) => letters.has(side))) return null;
        }
      }
      if (!placed.length) return 0;
      // The grid stays small enough for the paper.
      const all = Array.from(letters.values()).concat(spots);
      const width = Math.max(...all.map((spot) => spot.column)) - Math.min(...all.map((spot) => spot.column)) + 1;
      const height = Math.max(...all.map((spot) => spot.row)) - Math.min(...all.map((spot) => spot.row)) + 1;
      if (crossed <= 0 || crossed >= length || width > mostColumns || height > mostRows) return null;
      return crossed;
    }

    function put(word, row, column, isAcross) {
      for (const spot of cells(word, row, column, isAcross)) {
        letters.set(key(spot.row, spot.column), spot);
        (isAcross ? across : down).add(key(spot.row, spot.column));
      }
      placed.push({ word: word.word, clue: word.clue, row, column, across: isAcross, number: 0 });
    }

    if (waiting.length) put(waiting.shift(), 0, 0, true);
    // Each word goes where it crosses the most; those that found no place get another try once more is laid.
    let progressed = true;
    while (progressed && waiting.length) {
      progressed = false;
      for (const word of waiting.slice()) {
        let best = null;
        const spots = random.shuffle(Array.from(letters.values()).sort((a, b) => a.row - b.row || a.column - b.column));
        for (const spot of spots) {
          word.letters.forEach((letter, index) => {
            if (letter !== spot.letter) return;
            for (const isAcross of [true, false]) {
              const row = spot.row - (isAcross ? 0 : index), column = spot.column - (isAcross ? index : 0);
              const crossed = crossings(word, row, column, isAcross);
              if (crossed !== null && crossed > (best ? best.crossed : 0)) best = { row, column, across: isAcross, crossed };
            }
          });
        }
        if (best) {
          put(word, best.row, best.column, best.across);
          waiting = waiting.filter((other) => other.word !== word.word);
          progressed = true;
        }
      }
    }
    // To the corner, and numbered as crosswords are: along the rows, a number where a word begins.
    const all = Array.from(letters.values());
    const minRow = Math.min(...all.map((spot) => spot.row)), minColumn = Math.min(...all.map((spot) => spot.column));
    const moved = all.map((spot) => ({ row: spot.row - minRow, column: spot.column - minColumn, letter: spot.letter }));
    placed = placed.map((word) => ({ ...word, row: word.row - minRow, column: word.column - minColumn }));
    const starts = Array.from(new Set(placed.map((word) => key(word.row, word.column)))).map((text) => text.split(',').map(Number))
      .sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const numbers = new Map(starts.map(([row, column], index) => [key(row, column), index + 1]));
    placed = placed.map((word) => ({ ...word, number: numbers.get(key(word.row, word.column)) }));
    return {
      placed, letters: moved, numbers,
      columns: Math.max(...moved.map((spot) => spot.column)) + 1, rows: Math.max(...moved.map((spot) => spot.row)) + 1,
      left: waiting.map((word) => word.word),
    };
  }

  // A few layouts from the number: the one that takes the most words (then the most compact) is kept.
  let best = null;
  for (let attempt = 0; attempt < 12; attempt += 1) {
    const made = layout();
    if (!best || made.placed.length > best.placed.length
      || (made.placed.length === best.placed.length && made.columns * made.rows < best.columns * best.rows)) best = made;
  }
  if (!best || best.placed.length < 3) throw new Error('these words don\'t cross into a crossword: give words that share letters (and more of them)');

  const paper = input.paper;
  const field = sapphire.canvas(paper);
  const cell = Math.min(Math.floor(paper.content / best.columns), 44 * paper.scale);
  const left = paper.margin + Math.floor((paper.content - cell * best.columns) / 2);
  const top = field.y;
  for (const spot of best.letters.slice().sort((a, b) => a.row - b.row || a.column - b.column)) {
    const x = left + cell * spot.column, y = top + cell * spot.row;
    field.line(x, y, x + cell, y, paper.thin);
    field.line(x, y + cell, x + cell, y + cell, paper.thin);
    field.line(x, y, x, y + cell, paper.thin);
    field.line(x + cell, y, x + cell, y + cell, paper.thin);
    const number = best.numbers.get(key(spot.row, spot.column));
    if (number) field.label(number, x + 3, y + 2, cell * 0.6, cell * 0.4, Math.max(14, Math.round(cell * 0.36)), true, 'left');
  }
  field.space(cell * best.rows + 12);
  const answer = sapphire.canvas(paper);
  for (const isAcross of [true, false]) {
    const list = best.placed.filter((word) => word.across === isAcross).sort((a, b) => a.number - b.number);
    if (!list.length) continue;
    field.text(isAcross ? (russian ? 'По горизонтали' : 'Across') : (russian ? 'По вертикали' : 'Down'), sapphire.type.small, { bold: true });
    for (const word of list) field.text(word.number + '. ' + word.clue, sapphire.type.small);
    field.space(6);
    answer.text((isAcross ? (russian ? 'По горизонтали: ' : 'Across: ') : (russian ? 'По вертикали: ' : 'Down: '))
      + list.map((word) => word.number + '. ' + word.word).join(', '), sapphire.type.least);
  }
  answer.space(6);

  return {
    subtitle: russian ? 'слов: ' + best.placed.length : best.placed.length + ' words',
    note: best.left.length ? 'these words didn\'t fit into the grid and were left out: ' + best.left.join(', ') : undefined,
    field: field.done(),
    answer: answer.done(),
    data: { placed: best.placed, letters: best.letters, columns: best.columns, rows: best.rows, left: best.left },
  };
}
