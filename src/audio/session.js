// iPhones treat Web Audio as background sound and mute it with the ringer switch. Declaring
// playback helps on iOS 17 and later. A looping silent media element does the same on older
// versions and inside frames where the setting is not available.
let element = null;

function silence() {
  const rate = 8000;
  const samples = rate / 2;
  const view = new DataView(new ArrayBuffer(44 + samples));
  const text = (at, value) => [...value].forEach((char, i) => view.setUint8(at + i, char.charCodeAt(0)));
  text(0, 'RIFF');
  view.setUint32(4, 36 + samples, true);
  text(8, 'WAVEfmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, rate, true);
  view.setUint32(28, rate, true);
  view.setUint16(32, 1, true);
  view.setUint16(34, 8, true);
  text(36, 'data');
  view.setUint32(40, samples, true);
  for (let i = 44; i < view.byteLength; i++) view.setUint8(i, 128);
  return URL.createObjectURL(new Blob([view.buffer], { type: 'audio/wav' }));
}

export const isApplePhone = (nav = navigator) =>
  /iP(hone|ad|od)/.test(nav.userAgent) || (/Mac/.test(nav.userAgent) && nav.maxTouchPoints > 1);

// Call from a tap, before the audio context starts.
export function claimPlayback() {
  try {
    if (navigator.audioSession) navigator.audioSession.type = 'playback';
  } catch {}
  if (!isApplePhone()) return;
  if (!element) {
    element = document.createElement('audio');
    element.loop = true;
    element.setAttribute('playsinline', '');
    element.disableRemotePlayback = true;
    element.src = silence();
  }
  if (element.paused) element.play().catch(() => {});
}

export function releasePlayback() {
  element?.pause();
}
