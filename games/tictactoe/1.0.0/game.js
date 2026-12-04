// Tic-tac-toe: a field to play on — classic, 4×4, ultimate, or Order and Chaos.
function level(input) {
  const russian = input.language === 'ru';
  const said = input.variant || '';
  const has = (words) => words.some((word) => said.includes(word));
  let variant;
  if (has(['ultimate', 'ультимат', 'супер', 'больш', '9'])) variant = 'ultimate';
  else if (has(['order', 'chaos', 'порядок', 'хаос', '6'])) variant = 'order';
  else if (has(['4'])) variant = 'four';
  else if (has(['classic', 'классич', 'обычн', '3'])) variant = 'classic';
  else variant = { easy: 'classic', medium: 'four', hard: 'ultimate' }[input.difficulty] || 'four';

  const paper = input.paper;
  const field = sapphire.canvas(paper);
  if (variant === 'classic') {
    // The classic field has no frame: only the lines between the cells.
    field.grid(3, 3, Math.min(Math.floor(paper.content / 3), 100 * paper.scale), { frame: false });
  } else if (variant === 'four') {
    field.grid(4, 4, Math.min(Math.floor(paper.content / 4), 84 * paper.scale));
  } else if (variant === 'order') {
    field.grid(6, 6, Math.floor(paper.content / 6));
  } else {
    field.grid(9, 9, Math.floor(paper.content / 9), { thickEvery: 3 });
  }
  field.space(8);

  const words = {
    classic: { subtitle: '3×3', ru: 'Три в ряд — победа.', en: 'Three in a row wins.' },
    four: { subtitle: '4×4', ru: 'Четыре в ряд — победа.', en: 'Four in a row wins.' },
    ultimate: {
      subtitle: '9 × 3×3', titleRu: 'Ультимативные крестики-нолики', titleEn: 'Ultimate tic-tac-toe',
      ru: 'Клетка, куда вы походили, указывает малое поле для хода соперника. Три малых поля в ряд — победа.',
      en: 'The cell you play sends your opponent to that small board. Three small boards in a row win.',
    },
    order: {
      subtitle: '6×6', titleRu: 'Порядок и хаос', titleEn: 'Order and Chaos',
      ru: 'Оба ставят и X, и O. Порядок собирает пять одинаковых в ряд, Хаос мешает.',
      en: 'Both place X or O. Order makes five alike in a row; Chaos prevents it.',
    },
  }[variant];
  return {
    title: russian ? words.titleRu : words.titleEn,
    subtitle: words.subtitle,
    rule: russian ? words.ru : words.en,
    field: field.done(),
    data: { variant },
  };
}
