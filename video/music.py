"""Writes the background track (an original synth loop) to public/music.wav. Needs numpy and soundfile."""
import pathlib

import numpy as np
import soundfile

RATE, BPM, SECONDS = 44100, 96, 100
beat = 60 / BPM
rng = np.random.default_rng(7)
mix = np.zeros(int(RATE * SECONDS))


def add(start, sound):
    a = int(start * RATE)
    if a < len(mix):
        mix[a:a + len(sound)] += sound[:len(mix) - a]


def tone(freq, length, attack, release, harmonics=(1.0,)):
    t = np.arange(int(length * RATE)) / RATE
    wave = sum(level * np.sin(2 * np.pi * freq * (i + 1) * t) for i, level in enumerate(harmonics))
    envelope = np.minimum(1, t / attack) * np.minimum(1, np.maximum(0, length - t) / release)
    return wave * envelope


note = lambda midi: 440 * 2 ** ((midi - 69) / 12)
chords = [(57, 60, 64, 71), (53, 57, 60, 64), (48, 55, 64, 67), (55, 59, 62, 69)]  # Am9 Fmaj7 C G
bar = 4 * beat
for n in range(int(SECONDS / bar) + 1):
    chord, start = chords[n % 4], n * bar
    for midi in chord:
        for detune in (0.997, 1.003):
            add(start, 0.035 * tone(note(midi) * detune, bar + 0.6, 0.9, 1.2, (1, 0.3, 0.12)))
    add(start, 0.16 * tone(note(chord[0] - 12), bar, 0.05, 0.4))
    for step in range(8):
        t = np.arange(int(0.5 * RATE)) / RATE
        pluck = np.sin(2 * np.pi * note(chord[[0, 2, 1, 3, 2, 3, 1, 2][step]] + 12) * t) * np.exp(-9 * t) * np.minimum(1, t / 0.005)
        add(start + step * beat / 2, 0.07 * pluck)
        add(start + step * beat / 2 + 0.75 * beat, 0.028 * pluck)  # echo
    if n >= 2:  # the beat comes in after the intro
        for b in range(4):
            t = np.arange(int(0.25 * RATE)) / RATE
            kick = np.sin(2 * np.pi * (45 * t + 2.2 * (1 - np.exp(-40 * t)))) * np.exp(-14 * t)
            add(start + b * beat, 0.3 * kick)
            hat = np.diff(rng.standard_normal(int(0.05 * RATE) + 1)) * np.exp(-np.arange(int(0.05 * RATE)) / (0.008 * RATE))
            add(start + (b + 0.5) * beat, 0.025 * hat)

mix *= 0.8 / np.abs(mix).max()
soundfile.write(pathlib.Path(__file__).resolve().parent / "public" / "music.wav", mix, RATE, subtype="PCM_16")
