import type { Habitat, Sketch } from '../../src/pack/schema.ts';

/**
 * Mammals whose tracks and signs Tracks will read. Presence comes from the geomodel, names
 * from BirdNET's taxonomy; `names` picks from Wikidata where the taxonomy has none.
 */
export interface MammalCuration {
  sketch: Sketch;
  habitats: Habitat[];
  names?: { en: string; uk: string };
}

const m = (sketch: Sketch, ...habitats: Habitat[]): MammalCuration => ({ sketch, habitats });
const named = (entry: MammalCuration, en: string, uk: string): MammalCuration => ({
  ...entry,
  names: { en, uk },
});

export const MAMMALS: Record<string, MammalCuration> = {
  'Vulpes vulpes': m('canid', 'forest', 'farmland', 'park', 'town'),
  // Dogs leave most prints in a city park: the main look-alike for a fox
  'Canis familiaris': m('canid', 'park', 'town', 'forest'),
  'Canis lupus': m('canid', 'forest'),
  'Nyctereutes procyonoides': m('canid', 'forest', 'wetland', 'water'),
  'Procyon lotor': m('mustelid', 'water', 'forest', 'town'),
  'Felis catus': m('felid', 'town', 'park', 'farmland'),
  'Lynx lynx': m('felid', 'forest'),
  'Capreolus capreolus': m('deer', 'forest', 'farmland', 'meadow'),
  'Cervus elaphus': m('deer', 'forest'),
  'Dama dama': m('deer', 'forest', 'park'),
  'Alces alces': m('deer', 'wetland', 'forest'),
  'Sus scrofa': m('boar', 'forest', 'farmland', 'park'),
  'Lepus europaeus': named(m('hare', 'farmland', 'meadow'), 'Brown Hare', 'Заєць сірий'),
  'Oryctolagus cuniculus': m('hare', 'park', 'meadow'),
  'Sciurus vulgaris': m('squirrel', 'forest', 'park', 'town'),
  'Meles meles': m('mustelid', 'forest', 'farmland'),
  'Martes martes': m('mustelid', 'forest'),
  'Martes foina': m('mustelid', 'town', 'farmland', 'park'),
  'Mustela putorius': named(
    m('mustelid', 'wetland', 'farmland', 'forest'),
    'European Polecat',
    'Тхір лісовий',
  ),
  'Mustela nivalis': named(m('mustelid', 'meadow', 'farmland'), 'Least Weasel', 'Ласиця мала'),
  'Mustela erminea': named(m('mustelid', 'meadow', 'wetland'), 'Stoat', 'Горностай'),
  'Neogale vison': m('mustelid', 'water', 'wetland'),
  'Lutra lutra': m('mustelid', 'water'),
  'Castor fiber': m('beaver', 'water', 'wetland'),
  'Erinaceus roumanicus': m('hedgehog', 'park', 'town', 'forest'),
  'Rattus norvegicus': m('rodent', 'town', 'water'),
};
