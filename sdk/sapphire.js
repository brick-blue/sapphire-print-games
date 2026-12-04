// What a printed game's module is given to work with (contract 2: pictures from packs, the model's own text). The same file is in the app and in the games'
// repository (sdk/): a module that works with it there works with it here.
//
// A module is one file that defines   function level(input) { … return { field, answer, … } }
// and reaches nothing but `sapphire` and what it's handed.
const sapphire = (() => {
  // SplitMix64, as the app's own games use (SeededRandom): one seed gives the same numbers on any device.
  const MASK = (1n << 64n) - 1n, STEP = 0x9E3779B97F4A7C15n;
  function random(seed) {
    let state = (BigInt(seed) + STEP) & MASK;
    const next = () => {
      state = (state + STEP) & MASK;
      let mixed = state;
      mixed = ((mixed ^ (mixed >> 30n)) * 0xBF58476D1CE4E5B9n) & MASK;
      mixed = ((mixed ^ (mixed >> 27n)) * 0x94D049BB133111EBn) & MASK;
      return mixed ^ (mixed >> 31n);
    };
    const below = (count) => (count <= 1 ? 0 : Number(next() % BigInt(Math.floor(count))));
    return {
      next, below,
      // 0 ≤ x < 1
      unit: () => Number(next() >> 11n) / 9007199254740992,
      shuffle(array) {
        const mixed = array.slice();
        for (let index = mixed.length - 1; index > 0; index -= 1) {
          const other = below(index + 1);
          [mixed[index], mixed[other]] = [mixed[other], mixed[index]];
        }
        return mixed;
      },
      pick: (array) => array[below(array.length)],
    };
  }

  // Sizes of type, in the printer's dots (8 to a millimetre). Below `least` words don't read on thermal paper.
  const type = { least: 18, small: 22, base: 28, heading: 36 };

  const fits = (width, size, bold) => Math.max(4, Math.floor(width / (size * (bold ? 0.62 : 0.56))));

  function wrap(text, limit) {
    const lines = [];
    for (const paragraph of String(text).split('\n')) {
      let line = '';
      for (let word of paragraph.split(' ').filter((part) => part.length > 0)) {
        let letters = Array.from(word);
        while (letters.length > limit) {
          if (line) { lines.push(line); line = ''; }
          lines.push(letters.slice(0, limit).join(''));
          letters = letters.slice(limit);
        }
        word = letters.join('');
        if (!line) line = word;
        else if (Array.from(line).length + 1 + letters.length <= limit) line += ' ' + word;
        else { lines.push(line); line = word; }
      }
      lines.push(line);
    }
    return lines;
  }

  // A drawing made top to bottom, as the app's PrintCanvas: x across the sheet, y down from the drawing's top.
  function canvas(paper) {
    const items = [];
    const self = {
      y: 0, items,
      width: paper.width, content: paper.content, margin: paper.margin, scale: paper.scale, thin: paper.thin, thick: paper.thick,
      space(height) { self.y += height; },
      line(x1, y1, x2, y2, width = paper.thin, dash = 0) { items.push({ t: 'line', x1, y1, x2, y2, w: width, dash }); },
      fill(x, y, width, height, gray = 0) { items.push({ t: 'fill', x, y, w: width, h: height, gray }); },
      // Words in a box of their own (a letter in a cell, a label): the cursor doesn't move.
      label(text, x, y, width, height, size, bold = false, align = 'center') {
        items.push({ t: 'text', s: String(text), x, y, w: width, h: height, size, bold, align });
      },
      // Words across the working width, wrapped; the cursor goes below them.
      text(text, size = type.base, { bold = false, align = 'left', indent = 0 } = {}) {
        const real = Math.max(type.least, Math.round(size * paper.scale));
        const across = paper.content - indent;
        for (const line of wrap(text, fits(across, real, bold))) {
          const height = Math.round(real * 1.32);
          if (line) items.push({ t: 'text', s: line, x: paper.margin + indent, y: self.y, w: across, h: height, size: real, bold, align });
          self.y += height;
        }
      },
      // A grid of square cells, centred; heavy lines every `thickEvery` cells and around. Gives back its top left
      // corner; the cursor goes below it.
      grid(columns, rows, cell, { thickEvery = 0, frame = true, offset = 0 } = {}) {
        const left = paper.margin + offset + Math.floor((paper.content - offset - cell * columns) / 2);
        const top = self.y;
        for (let column = 0; column <= columns; column += 1) {
          if (!frame && (column === 0 || column === columns)) continue;
          const heavy = column === 0 || column === columns || (thickEvery > 0 && column % thickEvery === 0);
          const x = left + cell * column;
          self.line(x, top, x, top + cell * rows, heavy && (frame || thickEvery > 0) ? paper.thick : paper.thin);
        }
        for (let row = 0; row <= rows; row += 1) {
          if (!frame && (row === 0 || row === rows)) continue;
          const heavy = row === 0 || row === rows || (thickEvery > 0 && row % thickEvery === 0);
          const y = top + cell * row;
          self.line(left, y, left + cell * columns, y, heavy && (frame || thickEvery > 0) ? paper.thick : paper.thin);
        }
        self.y = top + cell * rows;
        return { x: left, y: top };
      },
      // A picture from one of the game's packs (game.json "packs"), fitted into the box; turn: 180 for upside down.
      image(pack, name, x, y, width, height, { turn = 0 } = {}) {
        items.push({ t: 'image', pack, name: String(name), x, y, w: width, h: height, turn });
      },
      // What a level gives back as its field or its answer.
      done() { return { height: Math.ceil(self.y), items }; },
    };
    return self;
  }

  // An emoji's name in the OpenMoji packs: its code points, in hexadecimal ("🐱" → "1F431").
  const emoji = (character) => Array.from(String(character)).map((part) => part.codePointAt(0)).filter((code) => code !== 0xFE0F)
    .map((code) => code.toString(16).toUpperCase().padStart(4, '0')).join('-');

  return Object.freeze({ api: 2, random, canvas, type: Object.freeze(type), fits, wrap, emoji });
})();
