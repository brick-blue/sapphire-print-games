// The Pythagorean square (psychomatrix): a 3×3 table of how often each digit 1–9 occurs in a date of birth and its
// four working numbers, with a one-line reading of every cell. The date comes in the variant: "15.03.1990".
function level(input) {
  const russian = input.language === 'ru';
  const date = birthDate(input.variant || '');
  if (!date) {
    throw new Error('a Pythagorean square needs a date of birth: give it in `variant`, like "15.03.1990" — ask the user for theirs if they did not say it');
  }
  const written = [String(date.day).padStart(2, '0'), String(date.month).padStart(2, '0'), String(date.year).padStart(4, '0')].join('.');
  const digitsOf = (value) => Array.from(String(value)).filter((sign) => sign >= '0' && sign <= '9').map(Number);
  const digitSum = (value) => digitsOf(value).reduce((sum, digit) => sum + digit, 0);
  const single = (value) => (value < 10 ? value : single(digitSum(value)));

  const first = digitSum(written);
  const second = single(first);
  // Twice the day's first digit is taken away; a day below ten has no leading zero to take.
  const third = Math.max(0, first - 2 * digitsOf(date.day)[0]);
  const fourth = single(third);
  const numbers = [first, second, third, fourth];

  // Zeros belong to no cell.
  const counts = Array(9).fill(0);
  for (const digit of digitsOf(written + numbers.join(''))) if (digit > 0) counts[digit - 1] += 1;

  const names = russian
    ? ['Характер', 'Энергия', 'Интерес', 'Бодрость', 'Логика', 'Труд', 'Удача', 'Долг', 'Память']
    : ['Character', 'Energy', 'Interest', 'Vigour', 'Logic', 'Labour', 'Luck', 'Duty', 'Memory'];
  const strengths = russian
    ? ['—', 'слабо', 'умеренно', 'в норме', 'сильно', 'очень сильно']
    : ['—', 'weak', 'moderate', 'normal', 'strong', 'very strong'];

  const paper = input.paper, type = sapphire.type;
  const field = sapphire.canvas(paper);
  field.text(written, type.heading, { bold: true, align: 'center' });
  field.text((russian ? 'Рабочие числа: ' : 'Working numbers: ') + numbers.join(', '), type.small, { align: 'center' });
  field.space(Math.round(10 * paper.scale));

  const cell = Math.floor(paper.content / 3);
  const table = field.grid(3, 3, cell);
  const nameSize = Math.round(type.least * paper.scale);
  counts.forEach((count, index) => {
    const x = table.x + (index % 3) * cell, y = table.y + Math.floor(index / 3) * cell;
    const digits = count ? String(index + 1).repeat(count) : '—';
    // A long run of one digit is set smaller, to stay in its cell.
    const size = Math.max(type.least, Math.min(Math.round(cell * 0.36), Math.floor((cell - 12) / (digits.length * 0.62))));
    field.label(digits, x, y + Math.round(cell * 0.1), cell, Math.round(cell * 0.52), size, true);
    field.label(names[index], x, y + Math.round(cell * 0.64), cell, Math.round(cell * 0.26), nameSize);
  });

  field.space(Math.round(14 * paper.scale));
  counts.forEach((count, index) => {
    field.text((index + 1) + '. ' + names[index] + ': ' + strengths[Math.min(count, 5)], type.small);
  });
  field.space(6);

  return {
    subtitle: written,
    rule: russian ? 'Для развлечения: нумерология — не наука и не прогноз.' : 'For fun: numerology is neither science nor forecast.',
    field: field.done(),
    data: { day: date.day, month: date.month, year: date.year, numbers, cells: counts },
  };

  // The date in words a model typed: "15.03.1990", "1990-03-15", "15/3/1990", "15 марта 1990", "march 15 1990".
  // Nothing when there is none or the calendar has no such day.
  function birthDate(text) {
    const between = '\\s*[./-]\\s*';
    const yearFirst = text.match(new RegExp('(?:^|\\D)(\\d{4})' + between + '(\\d{1,2})' + between + '(\\d{1,2})(?:\\D|$)'));
    if (yearFirst) return real(Number(yearFirst[3]), Number(yearFirst[2]), Number(yearFirst[1]));
    const dayFirst = text.match(new RegExp('(?:^|\\D)(\\d{1,2})' + between + '(\\d{1,2})' + between + '(\\d{4})(?:\\D|$)'));
    if (dayFirst) {
      const [one, two, year] = dayFirst.slice(1).map(Number);
      // "3/15/1990" can only be the month first.
      return two > 12 && one <= 12 ? real(two, one, year) : real(one, two, year);
    }
    const months = ['янв jan', 'фев feb', 'мар mar', 'апр apr', 'май мая мае may', 'июн jun', 'июл jul', 'авг aug', 'сен sep', 'окт oct', 'ноя nov', 'дек dec'];
    const words = text.match(/[a-zа-яё]+/g) || [];
    const month = months.findIndex((starts) => starts.split(' ').some((start) => words.some((word) => word.startsWith(start)))) + 1;
    const figures = text.match(/\d+/g) || [];
    const year = figures.find((figure) => figure.length === 4), day = figures.find((figure) => figure.length <= 2);
    return month && year && day ? real(Number(day), month, Number(year)) : null;
  }

  function real(day, month, year) {
    if (year < 1 || month < 1 || month > 12 || day < 1) return null;
    const leap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
    const days = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1];
    return day <= days ? { day, month, year } : null;
  }
}
