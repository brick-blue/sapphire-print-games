// Sums for a school grade (the variant: "3 класс"), to work out on paper.
function level(input, random) {
  const russian = input.language === 'ru';
  const numbers = (input.variant || '').split(/[^0-9]+/).filter((part) => part.length > 0).map(Number);
  const grade = numbers.length ? Math.min(Math.max(numbers[0], 1), 6) : 2;
  const hard = input.difficulty === 'hard', easy = input.difficulty === 'easy';
  const top = grade === 1 ? (easy ? 10 : 20) : (grade >= 4 && hard ? 150 : 100);
  const factor = grade <= 3 ? 10 : 12;
  const signs = ['+', '−'];
  if ((grade >= 3 && !easy) || (grade === 2 && hard) || grade >= 4) signs.push('×');
  if ((grade >= 3 && !easy) || grade >= 4) signs.push('÷');

  const count = 12;
  const examples = [];
  for (let tries = 0; examples.length < count && tries < count * 40; tries += 1) {
    const sign = signs[random.below(signs.length)];
    let example;
    if (sign === '+') {
      const sum = 2 + random.below(top - 1), first = 1 + random.below(sum - 1);
      example = { text: first + ' + ' + (sum - first), answer: sum };
    } else if (sign === '−') {
      const first = 2 + random.below(top - 1), second = 1 + random.below(first - 1);
      example = { text: first + ' − ' + second, answer: first - second };
    } else if (sign === '×') {
      const first = 2 + random.below(factor - 1), second = 2 + random.below(factor - 1);
      example = { text: first + ' × ' + second, answer: first * second };
    } else {
      const second = 2 + random.below(factor - 1), answer = 2 + random.below(factor - 1);
      example = { text: (second * answer) + ' ÷ ' + second, answer };
    }
    // The hard ones from the third grade: a second step, added or taken away.
    if (hard && grade >= 3 && random.below(2) === 0) {
      const more = 1 + random.below(20);
      if (random.below(2) === 0 || example.answer <= more) example = { text: example.text + ' + ' + more, answer: example.answer + more };
      else example = { text: example.text + ' − ' + more, answer: example.answer - more };
    }
    if (!examples.some((other) => other.text === example.text)) examples.push(example);
  }

  const paper = input.paper;
  const field = sapphire.canvas(paper);
  // Two columns; a long example takes its line alone.
  const size = Math.round(sapphire.type.base * paper.scale), line = Math.round(size * 1.7);
  const half = Math.floor(paper.content / 2);
  const wide = examples.some((example) => example.text.length > 9);
  examples.forEach((example, index) => {
    const column = wide ? 0 : index % 2;
    const x = paper.margin + column * half;
    const width = wide ? paper.content : half - 8;
    const y = field.y + (wide ? index : Math.floor(index / 2)) * line;
    field.label(example.text + ' =', x, y, width * 0.68, line, size, false, 'left');
    field.line(x + width * 0.7, y + line - 8, x + width - 4, y + line - 8, paper.thin);
  });
  field.space((wide ? examples.length : Math.ceil(examples.length / 2)) * line + 8);

  const answer = sapphire.canvas(paper);
  answer.text(examples.map((example, index) => (index + 1) + ') ' + example.answer).join('   '), sapphire.type.small);
  answer.space(6);

  return {
    subtitle: russian ? grade + ' класс' : 'grade ' + grade,
    field: field.done(),
    answer: answer.done(),
    data: { grade, examples },
  };
}
