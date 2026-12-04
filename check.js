#!/usr/bin/env node
// Runs every game as the app does and checks what it gives back: the same sheet for the same number, everything on
// the paper and large enough to read, and each game's own promises (a sudoku with one solution, a maze with one way
// through, ships that don't touch…).   node check.js [game …]
'use strict';
const fs = require('fs');
const path = require('path');

const here = __dirname;
const kit = fs.readFileSync(path.join(here, 'sdk/sapphire.js'), 'utf8');

function paper(dots) {
  const margin = Math.round(dots / 48), scale = Math.min(dots / 384, 1.6);
  return { width: dots, content: dots - margin * 2, margin, scale, thin: Math.max(2, Math.round(scale * 2)), thick: Math.max(4, Math.round(scale * 4)) };
}

// The module in the same wrapping the app gives it: the kit, the number's randomness, no clock and no way out.
function run(code, input) {
  const body = `${kit}
    const __random = sapphire.random(input.seed);
    const __math = Object.create(Math); __math.random = () => __random.unit();
    return (() => { 'use strict';
      const Math = __math, Date = undefined, fetch = undefined, require = undefined, process = undefined, globalThis = undefined, setTimeout = undefined;
      ${code}
      return level(Object.freeze(input), __random);
    })();`;
  return JSON.parse(JSON.stringify(new Function('input', body)(input)));
}

function fail(game, what) { throw new Error(`${game}: ${what}`); }

// What the app checks before it draws (PrintGameModuleOutput.checked).
function sheet(game, drawing, sheetPaper, name) {
  if (!drawing) return;
  const { height, items } = drawing;
  if (!Number.isFinite(height) || height < 0 || height > 5600) fail(game, `${name} is ${height} dots tall`);
  if (items.length > 20000) fail(game, `${name} has ${items.length} things`);
  if (items.filter((item) => item.t === 'image').length > 80) fail(game, `${name} has more than 80 pictures`);
  const across = (value) => Number.isFinite(value) && value >= -1 && value <= sheetPaper.width + 1;
  const down = (value) => Number.isFinite(value) && value >= -1 && value <= height + 1;
  for (const item of items) {
    if (item.t === 'line') {
      if (![item.x1, item.x2].every(across) || ![item.y1, item.y2].every(down)) fail(game, `${name}: a line outside (${JSON.stringify(item)}) on ${sheetPaper.width}`);
    } else if (item.t === 'text') {
      if (!across(item.x) || !across(item.x + item.w) || !down(item.y) || !down(item.y + item.h) || !(item.w > 0) || !(item.h > 0)) {
        fail(game, `${name}: words outside (${JSON.stringify(item)}) on ${sheetPaper.width}, height ${height}`);
      }
      const length = Array.from(item.s).length;
      if (length > 200) fail(game, `${name}: a line of ${length} characters`);
      if (item.size < (length <= 2 ? 12 : 18)) fail(game, `${name}: “${item.s}” at ${item.size} dots is too small to read`);
    } else if (item.t === 'image') {
      if (!across(item.x) || !across(item.x + item.w) || !down(item.y) || !down(item.y + item.h) || !(item.w >= 8) || !(item.h >= 8)) {
        fail(game, `${name}: a picture outside (${JSON.stringify(item)})`);
      }
      if (!sheet.packs.includes(item.pack)) fail(game, `${name}: a picture from “${item.pack}”, which game.json doesn't name in "packs"`);
      if (!/^[A-Za-z0-9_-]{1,60}$/.test(item.name)) fail(game, `${name}: a picture called “${item.name}”`);
      const names = sheet.names[item.pack];
      if (names && !names.has(item.name)) fail(game, `${name}: the pack “${item.pack}” has no picture “${item.name}”`);
    } else if (item.t === 'fill') {
      if (!across(item.x) || !across(item.x + item.w) || !down(item.y) || !down(item.y + item.h)) fail(game, `${name}: a box outside (${JSON.stringify(item)})`);
    } else {
      fail(game, `${name}: “${item.t}” isn't something a sheet has`);
    }
  }
}

const sea = ['океан', 'волна', 'парус', 'якорь', 'маяк', 'чайка', 'рыба', 'краб', 'шторм', 'остров', 'берег', 'песок'];
const words = sea.map((word) => ({ word, clue: 'про море: ' + word }));

// Each game's own promises, from the `data` it gives back beside its drawing.
const promises = {
  sudoku(data, input) {
    const { puzzle, solution } = data;
    const unit = (cells) => new Set(cells.map((index) => solution[index])).size === 9;
    for (let at = 0; at < 9; at += 1) {
      const row = Array.from({ length: 9 }, (_, i) => at * 9 + i), column = Array.from({ length: 9 }, (_, i) => i * 9 + at);
      const box = Array.from({ length: 81 }, (_, i) => i).filter((i) => Math.floor(i / 27) * 3 + Math.floor((i % 9) / 3) === at);
      if (!unit(row) || !unit(column) || !unit(box)) return 'the full grid breaks the rules';
    }
    if (puzzle.some((digit, index) => digit !== 0 && digit !== solution[index])) return 'a given digit isn\'t the solution\'s';
    if (puzzle.some((digit, index) => (digit === 0) !== (puzzle[80 - index] === 0))) return 'the blanks aren\'t symmetric';
    const given = puzzle.filter((digit) => digit !== 0).length;
    const [least, most] = { easy: [42, 58], medium: [30, 45], hard: [22, 37] }[input.difficulty];
    if (given < least || given > most) return `${given} digits given for ${input.difficulty}`;
    // Exactly one solution, by a search of its own.
    const grid = puzzle.slice();
    let found = 0;
    const fits = (index, digit) => {
      const row = Math.floor(index / 9), column = index % 9, box = Math.floor(index / 27) * 3 + Math.floor(column / 3);
      for (let other = 0; other < 81; other += 1) {
        if (grid[other] === digit && (Math.floor(other / 9) === row || other % 9 === column || Math.floor(other / 27) * 3 + Math.floor((other % 9) / 3) === box)) return false;
      }
      return true;
    };
    (function search() {
      if (found > 1) return;
      let best = -1, fewest = 10;
      for (let index = 0; index < 81; index += 1) {
        if (grid[index] !== 0) continue;
        let count = 0;
        for (let digit = 1; digit <= 9; digit += 1) if (fits(index, digit)) count += 1;
        if (count < fewest) { fewest = count; best = index; }
      }
      if (best < 0) { found += 1; return; }
      for (let digit = 1; digit <= 9; digit += 1) if (fits(best, digit)) { grid[best] = digit; search(); grid[best] = 0; }
    })();
    return found === 1 ? null : `${found === 0 ? 'no' : 'more than one'} solution`;
  },
  maze(data) {
    const { columns, rows, entrance, exit, right, below, way } = data;
    // A tree: one opening less than cells, so one way between any two and no loops.
    const openings = right.filter((wall, index) => !wall && index % columns !== columns - 1).length
      + below.filter((wall, index) => !wall && Math.floor(index / columns) !== rows - 1).length;
    if (openings !== columns * rows - 1) return `${openings} openings for ${columns * rows} cells`;
    if (!way.length || way[0][0] !== 0 || way[0][1] !== entrance) return 'the way doesn\'t start at the entrance';
    const last = way[way.length - 1];
    if (last[0] !== rows - 1 || last[1] !== exit) return 'the way doesn\'t end at the exit';
    for (let index = 0; index + 1 < way.length; index += 1) {
      const [r1, c1] = way[index], [r2, c2] = way[index + 1];
      if (Math.abs(r1 - r2) + Math.abs(c1 - c2) !== 1) return 'the way jumps';
      const wall = r1 === r2 ? right[r1 * columns + Math.min(c1, c2)] : below[Math.min(r1, r2) * columns + c1];
      if (wall) return 'the way goes through a wall';
    }
    return null;
  },
  battleship(data, input) {
    if (!(input.variant || '').includes('filled')) return data.ships.length ? 'ships on a field that should be empty' : null;
    const { size, fleet, ships } = data;
    const wanted = fleet.flatMap(([length, count]) => Array(count).fill(length)).sort((a, b) => b - a);
    if (JSON.stringify(ships.map((ship) => ship.length).sort((a, b) => b - a)) !== JSON.stringify(wanted)) return 'not the fleet';
    const owner = new Map();
    ships.forEach((ship, which) => {
      for (let index = 0; index < ship.length; index += 1) {
        const row = ship.row + (ship.across ? 0 : index), column = ship.column + (ship.across ? index : 0);
        if (row < 0 || row >= size || column < 0 || column >= size) throw new Error('a ship off the field');
        owner.set(row * size + column, which);
      }
    });
    for (const [cell, which] of owner) {
      const row = Math.floor(cell / size), column = cell % size;
      for (let dr = -1; dr <= 1; dr += 1) for (let dc = -1; dc <= 1; dc += 1) {
        const r = row + dr, c = column + dc;
        if (r < 0 || r >= size || c < 0 || c >= size) continue;
        const other = owner.get(r * size + c);
        if (other !== undefined && other !== which) return 'two ships touch';
      }
    }
    return null;
  },
  crossword(data) {
    const { placed, letters, columns, rows, left } = data;
    if (placed.length < 3) return 'fewer than three words';
    if (placed.length + left.length !== words.length) return 'a word is neither placed nor left out';
    if (columns > 10 || rows > 14) return `${columns}×${rows} is too large`;
    const grid = new Map(letters.map((spot) => [spot.row + ',' + spot.column, spot.letter]));
    const own = new Set();
    for (const word of placed) {
      Array.from(word.word).forEach((letter, index) => {
        const key = (word.row + (word.across ? 0 : index)) + ',' + (word.column + (word.across ? index : 0));
        if (grid.get(key) !== letter) throw new Error(`“${word.word}” isn't where it's said to be`);
        own.add(key);
      });
    }
    if (own.size !== grid.size) return 'a letter belongs to no word';
    if (!placed.some((word) => word.across) || !placed.some((word) => !word.across)) return 'the words all go one way';
    const starts = [...new Set(placed.map((word) => word.row * 100 + word.column))].sort((a, b) => a - b);
    for (const word of placed) if (word.number !== starts.indexOf(word.row * 100 + word.column) + 1) return 'the numbers aren\'t in reading order';
    return null;
  },
  math(data, input) {
    if (data.examples.length !== 12) return `${data.examples.length} sums`;
    for (const example of data.examples) {
      const value = Function('return ' + example.text.replace(/−/g, '-').replace(/×/g, '*').replace(/÷/g, '/'))();
      if (value !== example.answer) return `${example.text} isn't ${example.answer}`;
      if (data.grade === 1 && input.difficulty === 'easy' && (/[×÷]/.test(example.text) || example.answer > 10)) return `${example.text} for the first grade`;
    }
    return null;
  },
  tictactoe(data, input) {
    const wanted = { '': { easy: 'classic', medium: 'four', hard: 'ultimate' }[input.difficulty], ultimate: 'ultimate', 'порядок и хаос': 'order' }[input.variant || ''];
    return data.variant === wanted ? null : `variant ${data.variant} for “${input.variant}”`;
  },
};

const variants = { battleship: ['', 'filled'], tictactoe: ['', 'ultimate', 'порядок и хаос'], math: ['1 класс', '3 класс', '5 класс'] };

// A game may bring its own check beside its module: games/<id>/check.js exporting
//   { variants: ['', …], text: 'the model\'s words, for a game that prints them', promise(data, input) → null | 'what is broken' }
for (const id of fs.readdirSync(path.join(here, 'games'))) {
  const own = path.join(here, 'games', id, 'check.js');
  if (!fs.existsSync(own)) continue;
  const brought = require(own);
  if (brought.promise) promises[id] = brought.promise;
  if (brought.variants) variants[id] = brought.variants;
}
const asked = process.argv.slice(2);
let checked = 0;
for (const meta of fs.readdirSync(path.join(here, 'games')).sort()) {
  if (asked.length && !asked.includes(meta)) continue;
  const game = JSON.parse(fs.readFileSync(path.join(here, 'games', meta, 'game.json'), 'utf8'));
  const ownCheck = path.join(here, 'games', meta, 'check.js');
  const check = fs.existsSync(ownCheck) ? require(ownCheck) : null;
  const code = fs.readFileSync(path.join(here, 'games', game.id, game.version, 'game.js'), 'utf8');
  // The packs its pictures may come from, and (where the pack is built here) the names it has.
  sheet.packs = game.packs || [];
  sheet.names = {};
  for (const pack of sheet.packs) {
    const index = path.join(here, 'packs', pack, 'names.json');
    if (fs.existsSync(index)) sheet.names[pack] = new Set(JSON.parse(fs.readFileSync(index, 'utf8')));
  }
  if (sheet.packs.length && game.api < 2) fail(game.id, 'a game with pictures is of contract 2 ("api": 2)');
  const text = (check && check.text) || '';
  if (Buffer.byteLength(code) > 256 * 1024) fail(game.id, 'its file is larger than 256 KB');
  let levels = 0;
  for (const difficulty of ['easy', 'medium', 'hard']) {
    for (const variant of variants[game.id] || ['']) {
      for (const dots of [384, 576, 832]) {
        for (const seed of ['100', '482913', '999999', '18446744073709551000']) {
          const input = { api: 2, seed, difficulty, variant, language: seed === '100' ? 'en' : 'ru', words: game.input === 'words' ? words : [], text, paper: paper(dots) };
          const started = Date.now();
          const made = run(code, input);
          if (Date.now() - started > 1500) fail(game.id, `${Date.now() - started} ms for one level (${difficulty}, ${seed})`);
          if (JSON.stringify(run(code, input)) !== JSON.stringify(made)) fail(game.id, `the same number gave another sheet (${difficulty}, ${seed})`);
          sheet(game.id, made.field, input.paper, 'the field');
          sheet(game.id, made.answer, input.paper, 'the answer');
          if (game.hasAnswers && !made.answer) fail(game.id, 'it says it has answers and gave none');
          const promise = promises[game.id];
          if (promise && dots === 384) {
            const broken = promise(made.data, input);
            if (broken) fail(game.id, `${broken} (${difficulty}, “${variant}”, ${seed})`);
          }
          levels += 1;
        }
      }
    }
  }
  // One number, another sheet: the number matters (for the games that use it).
  if (game.usesSeed) {
    const input = (seed) => ({ api: 2, seed, difficulty: 'medium', variant: (variants[game.id] || [''])[0], language: 'ru', words: game.input === 'words' ? words : [], text, paper: paper(384) });
    if (JSON.stringify(run(code, input('1')).field) === JSON.stringify(run(code, input('2')).field)) fail(game.id, 'two numbers gave one sheet');
  }
  // A game that takes words says what it needs when it has none.
  if (game.input === 'words') {
    let said = '';
    try { run(code, { api: 2, seed: '1', difficulty: 'medium', variant: '', language: 'ru', words: [], text: '', paper: paper(384) }); } catch (error) { said = error.message; }
    if (!said.includes('needs its words')) fail(game.id, 'without words it doesn\'t say what it needs');
  }
  console.log(`ok  ${game.id}@${game.version}: ${levels} levels`);
  checked += 1;
}
console.log(`${checked} games checked`);
