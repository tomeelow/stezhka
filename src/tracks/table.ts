import raw from '../../data/tracks/tracks.json';
import { trackTable } from './schema';

/** The cited table of prints, checked against its schema once at startup. */
export const TRACK_TABLE = trackTable.parse(raw);

/** Recorded with every find, beside the pack version, so a find can be re-scored */
export const TRACKS_IDENTIFIER = `tracks-key-1+table-${String(TRACK_TABLE.edition)}`;
