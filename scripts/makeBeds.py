"""Makes the temporary piano bed and scene sounds in public/audio. All original, built from maths.
Usage: python3 scripts/makeBeds.py [name ...]
Every file is a loop of LENGTH seconds with its first OVER seconds repeated at the end, faded in and out.
The player starts the next pass at LENGTH, so the two fades add up to a seamless join.
"""
import json, subprocess, sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
import numpy as np
from scipy.signal import fftconvolve

SR = 44100
OVER = 3.0
OUT = Path(__file__).resolve().parent.parent / 'public' / 'audio'

def noise(n, lo, hi, seed, tilt=1.0):
    """Looping noise between two pitches, softer as it rises."""
    r = np.random.default_rng(seed)
    f = np.fft.rfftfreq(n, 1 / SR); f[0] = 1
    a = f ** -tilt / (1 + (lo / f) ** 4) / (1 + (f / hi) ** 4)
    x = np.fft.irfft(a * np.exp(2j * np.pi * r.random(len(f))), n)
    return x / np.abs(x).max()

def swell(n, turns, seed, low=0.35):
    """Slow looping rise and fall."""
    r = np.random.default_rng(seed); t = np.arange(n) / n
    y = sum(np.sin(2 * np.pi * (k * t + r.random())) / (i + 1) for i, k in enumerate(turns))
    y = (y - y.min()) / (y.max() - y.min())
    return low + (1 - low) * y

def put(buf, x, at):
    """Adds a sound, wrapping round the end of the loop."""
    i = (np.arange(len(x)) + int(at * SR)) % len(buf)
    np.add.at(buf, i, x)

def room(st, secs, wet, seed, dark=3500):
    n = int(secs * SR); L = st.shape[1]; out = []
    for c in range(2):
        ir = noise(n, 90, dark, seed + c, 0.4) * np.exp(-6.2 * np.arange(n) / n); ir /= np.sqrt((ir ** 2).sum())
        w = fftconvolve(np.concatenate([st[c], st[c]]), ir)[L:2 * L]
        out.append(st[c] * (1 - wet) + w * wet)
    return np.stack(out)

def key(midi, vel, secs):
    f = 440 * 2 ** ((midi - 69) / 12); n = int(secs * SR); t = np.arange(n) / SR; x = np.zeros(n)
    r = np.random.default_rng(midi)
    for k in range(1, 15):
        fk = f * k * np.sqrt(1 + 0.00035 * k * k)
        if fk > 7000: break
        amp = np.exp(-0.42 * (k - 1) * (1.55 - 0.75 * vel)) / k ** 0.5 * abs(np.sin(np.pi * k * 0.13)) * 2
        dec = (0.34 + 0.0011 * fk) * (f / 220) ** 0.35
        for d in (-0.35, 0.3): x += amp * np.sin(2 * np.pi * (fk + d * 0.4) * t + r.random() * 6) * (0.65 * np.exp(-dec * 2.4 * t) + 0.35 * np.exp(-dec * 0.65 * t))
    knock = noise(n, 60, 500, midi) * np.exp(-t * 45) * 0.25
    x = (x * vel + knock * vel) * np.minimum(1, t / 0.006)
    x[-SR // 2:] *= np.linspace(1, 0, SR // 2)
    return x

def piano():
    # Sixteen slow bars, moving from still to hopeful and home again.
    bar = 6.0; L = 16 * bar; st = np.zeros((2, int(L * SR)))
    chords = [(38, 57, 62, 65), (34, 53, 58, 62), (41, 53, 57, 60), (36, 55, 60, 64), (38, 57, 62, 65), (43, 58, 62, 67), (34, 53, 58, 65), (33, 52, 57, 61),
              (41, 57, 60, 65), (36, 55, 60, 64), (38, 57, 62, 65), (34, 58, 62, 65), (43, 58, 62, 67), (41, 57, 60, 65), (36, 55, 58, 64), (33, 52, 57, 64)]
    tune = [(0, 1.5, 77), (0, 4.5, 76), (1, 1.5, 74), (2, 1.5, 72), (2, 3.8, 69), (3, 1.6, 67), (4, 1.5, 77), (4, 4.5, 79), (5, 1.5, 82), (5, 4.4, 81), (6, 1.5, 77), (7, 1.6, 76), (7, 4.5, 73),
            (8, 1.4, 81), (8, 3.7, 84), (9, 1.5, 79), (9, 4.5, 76), (10, 1.5, 77), (10, 4.4, 74), (11, 1.5, 70), (12, 1.5, 74), (12, 4.5, 79), (13, 1.5, 77), (13, 4.5, 72), (14, 1.5, 76), (15, 1.5, 73)]
    r = np.random.default_rng(7)
    def play(m, v, at, secs):
        x = key(m, v, secs); pan = np.clip((m - 60) / 60, -0.4, 0.4)
        put(st[0], x * (0.7 - pan * 0.5), at); put(st[1], x * (0.7 + pan * 0.5), at + 0.0004)
    for b, ch in enumerate(chords):
        play(ch[0], 0.42, b * bar + r.normal(0, 0.012) + 0.02, 8)
        for i, k in enumerate((1, 2, 3, 2)): play(ch[k], 0.27 + 0.05 * (i == 0), b * bar + 0.75 * (i + 1) * 1.25 + r.normal(0.02, 0.014), 6)
    for b, at, m in tune: play(m, 0.42 + r.random() * 0.08, b * bar + at + 0.03 + r.normal(0, 0.015), 7)
    return room(st, 3.6, 0.42, 11, 2600), L, 0.5

def space():
    L = 36.0; n = int(L * SR); t = np.arange(n) / SR; st = np.zeros((2, n))
    for i, f in enumerate((36.0, 54.0, 72.0, 108.0, 162.0, 216.0)):
        f = round(f * L) / L
        for c in range(2): st[c] += np.sin(2 * np.pi * (f + (c + i % 2) / L) * t + i) * swell(n, (1, 2, 3), 20 + i) * (0.5 / (i + 1) ** 0.7)
    for c in range(2): st[c] += noise(n, 60, 420, 40 + c) * 0.5 * swell(n, (1, 3), 44) + noise(n, 1500, 5000, 50 + c) * 0.04 * swell(n, (2, 5), 45, 0)
    return room(st, 3, 0.4, 60, 1800), L, 0.4

def wind():
    L = 36.0; n = int(L * SR); a = swell(n, (2, 3, 7), 1, 0.25); b = swell(n, (3, 5, 11), 2, 0.05)
    return np.stack([noise(n, 120, 700, 3 + c, 0.7) * a * 0.8 + noise(n, 700, 2600, 5 + c, 0.6) * b * 0.45 for c in range(2)]), L, 0.4

def drums():
    # The same pulse the drummers in the scene play to: 2.05 strokes a second.
    beat = 1 / 2.05; L = 64 * beat; n = int(L * SR); st = np.zeros((2, n)); r = np.random.default_rng(3)
    def hit(f, v, pan, at, seed, dec):
        m = int(1.3 * SR); t = np.arange(m) / SR
        x = np.sin(2 * np.pi * (f * t + f * 0.035 * (1 - np.exp(-t * 26)))) * np.exp(-t * dec) + 0.45 * np.sin(2 * np.pi * f * 1.59 * t) * np.exp(-t * dec * 1.7) + 0.25 * np.sin(2 * np.pi * f * 2.14 * t) * np.exp(-t * dec * 2.4)
        x += noise(m, 300, 2400, seed, 0.2) * np.exp(-t * 60) * 0.7; x *= np.minimum(1, t / 0.0015) * v
        put(st[0], x * (1 - pan), at); put(st[1], x * (1 + pan), at)
    for b in range(64):
        for d in range(4): hit(62 + d * 7, (0.55 if b % 4 == 0 else 0.34) * r.uniform(0.85, 1.1), (d - 1.5) * 0.3, b * beat + abs(r.normal(0, 0.007)), b * 9 + d, 5 + d)
        for k, on in enumerate(((1, 0, 1, 1), (1, 1, 0, 1), (1, 0, 1, 0), (1, 1, 1, 1))[b % 4]):
            if on: hit(168 + 14 * (b % 2), 0.2 * r.uniform(0.7, 1.1) * (1.2 if k == 0 else 1), 0.35 - 0.7 * (k % 2), b * beat + k * beat / 4 + abs(r.normal(0, 0.005)), 900 + b * 4 + k, 14)
    return room(st, 1.5, 0.28, 70, 3000), L, 0.6

def city():
    L = 36.0; n = int(L * SR); r = np.random.default_rng(8); st = np.stack([noise(n, 60, 380, 80 + c, 1) * 0.8 + noise(n, 400, 1800, 82 + c, 0.8) * 0.16 * swell(n, (3, 7, 13), 84) for c in range(2)])
    for i in range(9):
        m = int(r.uniform(4, 7) * SR); w = np.hanning(m); x = noise(m, 90, r.uniform(500, 900), 100 + i, 0.8) * w * 0.32; g = np.linspace(0.2, 0.8, m) if i % 2 else np.linspace(0.8, 0.2, m); at = r.uniform(0, L)
        put(st[0], x * g, at); put(st[1], x * (1 - g), at)
    return room(st, 1.4, 0.25, 90), L, 0.32

def forest():
    L = 36.0; n = int(L * SR); r = np.random.default_rng(12); t = np.arange(n) / SR
    st = np.stack([noise(n, 250, 2200, 110 + c, 0.7) * 0.3 * swell(n, (2, 5, 9), 112) + noise(n, 4200, 6200, 114 + c, 0) * 0.05 * (0.6 + 0.4 * np.sin(2 * np.pi * 14 * t)) * swell(n, (1, 4), 116, 0.3) for c in range(2)])
    for i in range(26):
        kind = r.integers(3); at = r.uniform(0, L); pan = r.uniform(0.1, 0.9); base = r.uniform(1700, 3600); v = r.uniform(0.05, 0.16)
        for k in range(r.integers(2, 6)):
            m = int(r.uniform(0.07, 0.2) * SR); u = np.arange(m) / m
            f = base * (1 + (0.18 * np.sin(np.pi * u) if kind == 0 else 0.22 * (1 - u) if kind == 1 else 0.05 * np.sin(2 * np.pi * 5 * u)))
            x = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.hanning(m) * v; a = at + k * r.uniform(0.16, 0.24)
            put(st[0], x * pan, a); put(st[1], x * (1 - pan), a)
    return room(st, 1.8, 0.4, 120, 5000), L, 0.32

BEDS = dict(pianoBed=piano, ambienceSpace=space, ambienceWind=wind, ambienceDrums=drums, ambienceCity=city, ambienceForest=forest)

def make(name):
    st, L, level = BEDS[name]()
    st = np.tanh(st / np.abs(st).max() * 1.2) ; st *= level / np.abs(st).max() * 1.5
    k = int(OVER * SR); x = np.concatenate([st, st[:, :k]], 1); up = np.linspace(0, 1, k)
    x[:, :k] *= up; x[:, -k:] *= 1 - up
    pcm = (np.clip(x.T, -1, 1) * 32000).astype('<i2').tobytes()
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 's16le', '-ar', str(SR), '-ac', '2', '-i', '-', '-b:a', '112k' if name == 'pianoBed' else '80k', str(OUT / f'{name}.mp3')], input=pcm, check=True)
    return name, round(st.shape[1] / SR, 4)

if __name__ == '__main__':
    OUT.mkdir(parents=True, exist_ok=True)
    with ProcessPoolExecutor(3) as ex:
        for name, L in ex.map(make, sys.argv[1:] or BEDS): print(name, L, (OUT / f'{name}.mp3').stat().st_size // 1024, 'KB')
