#!/usr/bin/env python3
"""SPEC 079 — gera a sirene original do SOS (dois tons alternados, ~6 s).

Saídas: android/app/src/main/res/raw/sirene.ogg e ios/App/App/sirene.caf.
Fase contínua entre os tons e fade nas pontas: sem estalo. Requer ffmpeg.
Uso: python3 scripts/gerar-sirene.py
"""
import math, struct, subprocess, tempfile, wave
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
TAXA = 44100
DURACAO = 6.0
TOM_A, TOM_B = 740.0, 988.0   # Hz
PERIODO = 0.5                 # s por tom
FADE = 0.03                   # s
AMPLITUDE = 0.8

def sintetizar() -> bytes:
    n = int(TAXA * DURACAO)
    fase = 0.0
    saida = bytearray()
    for i in range(n):
        t = i / TAXA
        freq = TOM_A if int(t / PERIODO) % 2 == 0 else TOM_B
        fase += 2 * math.pi * freq / TAXA
        # harmônico leve deixa o timbre mais estridente sem virar ruído
        v = math.sin(fase) + 0.3 * math.sin(2 * fase)
        v = v / 1.3 * AMPLITUDE
        env = min(1.0, t / FADE, (DURACAO - t) / FADE)
        saida += struct.pack("<h", int(max(-1, min(1, v * env)) * 32767))
    return bytes(saida)

def main() -> None:
    with tempfile.TemporaryDirectory() as tmp:
        wav = Path(tmp) / "sirene.wav"
        with wave.open(str(wav), "wb") as w:
            w.setnchannels(1); w.setsampwidth(2); w.setframerate(TAXA)
            w.writeframes(sintetizar())
        ogg = RAIZ / "android/app/src/main/res/raw/sirene.ogg"
        caf = RAIZ / "ios/App/App/sirene.caf"
        ogg.parent.mkdir(parents=True, exist_ok=True)
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(wav), "-c:a", "libvorbis", "-q:a", "5", str(ogg)], check=True)
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(wav), "-c:a", "pcm_s16le", "-f", "caf", str(caf)], check=True)
        print(ogg, caf)

if __name__ == "__main__":
    main()
