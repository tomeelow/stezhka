/** Tuning for Tracks: the coins that set the scale, and how the key weighs a print. */

/** Coins people carry around Warsaw, by their official diameters in mm */
export const COINS = {
  pln1: 23,
  pln2: 21.5,
  pln5: 24,
  gr50: 20.5,
  eur1: 23.25,
  eur2: 25.75,
} as const;
export type Coin = keyof typeof COINS;

export interface TracksConfig {
  /**
   * How far past a source's span a measurement still counts as at its edge, as a share of
   * the bound: soft snow widens a print, and sources quote one animal's foot.
   */
  edgeTolerance: number;
  /** A source's single figure ("around 5 cm") spans this share either side of it */
  about: number;
  /** The likelihood at the far side of the edge; inside the span it is 1 */
  edgeLikelihood: number;
  /** Beyond the edge: unlikely, never impossible (a misplaced tap, a smudged print) */
  outsideLikelihood: number;
  /**
   * The likelihood of a measurement or answer about a feature no source states for a
   * species: as likely as not, so an unstated feature neither helps nor rules it out.
   */
  unstated: number;
  /** A toe count among a species' occasional ones (dewclaws in deep snow) */
  sometimesToes: number;
  /** How often someone miscounts or misreads a feature: the likelihood of a misfit */
  misread: number;
  /** How likely claw marks are seen, for each way a source puts it */
  clawsSeen: { show: number; may: number; rarely: number };
  /** The raw score each species starts from before the measurements weigh it */
  baseScore: number;
  /**
   * The likelihood given to a species whose tracks Tracks may meet but the table has no
   * cited row for. Its weight goes to "something else", so a missing look-alike (the dog
   * beside the fox) keeps the answer modest instead of vanishing.
   */
  uncoveredLikelihood: number;
  /** "Fits so far" lists the species whose print fits at least this well */
  fitsShown: number;
  /** Coin outline narrower than this share of its width: the photo is tilted, so warn */
  minCoinRoundness: number;
}

export const TRACKS: TracksConfig = {
  edgeTolerance: 0.15,
  about: 0.1,
  edgeLikelihood: 0.3,
  outsideLikelihood: 0.02,
  unstated: 0.5,
  sometimesToes: 0.3,
  misread: 0.1,
  clawsSeen: { show: 0.9, may: 0.5, rarely: 0.1 },
  baseScore: 0.5,
  uncoveredLikelihood: 0.3,
  minCoinRoundness: 0.85,
  fitsShown: 0.25,
};
