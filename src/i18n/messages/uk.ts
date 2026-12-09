import type { Catalogue } from './en';

// Ukrainian plurals need one, few and many: 1 вид, 2 види, 5 видів (and other for fractions).
export const uk: Catalogue = {
  'app.name': 'Стежка',
  'app.tagline': 'Кишеньковий щоденник натураліста',

  'home.title': 'Польовий щоденник',
  'home.senses': 'Як шукати',
  'home.recent': 'Останні знахідки',
  'home.empty': 'Тут поки порожньо. Ваша перша знахідка буде записана на цій сторінці.',
  'home.collectionCount':
    '{count, plural, one {Знайдено # вид} few {Знайдено # види} many {Знайдено # видів} other {Знайдено # виду}} довкола Варшави',

  'sense.listen': 'Слухати',
  'sense.listen.hint': 'Птахи, жаби й комахи за голосом',
  'sense.snap': 'Сфотографувати',
  'sense.snap.hint': 'Дерева, кора, листя й квіти',
  'sense.tracks': 'Сліди',
  'sense.tracks.hint': 'Відбитки лап, пір’я та інші знаки',
  'sense.comingSoon': 'Незабаром',

  'nav.main': 'Головне',
  'nav.notebook': 'Щоденник',
  'nav.collection': 'Колекція',
  'nav.map': 'Мапа',

  'language.label': 'Мова',
  'language.en': 'English',
  'language.uk': 'Українська',

  'count.species': '{count, plural, one {# вид} few {# види} many {# видів} other {# виду}}',
  'count.finds':
    '{count, plural, one {# знахідка} few {# знахідки} many {# знахідок} other {# знахідки}}',

  'update.ready': 'Нова версія Стежки готова.',
  'update.reload': 'Оновити',
};
