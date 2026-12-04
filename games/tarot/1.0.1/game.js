// Tarot: cards drawn from the number — a spread of one to ten — printed as the Rider–Waite–Smith line drawings, with a
// reading under them when the model has written one. The cards are told first; the reading comes in a second call.
function level(input, random) {
  const russian = input.language === 'ru';
  const said = input.variant || '';
  const has = (words) => words.some((word) => said.includes(word));
  const asked = said.split(/[^0-9]+/).filter((part) => part.length > 0).map(Number)[0];
  const count = Math.min(Math.max(asked || 3, 1), 10);
  const majorOnly = has(['major', 'старш']);
  const upright = has(['upright', 'без переверн', 'прям']);
  const cardsOnly = has(['cards only', 'only cards', 'только карт', 'без объясн', 'без толков', 'без расшифров']);

  const major = {
    en: ['The Fool', 'The Magician', 'The High Priestess', 'The Empress', 'The Emperor', 'The Hierophant', 'The Lovers', 'The Chariot', 'Strength',
      'The Hermit', 'Wheel of Fortune', 'Justice', 'The Hanged Man', 'Death', 'Temperance', 'The Devil', 'The Tower', 'The Star', 'The Moon', 'The Sun',
      'Judgement', 'The World'],
    ru: ['Шут', 'Маг', 'Верховная Жрица', 'Императрица', 'Император', 'Иерофант', 'Влюблённые', 'Колесница', 'Сила', 'Отшельник', 'Колесо Фортуны',
      'Справедливость', 'Повешенный', 'Смерть', 'Умеренность', 'Дьявол', 'Башня', 'Звезда', 'Луна', 'Солнце', 'Суд', 'Мир'],
  };
  const ranks = {
    en: ['Ace', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Page', 'Knight', 'Queen', 'King'],
    ru: ['Туз', 'Двойка', 'Тройка', 'Четвёрка', 'Пятёрка', 'Шестёрка', 'Семёрка', 'Восьмёрка', 'Девятка', 'Десятка', 'Паж', 'Рыцарь', 'Королева', 'Король'],
  };
  const suits = { en: ['Wands', 'Cups', 'Swords', 'Pentacles'], ru: ['Жезлов', 'Кубков', 'Мечей', 'Пентаклей'] };
  // 0–21 the Major Arcana; then Wands, Cups, Swords, Pentacles, ace to king.
  function name(index, language) {
    if (index < 22) return major[language][index];
    const suit = Math.floor((index - 22) / 14), rank = (index - 22) % 14;
    return language === 'ru' ? ranks.ru[rank] + ' ' + suits.ru[suit] : ranks.en[rank] + ' of ' + suits.en[suit];
  }

  const deck = random.shuffle(Array.from({ length: majorOnly ? 22 : 78 }, (_, index) => index));
  const cards = deck.slice(0, count).map((index) => ({ index, reversed: !upright && random.below(3) === 0 }));
  const told = (language) => cards.map((card, at) => (at + 1) + '. ' + name(card.index, language)
    + (card.reversed ? (language === 'ru' ? ' (перевёрнутая)' : ' (reversed)') : '')).join('; ');

  const reading = String(input.text || '').trim();
  if (!reading && !cardsOnly) {
    // Nothing is printed yet: the cards are told, and the reading is asked for.
    throw new Error('next: Nothing is printed yet — this was the draw. Cards for number ' + input.seed + ': ' + told('en') + '. Do not answer the user yet. '
      + 'Write a reading of exactly these cards in the user\'s language (plain text, under 1200 characters, as entertainment: no predictions about health, '
      + 'money or death), then call print_game again with preset tarot, seed ' + input.seed + ', the same variant and action, and text: the reading. '
      + '(For the cards alone, add "cards only" to the variant.)');
  }

  const paper = input.paper;
  const canvas = sapphire.canvas(paper);
  // As large as the paper lets a card be — smaller when there are many, so the sheet stays one a printer takes.
  const room = (4600 - (reading ? 1000 : 0)) / count - 70;
  const width = Math.max(120, Math.min(Math.floor(paper.content), Math.round(300 * paper.scale), Math.floor(room * 352 / 597)));
  const height = Math.round(width * 597 / 352);
  const left = paper.margin + Math.floor((paper.content - width) / 2);
  const language = russian ? 'ru' : 'en';
  cards.forEach((card, at) => {
    canvas.image('tarot-rws', card.index, left, canvas.y, width, height, { turn: card.reversed ? 180 : 0 });
    canvas.space(height + 6);
    canvas.text((at + 1) + '. ' + name(card.index, language) + (card.reversed ? (russian ? ' (перевёрнутая)' : ' (reversed)') : ''), sapphire.type.small,
      { bold: true, align: 'center' });
    canvas.space(14);
  });
  if (reading) {
    canvas.text(russian ? 'Толкование' : 'Reading', sapphire.type.base, { bold: true });
    canvas.space(4);
    canvas.text(reading, sapphire.type.small);
    canvas.space(8);
  }

  return {
    subtitle: russian ? 'карт: ' + count : count + (count === 1 ? ' card' : ' cards'),
    rule: russian ? 'Для развлечения, не предсказание.' : 'For fun, not a forecast.',
    note: 'the cards: ' + told('en'),
    field: canvas.done(),
    data: { cards, count, majorOnly, upright, reading },
  };
}
