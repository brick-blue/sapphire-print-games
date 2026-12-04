// The Pythagorean square's promises: the date is read right in every form it may be typed, and the working numbers
// and the nine cells are the ones worked out again here, in another way, from that date.
'use strict';

// Each form the checker tries, with the date a person reads in it.
const dates = {
  '15.03.1990': [15, 3, 1990],
  '1990-03-15': [15, 3, 1990],
  '15 марта 1990': [15, 3, 1990],
  'march 5 2001': [5, 3, 2001],
  'дата рождения 5.11.2001': [5, 11, 2001],
  '29.02.2000': [29, 2, 2000],
};

// Worked out by hand for 15.03.1990: 1+5+0+3+1+9+9+0 = 28; 2+8 = 10, 1+0 = 1; 28 − 2×1 = 26; 2+6 = 8.
const byHand = { numbers: [28, 1, 26, 8], cells: [3, 2, 1, 0, 1, 1, 0, 2, 2] };

function square([day, month, year]) {
  const two = (value) => (value < 10 ? '0' : '') + value;
  const written = two(day) + two(month) + String(year).padStart(4, '0');
  const sum = (text) => text.split('').reduce((total, sign) => total + parseInt(sign, 10), 0);
  const toOne = (value) => { while (value > 9) value = sum(String(value)); return value; };
  const first = sum(written);
  const third = Math.max(0, first - 2 * parseInt(String(day)[0], 10));
  const numbers = [first, toOne(first), third, toOne(third)];
  const all = written + numbers.join('');
  const cells = '123456789'.split('').map((digit) => all.split(digit).length - 1);
  return { numbers, cells };
}

const same = (one, other) => JSON.stringify(one) === JSON.stringify(other);

module.exports = {
  variants: Object.keys(dates),
  promise(data, input) {
    const date = dates[input.variant];
    if (!date) return `no date known for “${input.variant}”`;
    if (!data) return 'no data beside the drawing';
    if (!same([data.day, data.month, data.year], date)) return `read as ${data.day}.${data.month}.${data.year}, not ${date.join('.')}`;
    const wanted = square(date);
    if (same(date, [15, 3, 1990]) && !same(wanted, byHand)) return 'the check itself disagrees with the square worked out by hand';
    if (!same(data.numbers, wanted.numbers)) return `working numbers ${data.numbers}, not ${wanted.numbers}`;
    if (!same(data.cells, wanted.cells)) return `cells ${data.cells}, not ${wanted.cells}`;
    return null;
  },
};
