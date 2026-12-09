/** Every pinned upstream file: the models (fetch-models) and the pack's inputs (build-pack). */
import type { Upstream } from './download.ts';

export const LIVE_APP = 'birdnet-team/birdnet-live-app/c61c2ba5036d73f102cca9b54557184aee7dedab';
export const GEOMODEL_RELEASE = 'birdnet-team/geomodel/releases/download/v4.0';
export const WEBSITE = 'birdnet-team/birdnet-website/d70c211f91ba30b903d33466002fbacb78b181ec';

export const UPSTREAM = {
  model: {
    // Git LFS: raw.githubusercontent.com would return the pointer file
    url: `https://media.githubusercontent.com/media/${LIVE_APP}/assets/models/BirdNET%2B_V3.0_Global_10K_FP16_BNL.onnx`,
    name: 'BirdNET+_V3.0_Global_10K_FP16_BNL.onnx',
    sha256: 'fa5611f56f8f84c0f36d6a40aed1e21e3abcf67340779dca084f4cccab8d1231',
  },
  labels: {
    url: `https://raw.githubusercontent.com/${LIVE_APP}/assets/models/BirdNET%2B_V3.0_Global_10K_FP16_BNL_Labels.csv`,
    name: 'BirdNET+_V3.0_Global_10K_FP16_BNL_Labels.csv',
    sha256: '755942fd8c919ed532b88604a01e402e61ecb951e12e5371f963b4793c22646d',
  },
  geoModel: {
    url: `https://github.com/${GEOMODEL_RELEASE}/BirdNET%2B_Geomodel_V4.0_Global_17K_INT8.onnx`,
    name: 'BirdNET+_Geomodel_V4.0_Global_17K_INT8.onnx',
    sha256: '2fb2e30c276dbc67015d1b89e2daf8726525a3bc834ee9d641650846e15b6641',
  },
  geoLabels: {
    url: `https://github.com/${GEOMODEL_RELEASE}/BirdNET%2B_Geomodel_V4.0_Global_17K_Labels.txt`,
    name: 'BirdNET+_Geomodel_V4.0_Global_17K_Labels.txt',
    sha256: 'd29ac5169565bc26c89ec406bc969937622f0e41500ef9a40b959a1ec5e83615',
  },
  sample: {
    url: `https://raw.githubusercontent.com/${WEBSITE}/public/audio/BirdNET_soundscape_32kHz.flac`,
    name: 'BirdNET_soundscape_32kHz.flac',
    sha256: '50c09b9e683cfdf81c40a522c3d86317419a714591f073d80c2101f390527526',
  },
  /** BirdNET Live's taxonomy: English, Ukrainian and Polish names, Wikidata IDs (MIT) */
  taxonomy: {
    url: `https://raw.githubusercontent.com/${LIVE_APP}/assets/models/taxonomy.csv`,
    name: 'taxonomy.csv',
    sha256: '7616d9a810e27ea8969f1bc9a205fae0d63c0500640ef0f199ce809a4639e4d2',
  },
  /**
   * Great Tit song, XC405033 by Jarek Matusiak, Czosnów near Warsaw, 2018-03-08.
   * CC BY-NC-SA 4.0. Played into Chromium's fake microphone by e2e/listen.spec.ts.
   */
  greatTitSong: {
    url: 'https://xeno-canto.org/405033/download',
    name: 'XC405033-great-tit-song.mp3',
    sha256: 'fa60c5a7f05edc204f2db63a4b0f103f6b264cce85dfef2182c989273afe4b55',
  },
} satisfies Record<string, Upstream>;
