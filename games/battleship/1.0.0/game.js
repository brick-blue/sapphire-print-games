// Sea battle: a player's sheet with two fields — their own fleet and the enemy's waters. With the variant "filled"
// the ships are already placed on the player's field, from the number, none touching another.
function level(input, random) {
  const russian = input.language === 'ru';
  const [size, fleet] = {
    easy: [8, [[3, 1], [2, 2], [1, 3]]],
    medium: [10, [[4, 1], [3, 2], [2, 3], [1, 4]]],
    hard: [12, [[5, 1], [4, 1], [3, 2], [2, 3], [1, 4]]],
  }[input.difficulty] || [10, [[4, 1], [3, 2], [2, 3], [1, 4]]];
  const said = input.variant || '';
  const filled = ['filled', 'placed', 'расставл', 'готов', 'с корабл', 'заполн'].some((word) => said.includes(word));

  const cells = (ship) => Array.from({ length: ship.length }, (_, index) => ({
    row: ship.row + (ship.across ? 0 : index), column: ship.column + (ship.across ? index : 0),
  }));

  function place() {
    const lengths = fleet.flatMap(([length, count]) => Array(count).fill(length)).sort((a, b) => b - a);
    for (let attempt = 0; attempt < 200; attempt += 1) {
      const taken = new Set();
      const ships = [];
      for (const length of lengths) {
        const spots = [];
        for (const across of [true, false]) {
          for (let row = 0; row < (across ? size : size - length + 1); row += 1) {
            for (let column = 0; column < (across ? size - length + 1 : size); column += 1) spots.push({ row, column, length, across });
          }
        }
        const ship = random.shuffle(spots).find((spot) => cells(spot).every((cell) => !taken.has(cell.row * size + cell.column)));
        if (!ship) break;
        ships.push(ship);
        // The ship and the water around it are taken.
        for (const cell of cells(ship)) {
          for (let row = Math.max(0, cell.row - 1); row <= Math.min(size - 1, cell.row + 1); row += 1) {
            for (let column = Math.max(0, cell.column - 1); column <= Math.min(size - 1, cell.column + 1); column += 1) taken.add(row * size + column);
          }
        }
      }
      if (ships.length === lengths.length) return ships;
    }
    return [];
  }

  const ships = filled ? place() : [];
  const paper = input.paper;
  const canvas = sapphire.canvas(paper);
  const letters = Array.from(russian ? 'АБВГДЕЖЗИКЛМ' : 'ABCDEFGHIJKL');

  function board(name, own) {
    canvas.text(name, sapphire.type.small, { bold: true });
    canvas.space(2);
    // A column on the left for the rows' numbers, a row on top for the letters.
    const cell = Math.floor(paper.content / (size + 1));
    const label = Math.max(sapphire.type.least, Math.round(cell * 0.5));
    const top = canvas.y;
    canvas.space(cell);
    const origin = canvas.grid(size, size, cell, { offset: cell });
    for (let index = 0; index < size; index += 1) {
      canvas.label(letters[index], origin.x + cell * index, top + cell * 0.2, cell, cell * 0.8, label, true, 'center');
      canvas.label(index + 1, origin.x - cell, origin.y + cell * index + cell * 0.2, cell - 4, cell * 0.8, label, true, 'right');
    }
    const inset = Math.round(cell * 0.16);
    for (const ship of own) {
      for (const spot of cells(ship)) {
        canvas.fill(origin.x + cell * spot.column + inset, origin.y + cell * spot.row + inset, cell - inset * 2, cell - inset * 2, 0);
      }
    }
    canvas.space(10);
  }

  board(russian ? 'Мой флот' : 'My fleet', ships);
  board(russian ? 'Поле противника' : 'Enemy waters', []);
  canvas.text((russian ? 'Флот: ' : 'Fleet: ') + fleet.map(([length, count]) => count + '×' + '■'.repeat(length)).join('  '), sapphire.type.least);
  canvas.text(russian ? 'Корабли не касаются друг друга.' : 'Ships don\'t touch each other.', sapphire.type.least);

  return {
    subtitle: size + '×' + size,
    rule: russian ? 'По очереди называйте клетку: «Б4». Мимо — точка, попал — крестик.' : 'Take turns naming a cell: “B4”. A miss is a dot, a hit a cross.',
    usesSeed: ships.length > 0,
    field: canvas.done(),
    data: { size, fleet, ships },
  };
}
