"""Speaks narration.json with the Kokoro voice model, one file per scene.

pip install kokoro-onnx soundfile, then download kokoro-v1.0.onnx and voices-v1.0.bin from
https://github.com/thewh1teagle/kokoro-onnx/releases/tag/model-files-v1.0
Usage: python narrate.py <folder with the two model files> [voice]
"""
import json
import pathlib
import sys

import soundfile
from kokoro_onnx import Kokoro

root = pathlib.Path(__file__).resolve().parent
model = pathlib.Path(sys.argv[1])
voice = sys.argv[2] if len(sys.argv) > 2 else "bf_emma"
kokoro = Kokoro(str(model / "kokoro-v1.0.onnx"), str(model / "voices-v1.0.bin"))
out = root / "public" / "voice"
out.mkdir(parents=True, exist_ok=True)
seconds = {}
for scene, line in json.loads((root / "narration.json").read_text()).items():
    audio, rate = kokoro.create(line, voice=voice, speed=1.0, lang="en-gb")
    soundfile.write(out / f"{scene}.wav", audio, rate, subtype="PCM_16")
    seconds[scene] = round(len(audio) / rate, 2)
(root / "src" / "voice.json").write_text(json.dumps(seconds, indent=1))
print(seconds, "total", round(sum(seconds.values()), 1))
