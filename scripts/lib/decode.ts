import { chromium } from '@playwright/test';

/**
 * Decodes compressed audio (MP3, FLAC, …) to mono samples at `sampleRate`, with the
 * browser's own decoder: Playwright's Chromium, so no ffmpeg is needed.
 */
export async function decodeAudio(
  files: readonly Uint8Array[],
  sampleRate: number,
): Promise<Float32Array[]> {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    const decoded: Float32Array[] = [];
    for (const file of files) {
      const base64 = await page.evaluate(
        async ({ data, rate }) => {
          const bytes = Uint8Array.from(atob(data), (c) => c.charCodeAt(0));
          const audio = await new OfflineAudioContext(1, 1, rate).decodeAudioData(bytes.buffer);
          const mono = new Float32Array(audio.length);
          for (let c = 0; c < audio.numberOfChannels; c++) {
            const channel = audio.getChannelData(c);
            for (let i = 0; i < mono.length; i++)
              mono[i] = (mono[i] ?? 0) + (channel[i] ?? 0) / audio.numberOfChannels;
          }
          const raw = new Uint8Array(mono.buffer);
          let text = '';
          for (let i = 0; i < raw.length; i += 0x8000)
            text += String.fromCharCode(...raw.subarray(i, i + 0x8000));
          return btoa(text);
        },
        { data: Buffer.from(file).toString('base64'), rate: sampleRate },
      );
      const bytes = Buffer.from(base64, 'base64');
      decoded.push(new Float32Array(bytes.buffer, bytes.byteOffset, bytes.length / 4).slice());
    }
    return decoded;
  } finally {
    await browser.close();
  }
}
