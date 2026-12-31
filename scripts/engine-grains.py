"""Prepare engine recordings for the grain player in src/audio/grains.js.

Tracks the firing frequency through a clip, marks every engine cycle and writes the chosen
passages with their cycle positions to public/engines/<car>.json. Needs numpy and ffmpeg.

  python3 scripts/engine-grains.py <car> <cylinders> load:clip.mp3:from-to coast:clip.mp3:from-to ...

A fourth field guides the tracking with rough frequencies in Hz, evenly spread over the passage,
such as load:clip.mp3:1.5-7:50,150,190. Append x2 when they follow twice the firing frequency, x0.5 for half of it.
"""
from pathlib import Path
import base64
import json
import subprocess
import sys

import numpy as np

RATE = 32000
EMPHASIS = 0.75
OUT = Path(__file__).resolve().parent.parent / 'public' / 'engines'


def load(path):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-ac', '1', '-ar', str(RATE), '-f', 'f32le', '-'],
                         capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).astype(float)


def ridge(x, low, high, hop=320, size=4096, guide=None):
    """Most likely firing frequency per frame, found with a smooth path through the spectrogram."""
    pad = np.pad(x, size // 2)
    frames = np.arange(0, len(x), hop)
    window = np.hanning(size)
    spectrum = np.array([np.abs(np.fft.rfft(pad[i:i + size] * window, 4 * size)) for i in frames])
    level = np.log(spectrum + 1e-3 * spectrum.max(axis=1, keepdims=True) + 1e-7)
    grid = np.exp(np.arange(np.log(low), np.log(high), 0.012))
    bins = np.arange(level.shape[1]) * RATE / (4 * size)
    floor = np.array([np.convolve(row, np.ones(121) / 121, 'same') for row in level])
    rise = level - floor
    at = lambda f: np.array([np.interp(f, bins, row) for row in rise])
    score = at(grid) + 0.55 * at(2 * grid) + 0.3 * at(3 * grid)
    if guide is not None:
        # Stay near the given course, otherwise a neighbouring order may win.
        course = np.interp(np.linspace(0, len(guide) - 1, len(frames)), np.arange(len(guide)), guide)
        score -= 25 * np.maximum(0, np.abs(np.log(grid[None, :] / course[:, None])) - 0.13)
    best = score[0].copy()
    back = np.zeros(score.shape, int)
    reach = 5
    for t in range(1, len(score)):
        options = np.array([np.roll(best, s) - 0.12 * abs(s) for s in range(-reach, reach + 1)])
        for row, s in enumerate(range(-reach, reach + 1)):
            if s > 0: options[row, :s] = -1e9
            if s < 0: options[row, s:] = -1e9
        pick = options.argmax(axis=0)
        back[t] = np.arange(len(grid)) - (pick - reach)
        best = options.max(axis=0) + score[t]
    path = [int(best.argmax())]
    for t in range(len(score) - 1, 0, -1):
        path.append(back[t][path[-1]])
    path = np.array(path[::-1])
    return frames / RATE, grid[path], score[np.arange(len(path)), path]


def firing_phase(x, times, freq):
    """Refine the tracked path by following the phase of the firing harmonic itself."""
    n = np.arange(len(x))
    f = np.interp(n / RATE, times, np.convolve(np.pad(freq, 3, 'edge'), np.ones(7) / 7, 'valid'))
    phase = np.cumsum(f) / RATE
    base = x * np.exp(-2j * np.pi * phase)
    for _ in range(3):
        width = int(RATE / 24)
        kernel = np.hanning(width)
        half = len(kernel) // 2
        size = len(base) + len(kernel)
        base = np.fft.ifft(np.fft.fft(base, size) * np.fft.fft(kernel, size))[half:half + len(x)]
    return phase + np.unwrap(np.angle(base)) / (2 * np.pi)


STEPS = [7, 8, 9, 10, 11, 12, 13, 14, 16, 17, 19, 21, 23, 25, 28, 31, 34, 37, 41, 45, 50, 55, 60, 66, 73, 80, 88, 97, 107,
         118, 130, 143, 157, 173, 190, 209, 230, 253, 279, 307, 337, 371, 408, 449, 494, 544, 598, 658, 724, 796, 876, 963,
         1060, 1166, 1282, 1411, 1552, 1707, 1878, 2066, 2272, 2499, 2749, 3024, 3327, 3660, 4026, 4428, 4871, 5358, 5894,
         6484, 7132, 7845, 8630, 9493, 10442, 11487, 12635, 13899, 15289, 16818, 18500, 20350, 22385, 24623, 27086, 29794,
         32767]
SHIFT = [-1, -1, -1, -1, 2, 4, 6, 8]


def encode(x):
    """IMA ADPCM, 4 bits per sample. Unlike MP3 it keeps every cycle exactly in place."""
    codes, decoded, value, index = [], [], 0, 0
    for target in np.round(x * 32767).astype(int):
        step, delta = STEPS[index], int(target) - value
        code = 8 if delta < 0 else 0
        delta = abs(delta)
        change = step >> 3
        for bit in (4, 2, 1):
            part = step * bit >> 2
            if delta >= part:
                code |= bit
                delta -= part
                change += part
        value = max(-32768, min(32767, value - change if code & 8 else value + change))
        index = max(0, min(88, index + SHIFT[code & 7]))
        codes.append(code)
        decoded.append(value)
    codes += [0] * (len(codes) % 2)
    return bytes(a | b << 4 for a, b in zip(codes[::2], codes[1::2])), np.array(decoded) / 32767


def shape(x, at, rpm):
    """Average pressure curve over a cycle, used to line up the cylinders of different clips."""
    rows = [np.interp(np.linspace(a, b, 96, False) * RATE, np.arange(len(x)), x)
            for a, b, r in zip(at, at[1:], rpm) if r > 2500]
    if len(rows) < 8:
        return None
    mean = np.mean([r / (r.std() + 1e-9) for r in rows], axis=0)
    spectrum = np.fft.rfft(mean)
    spectrum[0] = 0
    return spectrum


def main():
    car, cylinders, *spans = sys.argv[1:]
    cylinders = int(cylinders)
    sound, cycles, start, reference = [], [], 0.0, None
    for span in spans:
        kind, clip, limits, *guide = span.split(':')
        begin, end = map(float, limits.split('-'))
        full = load(clip)
        # A margin lets the filters settle before the passage starts.
        edge = int(max(0, begin - 0.1) * RATE)
        x = full[edge:int((end + 0.1) * RATE)]
        begin, end = int(begin * RATE) - edge, min(len(x), int(end * RATE) - edge)
        multiple = 1
        course = None
        if guide:
            points, _, factor = guide[0].partition('x')
            multiple = float(factor or 1)
            course = [float(v) for v in points.split(',')]
        limits_hz = (0.8 * min(course), 1.25 * max(course)) if course else (700 / 120 * cylinders, 9400 / 120 * cylinders)
        times, freq, _ = ridge(x, *limits_hz, guide=course)
        phase = firing_phase(x, times, freq) / multiple
        cycle = np.maximum.accumulate(phase) / cylinders

        def marks(turn):
            c = cycle - turn / cylinders
            return np.interp(np.arange(np.ceil(c[begin]), c[end - 1]), c, np.arange(len(x)) / RATE)

        at = marks(0)
        own = shape(x, at, 120 / np.diff(at))
        if own is not None and reference is None:
            reference = own
        elif own is not None:
            order = np.arange(len(own))
            fit = [np.real(np.sum(own * np.exp(2j * np.pi * order * k / cylinders) * np.conj(reference))) for k in range(cylinders)]
            at = marks(int(np.argmax(fit)))
        rpm = 120 / np.diff(at)
        rpm = np.convolve(np.pad(rpm, 2, 'edge'), np.ones(5) / 5, 'valid')
        for a, b, r in zip(at, at[1:], rpm):
            level = np.sqrt(np.mean(x[int(a * RATE):int(b * RATE)] ** 2))
            cycles.append([round((start - begin) + a * RATE), round(r), int(kind == 'load'), level])
        cycles.append([round((start - begin) + at[-1] * RATE), 0, 0, 0])
        sound.append(x[begin:end])
        start += end - begin
        print(f'{kind:5} {Path(clip).name}: {len(rpm)} cycles, {rpm.min():.0f}-{rpm.max():.0f}/min')
    # Store every cycle at a similar level, otherwise the quiet idle drowns in coding noise.
    x = np.concatenate(sound)
    points = np.array([(c[0], c[3]) for c in cycles if c[3] > 0])
    level = np.interp(np.arange(len(x)), points[:, 0], np.convolve(np.pad(points[:, 1], 2, 'edge'), np.ones(5) / 5, 'valid'))
    x = x / level * 0.2
    # Emphasised treble keeps the coding noise below the engine at every frequency.
    sharp = x - EMPHASIS * np.concatenate([[0], x[:-1]])
    scale = 0.95 / np.abs(sharp).max()
    data, decoded = encode(sharp * scale)
    decoded = decoded / scale
    for i in range(1, len(decoded)):
        decoded[i] += EMPHASIS * decoded[i - 1]
    error = np.abs(np.fft.rfft(decoded - x)) ** 2
    power = np.abs(np.fft.rfft(x)) ** 2
    bins = np.fft.rfftfreq(len(x), 1 / RATE)
    for low, high in ((0, 1000), (1000, 4000), (4000, 8000), (8000, 14000)):
        band = (bins >= low) & (bins < high)
        print(f'coding noise {low}-{high} Hz: {10 * np.log10(error[band].sum() / power[band].sum()):.0f} dB')
    OUT.mkdir(parents=True, exist_ok=True)
    out = OUT / f'{car}.json'
    out.write_text(json.dumps({'rate': RATE, 'emphasis': EMPHASIS, 'gain': round(1 / scale, 5), 'cycles': [c[:3] for c in cycles], 'adpcm': base64.b64encode(data).decode()},
                              separators=(',', ':')) + '\n')
    print(f'{out}: {len(x) / RATE:.1f} s, {out.stat().st_size / 1024:.0f} KB')


if __name__ == '__main__':
    main()
