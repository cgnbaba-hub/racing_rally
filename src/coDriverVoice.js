// The co-driver speaks with a voice of the device. Without one the calls stay on the screen.
export class CoDriverVoice {
  spoken = new WeakSet();
  call(note, text, volume) {
    if (this.spoken.has(note)) return;
    const speech = globalThis.speechSynthesis;
    if (!speech || volume <= 0 || speech.speaking) return;
    this.spoken.add(note);
    try {
      const line = new SpeechSynthesisUtterance(text);
      const voices = speech.getVoices();
      line.voice = voices.find(({ lang }) => /^de[-_]CH/i.test(lang)) ?? voices.find(({ lang }) => /^de/i.test(lang)) ?? null;
      line.lang = 'de-DE';
      line.rate = 1.25;
      line.volume = Math.min(1, volume);
      speech.speak(line);
    } catch {}
  }
  stop() {
    try {
      globalThis.speechSynthesis?.cancel();
    } catch {}
  }
}
