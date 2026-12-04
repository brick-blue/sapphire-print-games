// The spread's promises: as many cards as asked for, none twice, all from the deck asked for; no reversed card when
// they were ruled out; and nothing printed before there's a reading (unless only the cards were asked for).
module.exports = {
  variants: ['cards only', '5 карт, cards only', '1 карта major cards only', '10 cards upright cards only', '3 карты'],
  text: 'Прошлое, настоящее и будущее складываются в один рассказ: то, что было трудным, уже позади, а впереди спокойный отрезок.',
  promise(data, input) {
    const wanted = Number((input.variant.match(/\d+/) || ['3'])[0]);
    if (data.count !== Math.min(Math.max(wanted, 1), 10) || data.cards.length !== data.count) return `${data.cards.length} cards for “${input.variant}”`;
    const indices = data.cards.map((card) => card.index);
    if (new Set(indices).size !== indices.length) return 'a card drawn twice';
    const deck = input.variant.includes('major') ? 22 : 78;
    if (indices.some((index) => !Number.isInteger(index) || index < 0 || index >= deck)) return 'a card that isn\'t in the deck';
    if (input.variant.includes('upright') && data.cards.some((card) => card.reversed)) return 'a reversed card in an upright spread';
    if (data.reading !== input.text.trim()) return 'the reading isn\'t the one given';
    return null;
  },
};
