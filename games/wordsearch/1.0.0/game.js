// Word search: the words the model wrote are hidden in a square of letters; the list is printed under it.
function level(input, random) {
  const russian = input.language === 'ru';
  const size = { easy: 8, medium: 10, hard: 12 }[input.difficulty] || 10;
  const wanted = { easy: 8, medium: 12, hard: 16 }[input.difficulty] || 12;
  // Along a row and down a column; then the diagonal; then backwards too.
  const ways = [[0, 1], [1, 0]];
  if (input.difficulty !== 'easy') ways.push([1, 1]);
  if (input.difficulty === 'hard') ways.push([0, -1], [-1, 0], [-1, 1]);

  const seen = new Set();
  const words = [];
  for (const entry of input.words || []) {
    const word = Array.from(String(entry.word || '').toUpperCase().replace(/Ё/g, 'Е')).filter((letter) => /\p{L}/u.test(letter));
    const key = word.join('');
    if (word.length >= 3 && word.length <= size && !seen.has(key)) { seen.add(key); words.push(word); }
  }
  if (words.length < 3) {
    throw new Error('a word search needs its words: give `data` — a list of {"word"} (' + wanted + ' for this difficulty; one word each, 3–' + size
      + ' letters, no spaces), written by you for the theme the user asked for');
  }

  const grid = Array.from({ length: size }, () => Array(size).fill(''));
  const placed = [], left = [];
  // The long ones first: they are the hardest to find room for.
  const order = random.shuffle(words).sort((a, b) => b.length - a.length).slice(0, wanted);
  for (const word of order) {
    let put = false;
    for (let attempt = 0; attempt < 200 && !put; attempt += 1) {
      const [dr, dc] = random.pick(ways);
      const row = random.below(size), column = random.below(size);
      const endRow = row + dr * (word.length - 1), endColumn = column + dc * (word.length - 1);
      if (endRow < 0 || endRow >= size || endColumn < 0 || endColumn >= size) continue;
      let fits = true;
      for (let index = 0; index < word.length && fits; index += 1) {
        const there = grid[row + dr * index][column + dc * index];
        fits = there === '' || there === word[index];
      }
      if (!fits) continue;
      for (let index = 0; index < word.length; index += 1) grid[row + dr * index][column + dc * index] = word[index];
      placed.push({ word, row, column, dr, dc });
      put = true;
    }
    if (!put) left.push(word.join(''));
  }
  if (placed.length < 3) throw new Error('these words don\'t fit a ' + size + '×' + size + ' square: give shorter ones');

  const own = new Set(placed.flatMap((entry) => entry.word));
  const alphabet = Array.from(own).sort();
  const hidden = grid.map((row) => row.map((letter) => letter !== ''));
  for (let row = 0; row < size; row += 1) for (let column = 0; column < size; column += 1) if (grid[row][column] === '') grid[row][column] = random.pick(alphabet);

  function draw(canvas, cell, answersOnly) {
    const origin = canvas.grid(size, size, cell);
    const type = Math.max(14, Math.round(cell * 0.62));
    for (let row = 0; row < size; row += 1) {
      for (let column = 0; column < size; column += 1) {
        const x = origin.x + cell * column, y = origin.y + cell * row;
        if (answersOnly && !hidden[row][column]) continue;
        if (answersOnly) canvas.fill(x + 2, y + 2, cell - 4, cell - 4, 0.82);
        canvas.label(grid[row][column], x, y + (cell - type * 1.2) / 2, cell, type * 1.2, type, answersOnly);
      }
    }
  }

  const field = sapphire.canvas(input.paper);
  const cell = Math.min(Math.floor(input.paper.content / size), Math.round(40 * input.paper.scale));
  draw(field, cell, false);
  field.space(10);
  field.text(placed.map((entry) => entry.word.join('')).sort().join(' · '), sapphire.type.small, { align: 'center' });

  const answer = sapphire.canvas(input.paper);
  draw(answer, Math.round(cell * 0.7), true);

  return {
    subtitle: size + '×' + size + (russian ? ' · слов: ' : ' · words: ') + placed.length,
    rule: russian ? 'Найдите слова: по строке, по столбцу' + (ways.length > 2 ? ', по диагонали' : '') + (ways.length > 3 ? ', в обе стороны' : '') + '.'
      : 'Find the words: along a row, down a column' + (ways.length > 2 ? ', on a diagonal' : '') + (ways.length > 3 ? ', either way' : '') + '.',
    note: left.length ? 'words that didn\'t fit and were left out: ' + left.join(', ') : undefined,
    field: field.done(),
    answer: answer.done(),
  };
}
