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

  'clue.seasonUsual': 'Зазвичай тут у цю пору року',
  'clue.seasonRare': 'Рідко буває тут у цю пору року, тож менш імовірно',
  'clue.songBand': 'Спів між {lowKhz} і {highKhz} кГц',

  'home.backup': 'Резервна копія',

  'find.unknown': 'Ще не певно',
  'find.how.bird': 'почуто',
  'find.how.plant': 'фото',
  'find.how.track': 'сліди',

  'install.note': 'Додайте Стежку на головний екран, щоб телефон зберіг цей щоденник.',
  'install.ios': 'У Safari натисніть «Поділитися», а тоді «На початковий екран».',
  'install.button': 'Встановити',
  'install.dismiss': 'Не зараз',

  'backup.title': 'Збережіть свій щоденник',
  'backup.intro':
    'Ваш щоденник зберігається лише на цьому телефоні. Файл резервної копії — єдина копія деінде: зберігайте його час від часу в надійному місці.',
  'backup.count':
    '{count, plural, one {# знахідка в цьому щоденнику} few {# знахідки в цьому щоденнику} many {# знахідок у цьому щоденнику} other {# знахідки в цьому щоденнику}}',
  'backup.persisted': 'Браузер пообіцяв зберігати щоденник.',
  'backup.notPersisted': 'Браузер може стерти щоденник, коли забракне місця.',
  'backup.persist': 'Попросити зберегти',
  'backup.export': 'Зберегти файл копії',
  'backup.import': 'Відновити з файлу копії',
  'backup.imported':
    '{count, plural, one {Відновлено # знахідку.} few {Відновлено # знахідки.} many {Відновлено # знахідок.} other {Відновлено # знахідки.}}',
  'backup.kept':
    '{count, plural, one {# знахідка вже була тут і лишилася без змін.} few {# знахідки вже були тут і лишилися без змін.} many {# знахідок уже були тут і лишилися без змін.} other {# знахідки вже були тут і лишилися без змін.}}',
  'backup.storageFailed':
    'Браузер не зміг зберегти щоденник (у приватному режимі це неможливо). Нічого не змінено.',
  'backup.notANotebook': 'Це не файл копії Стежки або він пошкоджений. Нічого не змінено.',

  'home.credits': 'Подяки',
  'credits.title': 'Подяки',
  'credits.intro':
    'Стежка спирається на чужу працю. Усі назви, карти сезонів і малюнки в ній — звідси.',
  'credits.pack': 'Набір видів {version}',
  'credits.packSummary':
    '{birds, plural, one {# птах} few {# птахи} many {# птахів} other {# птаха}}, {mammals, plural, one {# ссавець} few {# ссавці} many {# ссавців} other {# ссавця}} і {trees, plural, one {# дерево} few {# дерева} many {# дерев} other {# дерева}}: {region}.',
  'credits.app': 'У застосунку',
  'credits.licence': 'Ліцензія: {licence}',
  'specimen.sketches': 'Ескізи',

  'language.label': 'Мова',
  'language.en': 'English',
  'language.uk': 'Українська',

  'count.species': '{count, plural, one {# вид} few {# види} many {# видів} other {# виду}}',
  'count.finds':
    '{count, plural, one {# знахідка} few {# знахідки} many {# знахідок} other {# знахідки}}',

  'update.ready': 'Нова версія Стежки готова.',
  'update.reload': 'Оновити',
};
