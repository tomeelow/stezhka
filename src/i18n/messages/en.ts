/** The source catalogue: every other language must have exactly these keys (checked by the compiler). */
export const en = {
  'app.name': 'Stezhka',
  'app.tagline': 'A pocket naturalist’s notebook',

  'home.title': 'Field notebook',
  'home.senses': 'Ways to discover',
  'home.recent': 'Recent finds',
  'home.empty': 'Nothing here yet. Your first find will be written on this page.',
  'home.collectionCount':
    '{count, plural, one {# species found} other {# species found}} around Warsaw',

  'sense.listen': 'Listen',
  'sense.listen.hint': 'Birds, frogs and insects by their sound',
  'sense.snap': 'Snap',
  'sense.snap.hint': 'Trees, bark, leaves and flowers',
  'sense.tracks': 'Tracks',
  'sense.tracks.hint': 'Footprints, feathers and other signs',
  'sense.comingSoon': 'Coming soon',

  'nav.main': 'Main',
  'nav.notebook': 'Notebook',
  'nav.collection': 'Collection',
  'nav.map': 'Map',

  'nav.back': 'Back to the notebook',
  'nav.specimen': 'Type specimen',
  'nav.spikes': 'Phase 0 spikes',

  'specimen.title': 'Type specimen',
  'specimen.intro':
    'Headings are set in print, body text in a plain face, and notes by hand. Everything important also exists in print.',
  'specimen.heading2': 'Birds of the city park',
  'specimen.heading3': 'How to recognise it',
  'specimen.body':
    'The great tit is the largest tit in Europe: a black head with white cheeks, and a black stripe down a yellow breast.',
  'specimen.pangram': 'The quick brown fox jumps over the lazy dog.',
  'specimen.note': 'two birds answering each other near the pond',
  'specimen.colours': 'Discovery colours',
  'specimen.drawn': 'Drawn elements',
  'specimen.icons': 'Icons',
  'specimen.button': 'A drawn button',
  'specimen.notYet': 'Not found yet',
  'kind.bird': 'Birds and sound',
  'kind.plant': 'Plants and trees',
  'kind.track': 'Tracks and animals',

  'clue.seasonUsual': 'Usually here at this time of year',
  'clue.seasonRare': 'Seldom here at this time of year, so less likely',
  'clue.songBand': 'Song between {lowKhz} and {highKhz} kHz',

  'home.backup': 'Backup',

  'find.unknown': 'Not sure yet',
  'find.how.bird': 'heard',
  'find.how.plant': 'photo',
  'find.how.track': 'tracks',

  'install.note': 'Add Stezhka to your home screen, so your phone keeps this notebook safe.',
  'install.ios': 'In Safari, tap Share, then “Add to Home Screen”.',
  'install.button': 'Install',
  'install.dismiss': 'Not now',

  'backup.title': 'Keep your notebook safe',
  'backup.intro':
    'Your notebook lives only on this phone. A backup file is the only copy anywhere else: save one now and then, somewhere you trust.',
  'backup.count': '{count, plural, one {# find in this notebook} other {# finds in this notebook}}',
  'backup.persisted': 'This browser has promised to keep the notebook.',
  'backup.notPersisted': 'This browser may clear the notebook when space runs low.',
  'backup.persist': 'Ask to keep it',
  'backup.export': 'Save a backup file',
  'backup.import': 'Restore from a backup file',
  'backup.imported': '{count, plural, one {Restored # find.} other {Restored # finds.}}',
  'backup.kept':
    '{count, plural, one {# find was already here and was kept as it is.} other {# finds were already here and were kept as they are.}}',
  'backup.storageFailed':
    'This browser couldn’t store the notebook (in private browsing it can’t). Nothing was changed.',
  'backup.notANotebook': 'That file isn’t a Stezhka backup, or it is damaged. Nothing was changed.',

  'home.credits': 'Credits',
  'credits.title': 'Credits',
  'credits.intro':
    'Stezhka stands on other people’s work. Every name, map of the seasons and drawing it uses comes from here.',
  'credits.pack': 'Species pack {version}',
  'credits.packSummary':
    '{birds, plural, one {# bird} other {# birds}}, {mammals, plural, one {# mammal} other {# mammals}} and {trees, plural, one {# tree} other {# trees}} of {region}.',
  'credits.app': 'In the app',
  'credits.licence': 'Licence: {licence}',
  'specimen.sketches': 'Sketches',

  'language.label': 'Language',
  'language.en': 'English',
  'language.uk': 'Українська',

  'count.species': '{count, plural, one {# species} other {# species}}',
  'count.finds': '{count, plural, one {# find} other {# finds}}',

  'update.ready': 'A new version of Stezhka is ready.',
  'update.reload': 'Reload',
} as const;

export type MessageKey = keyof typeof en;
export type Catalogue = Record<MessageKey, string>;
