"""Check caption timing against the real audio before rendering (user, 2026-12-06: "is there some way this wont happen again?").
- Spoken lines: the voice must really start near the caption start (track 2 = mic only, when the recording has it).
- Background-sound lines (style bg): there must be a real sound burst inside the caption (track 3 = game only, when it exists).
  If not, it suggests the nearest real burst within 12 s.
Old one-track recordings (Part 1-7) fall back to the mix, where quiet sounds can hide under the voice: less sure.
Usage: timing_check.py <recording> <lines.txt>   (lines: start|end|style|text, source seconds)"""
import os, subprocess, sys
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from voice_track import audio_count

vid, lines = sys.argv[1], sys.argv[2]
SR, H = 16000, 160                      # 10 ms frames
n = audio_count(vid)

def energy(track, band):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", vid, "-map", f"0:a:{track - 1}", "-vn", "-ac", "1", "-ar", str(SR),
                          "-af", band, "-f", "f32le", "-"], capture_output=True).stdout
    x = np.frombuffer(raw, np.float32)
    k = len(x) // H
    return 10 * np.log10(np.mean(x[:k * H].reshape(k, H) ** 2, axis=1) + 1e-10)

vt, gt = (2, 3) if n >= 3 else (1, 1)
print(f"{os.path.basename(vid)}: {n} audio track(s); voice from track {vt}, game sounds from track {gt}"
      + ("" if n >= 3 else "  (mixed audio: results are less sure)"))
voice = energy(vt, "highpass=f=120,lowpass=f=4000")
game = voice if gt == vt else energy(gt, "highpass=f=300,lowpass=f=3000")

def bursts(e, a, b, need=7.0):
    """runs of >=0.3 s that stand `need` dB above the quiet floor around them"""
    i0, i1 = max(0, int(a * 100)), min(len(e), int(b * 100))
    seg = e[i0:i1]
    if len(seg) < 30: return []
    floor = np.percentile(e[max(0, i0 - 600):min(len(e), i1 + 600)], 20)
    on = seg > floor + need
    out, k = [], 0
    while k < len(on):
        if on[k]:
            m = k
            while m < len(on) and (on[m] or on[m:m + 15].any()): m += 1        # bridge gaps under 150 ms
            if m - k >= 30: out.append(((i0 + k) / 100, (i0 + m) / 100))
            k = m
        else: k += 1
    return out

bad = 0
for ln in open(lines, encoding="utf-8"):
    if not ln.strip() or ln.startswith("#"): continue
    a, b, style, text = ln.rstrip("\n").split("|", 3)
    a, b = float(a), float(b)
    if style == "bg":
        hit = [x for x in bursts(game, a - 0.3, b + 0.3) if x[1] - x[0] >= 0.3]
        if not hit:
            near = bursts(game, a - 12, b + 12)
            sug = min(near, key=lambda x: abs(x[0] - a)) if near else None
            bad += 1
            print(f"SOUND  {a:8.2f}-{b:8.2f} {text[:40]!r}: no real sound here" + (f" -> nearest burst {sug[0]:.2f}-{sug[1]:.2f}" if sug else ""))
        elif abs(hit[0][0] - a) > 0.5:
            bad += 1
            print(f"SOUND  {a:8.2f}-{b:8.2f} {text[:40]!r}: sound starts at {hit[0][0]:.2f} ({hit[0][0] - a:+.2f} s)")
    else:
        i0, i1 = int(a * 100), int(b * 100)
        floor = np.percentile(voice[max(0, i0 - 300):i1 + 300], 15)
        on = voice[max(0, i0 - 60):i1] > floor + 10
        if not on.any():
            bad += 1; print(f"VOICE  {a:8.2f}-{b:8.2f} {text[:40]!r}: no voice heard in this line"); continue
        first = (max(0, i0 - 60) + int(np.argmax(on))) / 100
        if abs(first - a) > 0.35 and n >= 3:          # on mixed audio game noise fakes onsets, so only check with a clean voice track
            bad += 1; print(f"VOICE  {a:8.2f}-{b:8.2f} {text[:40]!r}: voice starts at {first:.2f} ({first - a:+.2f} s)")
print(f"{bad} line(s) to look at")
