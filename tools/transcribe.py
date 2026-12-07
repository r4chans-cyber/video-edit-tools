"""Word-level transcript with faster-whisper. Usage: transcribe.py <audio> <out.json> [end_seconds]"""
import json, os, sys, sysconfig, time

# CUDA 12 DLLs come from the pip packages in this venv
nv = os.path.join(sysconfig.get_paths()["purelib"], "nvidia")
for pkg in os.listdir(nv):
    b = os.path.join(nv, pkg, "bin")
    if os.path.isdir(b):
        os.add_dll_directory(b)
        os.environ["PATH"] = b + os.pathsep + os.environ["PATH"]

import subprocess
import numpy as np
from faster_whisper import WhisperModel
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from voice_track import voice_map, LOW

audio, out = sys.argv[1], sys.argv[2]
clip = [0.0, float(sys.argv[3])] if len(sys.argv) > 3 else "0"
model = WhisperModel("large-v3", device="cuda", compute_type="int8_float16",
                     download_root=r"D:\yutub\tools\models")
# decode with ffmpeg: faster-whisper 1.2.1's own loader breaks on PyAV 19
pcm = subprocess.run(["ffmpeg", "-v", "error", "-i", audio, *voice_map(audio), "-vn", "-ac", "1", "-ar", "16000", "-f", "f32le", "-"],
                     stdout=subprocess.PIPE, check=True).stdout
wav = np.frombuffer(pcm, dtype=np.float32)
t0 = time.time()
segs, info = model.transcribe(
    wav, language="en", beam_size=5, word_timestamps=True,
    condition_on_previous_text=False,
    vad_filter=clip == "0",
    vad_parameters=dict(threshold=0.35, min_silence_duration_ms=700, speech_pad_ms=300) if clip == "0" else None,
    clip_timestamps=clip,
    hallucination_silence_threshold=2.0,
    initial_prompt="Uh, okay, um... oh my god! A let's play of Amnesia: The Dark Descent. "
                   "Daniel, Alexander, Brennenburg, laudanum, tinderbox, lantern, machine parts.",
)
res = []
for s in segs:
    res.append(dict(start=round(s.start, 2), end=round(s.end, 2), text=s.text.strip(),
                    logprob=round(s.avg_logprob, 2), nospeech=round(s.no_speech_prob, 2),
                    words=[dict(w=w.word.strip(), s=round(w.start, 2), e=round(w.end, 2), p=round(w.probability, 2), **({"low": True} if w.probability < LOW else {}))
                           for w in (s.words or [])]))
    if len(res) % 50 == 0:
        print(f"{s.end:.0f}s done", flush=True)
json.dump(res, open(out, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print(f"{len(res)} segments in {time.time()-t0:.0f}s")
# unsure words: places to double-check by ear / with Gemini (gibberish, mic dropouts, noises written as words)
low = [(w["s"], w["w"], w["p"]) for r in res for w in r["words"] if w.get("low")]
print(f"{len(low)} unsure words (under {LOW:.0%}):", " ".join(f"{s:.1f}:{w}({p:.2f})" for s, w, p in low[:60]))
