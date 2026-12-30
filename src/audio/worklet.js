import { EngineSynth } from './engine.js';

// Das Worklet wird als Text aus der Klasse erzeugt, damit es auch in der einzelnen Offline-Datei läuft.
const source = () => `
const EngineSynth = ${EngineSynth.toString()};
registerProcessor('engine', class extends AudioWorkletProcessor {
  constructor({ processorOptions: { voice, limiter } }) {
    super();
    this.synth = new EngineSynth(voice, sampleRate, limiter);
    this.port.onmessage = ({ data }) => { this.synth.target = data; };
  }
  process(_, [output]) {
    this.synth.process(output[0]);
    return true;
  }
});`;

export async function createEngineNode(context, voice, limiter) {
  const url = URL.createObjectURL(new Blob([source()], { type: 'text/javascript' }));
  try {
    await context.audioWorklet.addModule(url);
  } finally {
    URL.revokeObjectURL(url);
  }
  return new AudioWorkletNode(context, 'engine', {
    numberOfInputs: 0,
    outputChannelCount: [1],
    processorOptions: { voice, limiter },
  });
}
