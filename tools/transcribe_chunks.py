"""Second opinion for hard sections: short chunks, boosted audio, several settings.
Usage: [VID=recording.mp4] transcribe_chunks.py <out.json> <start> <end>   (VID defaults to Part 6)"""
import json, os, subprocess, sys, sysconfig
nv = os.path.join(sysconfig.get_paths()["purelib"], "nvidia")
for pkg in os.listdir(nv):
    b = os.path.join(nv, pkg, "bin")
    if os.path.isdir(b):
        os.add_dll_directory(b); os.environ["PATH"] = b + os.pathsep + os.environ["PATH"]
import numpy as np
from faster_whisper import WhisperModel
from faster_whisper.vad import VadOptions, get_speech_timestamps
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from voice_track import voice_map, LOW

out, lo, hi = sys.argv[1], float(sys.argv[2]), float(sys.argv[3])
SR = 16000
VID = os.environ.get("VID", r"D:\yutub\vids\Part 6.mp4")
VMAP = voice_map(VID)   # the mic-only track when the recording has one
def load(af):
    p = subprocess.run(["ffmpeg", "-v", "error", "-ss", str(lo), "-t", str(hi - lo), "-i", VID, *VMAP,
                        "-vn", "-af", af, "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"], stdout=subprocess.PIPE, check=True)
    return np.frombuffer(p.stdout, dtype=np.float32)
voice = load("highpass=f=90,lowpass=f=7500,afftdn=nr=10:nf=-45,dynaudnorm=f=250:g=15:p=0.9,alimiter=limit=0.9")
plain = load("volume=13dB,alimiter=limit=0.9")

ts = get_speech_timestamps(voice, VadOptions(threshold=0.3, min_silence_duration_ms=500, speech_pad_ms=250, max_speech_duration_s=14))
chunks = []
for x in ts:
    a, b = x["start"] / SR, x["end"] / SR
    if chunks and a - chunks[-1][1] < 0.8 and b - chunks[-1][0] < 12:
        chunks[-1][1] = b
    else:
        chunks.append([a, b])

m = WhisperModel("large-v3", device="cuda", compute_type="int8_float16", download_root=r"D:\yutub\tools\models")
SWEAR = ("Oh fuck! What the fuck, bro. This shit is horrible, holy shit. Damn it, Daniel, you bastard. "
         "I'm gonna get my ass fucked up. Jesus Christ.")
UM = "Umm... uhh, uhhh, hmm. Ehh... uh, like, um, ahh, mmm, huh? Oooh. Uhhhm, w-what the, uh, shit."
runs = [("swear", voice, SWEAR), ("plain", plain, SWEAR), ("noprompt", voice, None), ("um", plain, UM)]
res = []
for a, b in chunks:
    row = dict(start=round(lo + a, 2), end=round(lo + b, 2))
    for name, wav, prompt in runs:
        segs, _ = m.transcribe(wav[int(a * SR):int(b * SR)], language="en", beam_size=5, word_timestamps=True,
                               condition_on_previous_text=False, initial_prompt=prompt, no_speech_threshold=0.8)
        row[name] = [dict(w=w.word.strip(), s=round(lo + a + w.start, 2), e=round(lo + a + w.end, 2), p=round(w.probability, 2), **({"low": True} if w.probability < LOW else {}))
                     for s in segs for w in (s.words or [])]
    res.append(row)
json.dump(res, open(out, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
for r in res:
    print(f'{r["start"]}-{r["end"]}')
    for n, *_ in runs:
        print("  ", n[:5], " ".join(f'{x["w"]}{"?" if x["p"] < 0.4 else ""}' for x in r[n]))
