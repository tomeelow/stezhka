import { DIARY_GRID_DEG } from '../config/place';

/** The centre of the grid cell a place falls in: what the diary shows of an unnamed place. */
export function coarsePlace(place: { lat: number; lon: number }): { lat: number; lon: number } {
  const snap = (x: number) =>
    Math.round((Math.floor(x / DIARY_GRID_DEG) + 0.5) * DIARY_GRID_DEG * 1e6) / 1e6;
  return { lat: snap(place.lat), lon: snap(place.lon) };
}
