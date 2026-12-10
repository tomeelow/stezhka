/**
 * Species whose locations are coarsened on every share or upload: nests, dens, setts,
 * lodges and rare breeders. Agreed 2026-12-09; spring breeders added 2026-12-10. Only the user's own backup keeps them exact.
 * A test pins this list, so shrinking it is a deliberate change.
 */
export const SENSITIVE = [
  'Haliaeetus albicilla',
  'Astur gentilis',
  'Falco peregrinus',
  'Milvus milvus',
  'Circus cyaneus',
  'Strix aluco',
  'Asio otus',
  'Grus grus',
  'Dryocopus martius',
  'Alcedo atthis',
  'Cinclus cinclus',
  'Gavia arctica',
  // Spring breeders, agreed 2026-12-10: rare or persecuted nesters, ground nesters lost
  // to mowing or trampling, and colonies that photographers crowd
  'Ciconia nigra',
  'Clanga pomarina',
  'Pandion haliaetus',
  'Milvus migrans',
  'Pernis apivorus',
  'Circus pygargus',
  'Crex crex',
  'Botaurus stellaris',
  'Nycticorax nycticorax',
  'Limosa limosa',
  'Numenius arquata',
  'Sternula albifrons',
  'Merops apiaster',
  'Upupa epops',
  'Canis lupus',
  'Lynx lynx',
  'Lutra lutra',
  'Meles meles',
  'Castor fiber',
] as const;
