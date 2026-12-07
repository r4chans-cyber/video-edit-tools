"""Brightness/motion every 0.2 s and loudness every 0.5 s of a recording, for the cut plan and flash finding.
Usage: measure.py <video> <out dir>  ->  luma.json [{t, YAVG, YDIF}], rms.json [[t, dB]]"""
import json, os, re, subprocess, sys

vid, out = sys.argv[1], sys.argv[2]
p = subprocess.run(["ffmpeg", "-v", "error", "-i", vid, "-an", "-vf", "fps=5,scale=320:-2,signalstats,metadata=print:file=-",
                    "-f", "null", "-"], capture_output=True, text=True, check=True).stdout
L, t = [], None
for ln in p.splitlines():
    m = re.search(r"pts_time:([\d.]+)", ln)
    if m:
        t = float(m[1]); L.append({"t": round(t, 3)})
    m = re.search(r"lavfi\.signalstats\.(YAVG|YDIF)=([\d.]+)", ln)
    if m and L:
        L[-1][m[1]] = float(m[2])
json.dump(L, open(os.path.join(out, "luma.json"), "w"))
p = subprocess.run(["ffmpeg", "-v", "error", "-i", vid, "-vn", "-ac", "1", "-ar", "16000",
                    "-af", "asetnsamples=8000,astats=metadata=1:reset=1,ametadata=print:key=lavfi.astats.Overall.RMS_level:file=-",
                    "-f", "null", "-"], capture_output=True, text=True, check=True).stdout
R, t = [], None
for ln in p.splitlines():
    m = re.search(r"pts_time:([\d.]+)", ln)
    if m:
        t = float(m[1])
    m = re.search(r"RMS_level=(-?[\d.]+|-inf)", ln)
    if m and t is not None:
        R.append([round(t, 2), -120.0 if m[1] == "-inf" else float(m[1])])
json.dump(R, open(os.path.join(out, "rms.json"), "w"))
print(len(L), "luma rows,", len(R), "rms rows")
