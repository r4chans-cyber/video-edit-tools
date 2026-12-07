"""Bleep swear words in a finished video, keeping the first syllable so the cuss is still obvious ("fu-BEEP"), as the user asked
(2026-12-06: "let me say the first syllable ... so its obvious i still cussed").
Finds each starred caption word (F***, s***, ...) in the episode json, listens to that spot of the finished video with Whisper
for the word's real start/end, then mutes the rest of the word and lays a 1 kHz beep over it. Video is copied, audio re-encoded.
Usage: bleep.py <video> <episode.json> <teaser end s> <dip pause s> <out.mp4> [--dry]"""
import json, os, re, subprocess, sys, sysconfig

nv = os.path.join(sysconfig.get_paths()["purelib"], "nvidia")
if os.path.isdir(nv):
    for pkg in os.listdir(nv):
        b = os.path.join(nv, pkg, "bin")
        if os.path.isdir(b):
            os.add_dll_directory(b); os.environ["PATH"] = b + os.pathsep + os.environ["PATH"]
import numpy as np
from faster_whisper import WhisperModel

vid, ep, T, PAUSE, out = sys.argv[1], sys.argv[2], float(sys.argv[3]), float(sys.argv[4]), sys.argv[5]
dry = "--dry" in sys.argv
ROOT = re.compile(r"(?i)(fuck|shit|bitch|ass)")
KEEP = {"fuck": 0.13, "shit": 0.12, "bitch": 0.12, "ass": 0.07}   # how much of the swear stays audible: "fu", "sh", "bi", "a"

d = json.load(open(ep, encoding="utf-8"))
fx = os.path.splitext(ep)[0] + ".bleepfix.json"
FIX = json.load(open(fx, encoding="utf-8")) if os.path.exists(fx) else {}
spots = []   # (time in the finished video, starred caption word)
for c in d["captions"]:
    for w in c["words"]:
        if "*" in w["t"]:
            t = c["start"] + w["s"]
            spots.append((t + (PAUSE if t >= T else 0), w["t"]))

m = WhisperModel("large-v3", device="cuda", compute_type="int8_float16", download_root=r"D:\yutub\tools\models")
ranges = []
for t, cap in spots:
    a = max(0, t - 1.2)
    raw = subprocess.run(["ffmpeg", "-v", "error", "-ss", f"{a}", "-t", "3.2", "-i", vid, "-vn", "-ac", "1", "-ar", "16000", "-f", "f32le", "-"],
                         capture_output=True).stdout
    audio = np.frombuffer(raw, np.float32)
    segs, _ = m.transcribe(audio, language="en", word_timestamps=True, beam_size=5, vad_filter=False, condition_on_previous_text=False,
                           initial_prompt="Uncensored speech with swearing: fuck, fucking, shit, dogshit.")
    words = [(a + x.start, a + x.end, x.word.strip()) for s in segs for x in s.words]
    hits = [x for x in words if ROOT.search(x[2])]
    if hits:
        s, e, word = min(hits, key=lambda x: abs(x[0] - t))
        r = ROOT.search(word); root = r[1].lower()
        letters = re.sub(r"[^a-z]", "", word.lower()); pre = letters.find(root)
        if pre > 0: s += (e - s) * pre / max(len(letters), 1)        # "dogshit": the swear starts part way in
        if abs(s - t) > 1.0: s, e = t, t + 0.4                         # heard a different swear nearby: use the caption time
    else:   # Whisper misheard it (a soft "fuck you" came out as "thank you"): take the word nearest the caption time
        near = [x for x in words if abs(x[0] - t) < 0.6]
        s, e, word = min(near, key=lambda x: abs(x[0] - t)) if near else (t, t + 0.4, "(not heard)")
        word = f"{word} (misheard)"
        root = next((k for k in KEEP if cap.lower().startswith(k[0])), "fuck")
    e = min(e, s + 0.6)                                                 # Whisper ends can run into the silence after
    b0 = s + KEEP.get(root, 0.12)
    ranges.append((round(b0, 3), round(max(e, b0 + 0.18), 3)))
    if f"{t:.2f}" in FIX:                                                # checked by ear: <episode>.bleepfix.json wins
        ranges[-1] = tuple(FIX[f"{t:.2f}"]); word += " (hand fix)"
    print(f"{t:8.2f}  {cap:10}  heard {word!r:14} {s:8.2f}-{e:8.2f}  beep {ranges[-1][0]:.2f}-{ranges[-1][1]:.2f}", flush=True)

if dry: sys.exit()
on = "+".join(f"between(t,{a},{b})" for a, b in ranges)
# mute the original under the beep (short fades by smoothing the gate), add a 1 kHz tone at about -20 dB (halved on user request, 2026-12-06)
F = (f"[0:a]volume=volume='1-min(1,{on})':eval=frame[m];"
     f"aevalsrc='0.1*sin(2*PI*1000*t)*min(1,{on})':s=48000:c=stereo[bp];"
     f"[m][bp]amix=inputs=2:normalize=0:duration=first[a]")
subprocess.run(["ffmpeg", "-hide_banner", "-loglevel", "warning", "-y", "-i", vid, "-filter_complex", F, "-map", "0:v", "-map", "[a]",
                "-c:v", "copy", "-c:a", "aac", "-b:a", "256k", "-movflags", "+faststart", out], check=True)
print("wrote", out, len(ranges), "bleeps")
