"""Catch-all pass: every stretch transcribe_chunks.py skipped, with the speech filters turned right down,
so mumbles and unclear words are kept too (user, 2026-12-05: "include every word, even if its incorrigible").
Low-confidence words are kept, never dropped; p shows how sure Whisper was.
Usage: VID=recording.mp4 transcribe_gaps.py <chunks.json> <out.json> <total s>"""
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

src, out, total = sys.argv[1], sys.argv[2], float(sys.argv[3])
SR = 16000
p = subprocess.run(["ffmpeg", "-v", "error", "-i", os.environ["VID"], *voice_map(os.environ["VID"]), "-vn", "-ac", "1", "-ar", str(SR),
                    "-af", "highpass=f=90,lowpass=f=7500,afftdn=nr=10:nf=-45,dynaudnorm=f=250:g=25:p=0.95,volume=6dB,alimiter=limit=0.9",
                    "-f", "f32le", "-"], stdout=subprocess.PIPE, check=True)
wav = np.frombuffer(p.stdout, dtype=np.float32)

done = sorted((r["start"], r["end"]) for r in json.load(open(src, encoding="utf-8")))
gaps, t = [], 0.0
for a, b in done:
    if a - t > 0.4:
        gaps.append((t, a))
    t = max(t, b)
if total - t > 0.4:
    gaps.append((t, total))

m = WhisperModel("large-v3", device="cuda", compute_type="int8_float16", download_root=r"D:\yutub\tools\models")
# no swear words in the hint: Whisper repeats hint words in quiet stretches (seen on P7)
UM = "Umm... uhh, hmm. Ehh... uh, like, um, ahh, mmm, huh?"
res = []
for ga, gb in gaps:
    seg = wav[int(ga * SR):int(gb * SR)]
    for x in get_speech_timestamps(seg, VadOptions(threshold=0.12, min_silence_duration_ms=400, speech_pad_ms=300, max_speech_duration_s=14)):
        a, b = ga + x["start"] / SR, ga + x["end"] / SR
        row = dict(start=round(a, 2), end=round(b, 2))
        for name, prompt in (("gap", UM), ("bare", None)):  # two runs: trust a word more when both hear it
            segs, _ = m.transcribe(wav[int(a * SR):int(b * SR)], language="en", beam_size=5, word_timestamps=True,
                                   condition_on_previous_text=False, initial_prompt=prompt,
                                   no_speech_threshold=None, log_prob_threshold=None, vad_filter=False)
            row[name] = [dict(w=w.word.strip(), s=round(a + w.start, 2), e=round(a + w.end, 2), p=round(w.probability, 2), **({"low": True} if w.probability < LOW else {}))
                         for s in segs for w in (s.words or [])]
        if row["gap"] or row["bare"]:
            res.append(row)
json.dump(res, open(out, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print(len(gaps), "gaps,", len(res), "with words")
for r in res:
    for k in ("gap", "bare"):
        print(f'{r["start"]}-{r["end"]} {k:4} ' + " ".join(f'{x["w"]}{"?" if x["p"] < 0.4 else ""}' for x in r[k]))
