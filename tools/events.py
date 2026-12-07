"""Find the moments worth watching closely, so nothing is missed (a monster peeking for 2 s, a scream).
Signals: the player's loud moments (rms.json), sudden picture changes (luma.json YDIF / YAVG jumps),
and optional extra times (e.g. Gemini's audio list of roars and music stings).
Usage: events.py <video> <dir with luma.json + rms.json> [extra times "612.5,632.5"] [--lines lines.txt] [--top N] [--grids]
(extra = Gemini's audio list of roars / music stings; --lines = timed captions start|end|style|text for reaction words)
--grids writes, per event, a 0.25 s grid of the frames (brightened) and a zoomed centre strip to <dir>/events/."""
import json, os, subprocess, sys

vid, d = sys.argv[1], sys.argv[2]
extra = [float(x) for x in sys.argv[3].split(",") if x] if len(sys.argv) > 3 and not sys.argv[3].startswith("--") else []
lines = sys.argv[sys.argv.index("--lines") + 1] if "--lines" in sys.argv else None
grids = "--grids" in sys.argv
sheets = "--sheets" in sys.argv
top = int(sys.argv[sys.argv.index("--top") + 1]) if "--top" in sys.argv else 0
L = json.load(open(os.path.join(d, "luma.json")))
R = json.load(open(os.path.join(d, "rms.json")))

ev = []
# loud: well above the surrounding 20 s (a scream stands out from talking)
for i, (t, v) in enumerate(R):
    near = sorted(x[1] for x in R[max(0, i - 20):i + 20])
    med = near[len(near) // 2]
    if v > -24 and v - med > 12 and v == max(x[1] for x in R[max(0, i - 4):i + 5]):
        ev.append((t, "loud", round(v - med)))
# picture: motion spike or brightness jump against the last 2 s
for i in range(10, len(L)):
    x = L[i]; prev = L[i - 10:i]
    ydif = x.get("YDIF", 0); yavg = x.get("YAVG", 0)
    mean_dif = sum(p.get("YDIF", 0) for p in prev) / len(prev)
    mean_avg = sum(p.get("YAVG", 0) for p in prev) / len(prev)
    if (ydif > 3 * mean_dif + 4) or abs(yavg - mean_avg) > 25:
        ev.append((x["t"], "picture", round(max(ydif - mean_dif, abs(yavg - mean_avg)))))
    # the game darkens / warps the screen while you look at a monster: a dip that comes back
    later = [p.get("YAVG", 0) for p in L[i:i + 8]]
    if i % 2 == 0 and mean_avg - min(later) > 8 and later[-1] > min(later) + 3:
        ev.append((x["t"], "darkens", round(mean_avg - min(later))))
ev += [(t, "extra", 0) for t in extra]
if lines:  # the player's reactions say where to look
    import re
    REACT = re.compile(r"\b(please|what|gone|peek|schmuck|danny|monster|run|hide|shit|fuck|oh my god|no no|help|wait)\b", re.I)
    for ln in open(lines, encoding="utf-8"):
        a, b, st, t = ln.rstrip("\n").split("|", 3)
        if st.startswith("panic") or REACT.search(t):
            ev.append((float(a) - 2, "reaction", 0))

ev.sort()
merged = []
for t, k, s in ev:  # one event per 4 s window, keep every reason
    if merged and t - merged[-1][0] < 4:
        merged[-1][1].add(k); merged[-1][2] = max(merged[-1][2], s)
    else:
        merged.append([t, {k}, s])
# rank: moments where several clues agree first; Gemini's sound times always count
rank = lambda e: 10 * len(e[1]) + min(e[2], 30) + (25 if "extra" in e[1] else 0) + (8 if "darkens" in e[1] else 0)
if top:
    merged = sorted(sorted(merged, key=rank, reverse=True)[:top])
for t, ks, s in merged:
    print(f"{int(t // 60)}:{t % 60:05.2f}  {t:8.2f}  {'+'.join(sorted(ks)):18} strength {s}")
print(len(merged), "events")

if grids:
    out = os.path.join(d, "events"); os.makedirs(out, exist_ok=True)
    for t, ks, s in merged:
        a = max(0, t - 2.0)
        # 4x4 grid, 0.25 s apart, brightened, timestamp on each frame
        vf = (f"fps=4,eq=gamma=1.35:contrast=1.12,scale=480:-2,"
              f"drawtext=text='%{{pts\\:hms\\:{a}}}':x=6:y=6:fontsize=22:fontcolor=yellow:box=1:boxcolor=black@0.6,tile=4x4")
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", f"{a}", "-t", "4", "-i", vid, "-vf", vf, "-frames:v", "1",
                        os.path.join(out, f"ev_{t:07.2f}.jpg")])
        # centre of the screen at 2x, 0.5 s apart: where a monster in a doorway or behind a pillar shows up
        vf2 = (f"fps=2,crop=iw/2:ih/2:iw/4:ih/5,eq=gamma=1.5:contrast=1.12,scale=480:-2,"
               f"drawtext=text='%{{pts\\:hms\\:{a}}}':x=6:y=6:fontsize=22:fontcolor=yellow:box=1:boxcolor=black@0.6,tile=4x2")
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", f"{a}", "-t", "4", "-i", vid, "-vf", vf2, "-frames:v", "1",
                        os.path.join(out, f"ev_{t:07.2f}_zoom.jpg")])
    print("grids in", out)

if sheets:  # every event as one row of 6 brightened frames over 4 s, 6 events per sheet: cheap enough to watch them all
    from PIL import Image, ImageDraw
    out = os.path.join(d, "events"); os.makedirs(out, exist_ok=True)
    rows = []
    for t, ks, s in merged:
        a = max(0, t - 1.5)
        f = os.path.join(out, "row.jpg")
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", f"{a}", "-t", "4", "-i", vid, "-vf",
                        "fps=2,eq=gamma=1.35:contrast=1.12,scale=320:180,tile=6x1", "-frames:v", "1", f])
        im = Image.open(f).convert("RGB"); dr = ImageDraw.Draw(im)
        for k in range(6):
            tt = a + k / 2
            dr.rectangle([k * 320, 0, k * 320 + 86, 18], fill=(0, 0, 0)); dr.text((k * 320 + 3, 3), f"{int(tt // 60)}:{tt % 60:04.1f}", fill=(255, 255, 0))
        dr.text((3, 160), "+".join(sorted(ks)), fill=(0, 255, 255))
        rows.append(im)
    for n in range(0, len(rows), 6):
        sh = Image.new("RGB", (1920, 180 * len(rows[n:n + 6])))
        for k, im in enumerate(rows[n:n + 6]): sh.paste(im, (0, 180 * k))
        sh.save(os.path.join(out, f"sheet_{n // 6 + 1:02d}.jpg"), quality=82)
    print(len(rows), "events on", (len(rows) + 5) // 6, "sheets in", out)
