// Find the animal: one animal is shown at the top; the grid below is full of animals, and it's among them several
// times. How many? (Icons: OpenMoji.)
function level(input, random) {
  const russian = input.language === 'ru';
  const [columns, rows, least, most] = { easy: [4, 5, 3, 5], medium: [5, 7, 4, 7], hard: [6, 9, 5, 9] }[input.difficulty] || [5, 7, 4, 7];
  // Animals whose outlines tell apart at a glance — and, on the hard sheet, a few that don't.
  const animals = ['🐶', '🐱', '🐭', '🐹', '🐰', '🦊', '🐻', '🐼', '🐨', '🐯', '🦁', '🐮', '🐷', '🐸', '🐵', '🐔', '🐧', '🐦', '🦆', '🦉', '🐴', '🦄', '🐝',
    '🐛', '🦋', '🐌', '🐞', '🐢', '🐍', '🐙', '🦀', '🐟', '🐬', '🐳', '🐘', '🦒', '🦓', '🐪', '🐑', '🐐', '🦌', '🦔', '🦇'].map(sapphire.emoji);

  const order = random.shuffle(animals);
  const target = order[0];
  // Fewer kinds make the easy sheet calm; many make the hard one busy.
  const others = order.slice(1, 1 + { easy: 6, medium: 12, hard: 24 }[input.difficulty || 'medium']);
  const count = least + random.below(most - least + 1);
  const total = columns * rows;
  const cells = random.shuffle(Array.from({ length: total }, (_, index) => (index < count ? target : random.pick(others))));

  const paper = input.paper;
  function draw(canvas, cell, marked) {
    const left = paper.margin + Math.floor((paper.content - cell * columns) / 2);
    const top = canvas.y;
    const inset = Math.round(cell * 0.06);
    cells.forEach((animal, index) => {
      const x = left + cell * (index % columns), y = top + cell * Math.floor(index / columns);
      canvas.image('openmoji-black', animal, x + inset, y + inset, cell - inset * 2, cell - inset * 2);
      if (marked && animal === target) {
        canvas.line(x + 2, y + 2, x + cell - 2, y + 2, paper.thick);
        canvas.line(x + 2, y + cell - 2, x + cell - 2, y + cell - 2, paper.thick);
        canvas.line(x + 2, y + 2, x + 2, y + cell - 2, paper.thick);
        canvas.line(x + cell - 2, y + 2, x + cell - 2, y + cell - 2, paper.thick);
      }
    });
    canvas.space(cell * rows + 8);
  }

  const field = sapphire.canvas(paper);
  const big = Math.round(Math.min(150 * paper.scale, paper.content / 2));
  field.image('openmoji-black', target, paper.margin + Math.floor((paper.content - big) / 2), field.y, big, big);
  field.space(big + 4);
  field.text(russian ? 'Сколько раз встречается?  ____' : 'How many times?  ____', sapphire.type.base, { bold: true, align: 'center' });
  field.space(10);
  draw(field, Math.floor(paper.content / columns), false);

  const answer = sapphire.canvas(paper);
  answer.text((russian ? 'Ответ: ' : 'Answer: ') + count, sapphire.type.base, { bold: true, align: 'center' });
  answer.space(6);
  draw(answer, Math.floor((paper.content / columns) * 0.6), true);

  return {
    subtitle: columns + '×' + rows,
    rule: russian ? 'Найдите на листе все такие же картинки, как сверху.' : 'Find every picture like the one at the top.',
    field: field.done(),
    answer: answer.done(),
    data: { columns, rows, target, cells, count },
  };
}
