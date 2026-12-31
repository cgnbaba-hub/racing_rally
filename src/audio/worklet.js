import { EngineSynth } from './engine.js';
import { GrainPlayer } from './grains.js';

// Serialize the worklet so it also runs from the single-file offline build.
const source = () => `
const EngineSynth = ${EngineSynth.toString()};
const GrainPlayer = ${GrainPlayer.toString()};
registerProcessor('engine', class extends AudioWorkletProcessor {
  constructor({ processorOptions: { voice, limiter } }) {
    super();
    this.synth = new EngineSynth(voice, sampleRate, limiter);
    this.port.onmessage = ({ data }) => {
      const { synth } = this;
      if (data.samples) synth.useGrains(new GrainPlayer(data, sampleRate, () => synth.random()));
      else synth.target = data;
    };
  }
  process(_, [output]) {
    this.synth.process(output[0]);
    return true;
  }
});`;

export async function createEngineNode(context, voice, limiter) {
  const url = URL.createObjectURL(new Blob([source()], { type: 'text/javascript' }));
  try {
    // A blocked worklet may never answer, then the caller falls back to the main thread.
    await Promise.race([
      context.audioWorklet.addModule(url),
      new Promise((_, reject) => setTimeout(() => reject(Error('AudioWorklet timeout')), 4000)),
    ]);
  } finally {
    URL.revokeObjectURL(url);
  }
  return new AudioWorkletNode(context, 'engine', {
    numberOfInputs: 0,
    outputChannelCount: [1],
    processorOptions: { voice, limiter },
  });
}
