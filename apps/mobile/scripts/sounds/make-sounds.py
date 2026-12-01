"""Synthesises Moni's three sounds into assets/sounds as 22.05 kHz mono 16-bit WAV.

Every sample comes from the sums below, so the files are original and rerunning this rewrites
them byte for byte. Run from apps/mobile: python3 scripts/sounds/make-sounds.py
"""

import math
import struct
import wave
from pathlib import Path

RATE = 22050
OUT = Path(__file__).resolve().parents[2] / "assets" / "sounds"


def bell(freq: float, start: float, decay: float, gain: float, brightness: float):
    """A struck tone: the fundamental plus a quieter octave and twelfth that fade faster."""

    def voice(t: float) -> float:
        u = t - start
        if u < 0:
            return 0.0
        attack = min(1.0, u / 0.004)
        body = math.sin(2 * math.pi * freq * u) * math.exp(-u / decay)
        upper = brightness * (
            0.5 * math.sin(2 * math.pi * freq * 2 * u) * math.exp(-u / (decay * 0.45))
            + 0.25 * math.sin(2 * math.pi * freq * 3 * u) * math.exp(-u / (decay * 0.25))
        )
        return gain * attack * (body + upper)

    return voice


def render(name: str, seconds: float, voices, peak: float) -> None:
    n = int(RATE * seconds)
    raw = [sum(v(i / RATE) for v in voices) for i in range(n)]
    tail = int(RATE * 0.03)
    for i in range(tail):
        raw[n - tail + i] *= 1 - i / tail
    scale = peak / max(abs(s) for s in raw)
    frames = b"".join(struct.pack("<h", round(s * scale * 32767)) for s in raw)
    with wave.open(str(OUT / f"{name}.wav"), "wb") as f:
        f.setnchannels(1)
        f.setsampwidth(2)
        f.setframerate(RATE)
        f.writeframes(frames)


def pop(t: float) -> float:
    """A drop from 900 Hz to 260 Hz in 70 ms, like a bubble letting go."""
    phase = 2 * math.pi * (260 * t + 640 * 0.018 * (1 - math.exp(-t / 0.018)))
    return min(1.0, t / 0.002) * math.sin(phase) * math.exp(-t / 0.022)


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    render(
        "chime",
        0.7,
        [bell(1046.5, 0.0, 0.22, 1.0, 0.25), bell(1318.5, 0.07, 0.24, 0.8, 0.25)],
        peak=0.45,
    )
    render(
        "milestone",
        0.9,
        [
            bell(1046.5, 0.0, 0.16, 0.9, 0.6),
            bell(1318.5, 0.08, 0.16, 0.9, 0.6),
            bell(1568.0, 0.16, 0.2, 0.9, 0.6),
            bell(2093.0, 0.24, 0.28, 0.8, 0.6),
        ],
        peak=0.55,
    )
    render("pop", 0.09, [pop], peak=0.5)


if __name__ == "__main__":
    main()
