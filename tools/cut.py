"""Cut + retime Part 6 from a plan. Usage: cut.py <plan.json> <out.mp4> [src_from src_to]
plan["kept"] rows are [source start, source end, speed, ...]. Every segment is snapped to whole
output frames, and the exact source->output map is saved next to the video as <out>.map.json."""
import json, subprocess, sys

SRC, FPS = r"D:\yutub\vids\Part 6.mp4", 60
GAIN_DB = 13  # source sits near -30 LUFS
plan, out = json.load(open(sys.argv[1])), sys.argv[2]
lo, hi = (float(sys.argv[3]), float(sys.argv[4])) if len(sys.argv) > 4 else (0, 1e9)

inputs, filt, labels, smap, pos = [], [], [], [], 0
for s, e, speed, *_ in plan["kept"]:
    s, e = max(s, lo), min(e, hi)
    if e - s < 0.05:
        continue
    a = round(s * FPS)
    n = round((e - s) * FPS / speed)             # output frames
    src_s, dur = a / FPS, n * speed / FPS
    i = len(labels)
    inputs += ["-ss", f"{src_s:.6f}", "-t", f"{dur + 0.2:.6f}", "-i", SRC]
    filt.append(f"[{i}:v]setpts=(PTS-STARTPTS)/{speed},fps={FPS},trim=end_frame={n},setpts=PTS-STARTPTS[v{i}]")
    d = n / FPS
    tempo = f"atempo={speed}," if speed != 1 else ""
    filt.append(f"[{i}:a]aresample=48000,asetpts=PTS-STARTPTS,{tempo}apad,atrim=end={d:.6f},asetpts=PTS-STARTPTS,"
                f"afade=t=in:d=0.012,afade=t=out:st={d - 0.012:.6f}:d=0.012[a{i}]")
    labels.append(f"[v{i}][a{i}]")
    smap.append([round(src_s, 4), round(src_s + dur, 4), speed, round(pos / FPS, 4)])
    pos += n
filt.append("".join(labels) + f"concat=n={len(labels)}:v=1:a=1[v][ac]")
filt.append(f"[ac]volume={GAIN_DB}dB,alimiter=limit=0.84:attack=3:release=80:level=disabled[a]")
subprocess.run(["ffmpeg", "-hide_banner", "-loglevel", "warning", "-y", *inputs,
                "-filter_complex", ";".join(filt), "-map", "[v]", "-map", "[a]",
                "-c:v", "h264_nvenc", "-preset", "p6", "-rc", "vbr", "-cq", "18", "-b:v", "0",
                "-g", "30", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "256k",
                "-movflags", "+faststart", out], check=True)
json.dump(dict(kept=smap, total=pos / FPS), open(out + ".map.json", "w"), indent=1)
print(f"{len(labels)} segments, {pos / FPS:.3f}s")
