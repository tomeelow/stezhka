import workletUrl from './pcm.worklet.ts?worker&url';

/** Browser voice processing erases birdsong, so all of it is switched off. */
export const RAW_AUDIO = {
  echoCancellation: false,
  noiseSuppression: false,
  autoGainControl: false,
  channelCount: 1,
} satisfies MediaTrackConstraints;

export interface Capture {
  context: AudioContext;
  analyser: AnalyserNode;
  track: MediaStreamTrack;
  stop: () => Promise<void>;
}

/**
 * Opens the microphone and streams its raw samples to `onPcm`, at the context's own
 * sample rate. Call it from a tap: the AudioContext is created before the first await,
 * while the browser still counts the tap as the reason for starting audio.
 */
export async function startCapture(onPcm: (samples: Float32Array) => void): Promise<Capture> {
  const context = new AudioContext();
  const resumed = context.resume();
  let stream: MediaStream | null = null;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: RAW_AUDIO });
    await resumed;
    await context.audioWorklet.addModule(workletUrl);
  } catch (error) {
    stream?.getTracks().forEach((t) => {
      t.stop();
    });
    await context.close();
    throw error;
  }

  const source = context.createMediaStreamSource(stream);
  const analyser = new AnalyserNode(context, { fftSize: 2048, smoothingTimeConstant: 0 });
  const tap = new AudioWorkletNode(context, 'pcm-tap');
  tap.port.onmessage = (event: MessageEvent<Float32Array>) => {
    onPcm(event.data);
  };
  // The tap only runs while connected to the output; a silent gain keeps it from being heard.
  const silence = new GainNode(context, { gain: 0 });
  source.connect(analyser);
  source.connect(tap).connect(silence).connect(context.destination);

  const track = stream.getAudioTracks()[0];
  if (!track) throw new Error('The microphone gave no audio track');
  const tracks = stream.getTracks();
  return {
    context,
    analyser,
    track,
    stop: async () => {
      tracks.forEach((t) => {
        t.stop();
      });
      tap.port.onmessage = null;
      await context.close();
    },
  };
}
