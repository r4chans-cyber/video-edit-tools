"""Lets Claude "watch" a stretch of video: timestamped frame grids, one image per 12 frames.
Usage: look.py <video> <start s> <end s> [step s=1] [out dir=D:/yutub/look]
Each grid is 4 x 3 frames, 480 px wide each, with the source time printed on every frame.
Read the grids in order with the transcript beside them. Step 0.25-0.5 for a scare, 2-5 for a scan."""
import os, subprocess, sys

vid, a, b = sys.argv[1], float(sys.argv[2]), float(sys.argv[3])
step = float(sys.argv[4]) if len(sys.argv) > 4 else 1.0
out = sys.argv[5] if len(sys.argv) > 5 else r"D:\yutub\look"
os.makedirs(out, exist_ok=True)
label = r"drawtext=fontfile='C\:/Windows/Fonts/consola.ttf':text='%{eif\:floor(t/60)\:d}\:%{eif\:mod(t,60)\:d\:2}.%{eif\:mod(t*10,10)\:d}':x=6:y=6:fontsize=26:fontcolor=yellow:box=1:boxcolor=black@0.7"
# -ss before -i resets t to 0, so shift it back with setpts to print the source time
vf = f"fps=1/{step},setpts=PTS+{a}/TB,scale=480:-2,eq=gamma=1.6,{label},tile=4x3:padding=4:color=black"
n = subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", str(a), "-t", str(b - a), "-i", vid, "-vf", vf,
                    "-fps_mode", "vfr", os.path.join(out, f"look_{int(a)}_%02d.jpg")], check=True)
files = sorted(f for f in os.listdir(out) if f.startswith(f"look_{int(a)}_"))
print("\n".join(os.path.join(out, f) for f in files))
