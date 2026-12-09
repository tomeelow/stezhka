/** The region the species pack covers, and how its bird list is chosen. */

export const REGION = {
  name: { en: 'Warsaw and central Poland', uk: 'Варшава й центральна Польща' },
  /** Warsaw, Kampinos forest, Łódź, the Mińsk Mazowiecki plain and the Narew valley */
  points: [
    { lat: 52.23, lon: 21.01 },
    { lat: 52.33, lon: 20.65 },
    { lat: 51.76, lon: 19.46 },
    { lat: 52.05, lon: 21.55 },
    { lat: 52.5, lon: 21.3 },
  ],
} as const;

/** BirdNET weeks (1–48) of the winter season: December to February. */
export const WINTER_WEEKS = [45, 46, 47, 48, 1, 2, 3, 4, 5, 6, 7, 8] as const;

/**
 * A bird joins the winter pack when the geomodel's mean score over the winter weeks, at
 * the best of the region's points, reaches this. 0.2 keeps regular winter visitors (Redwing,
 * Snow Bunting) and leaves out vagrants.
 */
export const WINTER_BIRD_THRESHOLD = 0.2;
