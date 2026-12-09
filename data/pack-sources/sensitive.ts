/**
 * Species whose locations are coarsened on every share or upload: nests, dens, setts,
 * lodges and rare breeders. Agreed 2026-12-09. Only the user's own backup keeps them exact.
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
  'Canis lupus',
  'Lynx lynx',
  'Lutra lutra',
  'Meles meles',
  'Castor fiber',
] as const;
