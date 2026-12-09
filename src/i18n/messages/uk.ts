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
  'sense.snap': 'Фото',
  'sense.snap.hint': 'Дерева, кора, листя й квіти',
  'sense.tracks': 'Сліди',
  'sense.tracks.hint': 'Відбитки лап, пір’я та інші знаки',
  'sense.comingSoon': 'Незабаром',

  'nav.main': 'Головне',
  'nav.notebook': 'Щоденник',
  'nav.collection': 'Колекція',
  'nav.map': 'Мапа',

  'nav.back': 'Назад до щоденника',
  'nav.specimen': 'Зразок шрифтів',
  'nav.spikes': 'Перевірки фази 0',

  'specimen.title': 'Зразок шрифтів',
  'specimen.intro':
    'Заголовки набрано друкованим шрифтом, основний текст — простим, а нотатки — рукописним. Усе важливе є й у друкованому вигляді.',
  'specimen.heading2': 'Птахи міського парку',
  'specimen.heading3': 'Як розпізнати',
  'specimen.body':
    'Велика синиця — найбільша синиця Європи: чорна голова з білими щоками й чорна смуга вздовж жовтих грудей.',
  'specimen.pangram': 'Чуєш їх, доцю, га? Кумедна ж ти, прощайся без ґольфів!',
  'specimen.note': 'дві пташки перегукуються біля ставка',
  'specimen.colours': 'Кольори знахідок',
  'specimen.drawn': 'Намальовані елементи',
  'specimen.icons': 'Значки',
  'specimen.button': 'Намальована кнопка',
  'specimen.notYet': 'Ще не знайдено',
  'kind.bird': 'Птахи й звуки',
  'kind.plant': 'Рослини й дерева',
  'kind.track': 'Сліди й тварини',

  'language.label': 'Мова',
  'language.en': 'English',
  'language.uk': 'Українська',

  'count.species': '{count, plural, one {# вид} few {# види} many {# видів} other {# виду}}',
  'count.finds':
    '{count, plural, one {# знахідка} few {# знахідки} many {# знахідок} other {# знахідки}}',

  'update.ready': 'Нова версія Стежки готова.',
  'update.reload': 'Оновити',
};
