/** Tuning for Snap: the winter tree key and the photo sent to Pl@ntNet. */

export interface SnapConfig {
  /**
   * How often someone misreads a feature in the key (calls flaking bark smooth): the
   * likelihood a species keeps when an answer doesn't fit it. Never 0, so one misread
   * answer can't silently remove the right tree.
   */
  misread: number;
  /** The raw score each tree starts from when only the key speaks (calibration keeps 0.5) */
  keyOnlyScore: number;
  /** Long side of the photo sent to Pl@ntNet, in pixels */
  maxPhotoSide: number;
  jpegQuality: number;
  /** Pl@ntNet results kept as candidates before the prior */
  maxResults: number;
}

export const SNAP: SnapConfig = {
  misread: 0.1,
  keyOnlyScore: 0.5,
  maxPhotoSide: 1600,
  jpegQuality: 0.85,
  maxResults: 10,
};
