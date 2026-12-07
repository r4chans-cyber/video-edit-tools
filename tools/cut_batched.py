"""Like cut.py, for long plans: cuts in batches (PCM audio), then joins. Usage: cut_batched.py <plan.json> <out.mp4>"""
import json, os, subprocess, sys
SRC, FPS, B = os.environ.get("SRC", r"D:\yutub\vids\Part 6.mp4"), 60, 18  # SRC = recording (Part 7 on)
plan, out = json.load(open(sys.argv[1])), sys.argv[2]
tmp = os.path.join(os.path.dirname(out), "parts"); os.makedirs(tmp, exist_ok=True)
smap, pos, rows = [], 0, []
for s, e, v, *_ in plan["kept"]:
    if e - s < 0.05: continue
    a = round(s * FPS); n = round((e - s) * FPS / v)
    rows.append((a / FPS, n, v)); smap.append([round(a / FPS, 4), round(a / FPS + n * v / FPS, 4), v, pos / FPS]); pos += n
files = []
for b in range(0, len(rows), B):
    inp, filt, lab = [], [], []
    for i, (s, n, v) in enumerate(rows[b:b + B]):
        d = n / FPS
        inp += ["-ss", f"{s:.6f}", "-t", f"{d * v + 0.2:.6f}", "-i", SRC]
        tempo = f"atempo={v}," if v != 1 else ""
        filt.append(f"[{i}:v]setpts=(PTS-STARTPTS)/{v},fps={FPS},trim=end_frame={n},setpts=PTS-STARTPTS[v{i}];"
                    f"[{i}:a]aresample=48000,asetpts=PTS-STARTPTS,{tempo}apad,atrim=end={d:.6f},asetpts=PTS-STARTPTS,"
                    f"afade=t=in:d=0.012,afade=t=out:st={d - 0.012:.6f}:d=0.012[a{i}]")
        lab.append(f"[v{i}][a{i}]")
    filt.append("".join(lab) + f"concat=n={len(lab)}:v=1:a=1[v][a]")
    f = os.path.join(tmp, f"p{b:04d}.mov"); files.append(f)
    subprocess.run(["ffmpeg", "-v", "error", "-y", *inp, "-filter_complex", ";".join(filt), "-map", "[v]", "-map", "[a]",
                    "-c:v", "h264_nvenc", "-preset", "p5", "-rc", "vbr", "-cq", "16", "-b:v", "0", "-g", "60", "-bf", "0",
                    "-pix_fmt", "yuv420p", "-c:a", "pcm_s16le", "-video_track_timescale", "60000", f], check=True)
    nf = int(subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v", "-show_entries", "stream=nb_frames", "-of", "csv=p=0", f],
                            capture_output=True, text=True).stdout.strip().strip(","))
    want = sum(r[1] for r in rows[b:b + B])
    print(b, nf, want, "OK" if nf == want else "MISMATCH", flush=True)
    assert nf == want
open(os.path.join(tmp, "list.txt"), "w").write("".join(f"file '{os.path.basename(f)}'\n" for f in files))
subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", os.path.join(tmp, "list.txt"), "-c", "copy", out], check=True)
json.dump(dict(kept=smap, total=pos / FPS), open(out + ".map.json", "w"), indent=0)
print("total", pos / FPS, pos, "frames")
