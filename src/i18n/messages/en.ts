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
