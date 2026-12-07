"""Cut one vertical Short and its caption data. Usage: make_short.py <shorts\\name.json> [...]   (SHORT_OPTS=--data: captions only)
All times are source seconds in the recording.
 premise  two lines, word^b etc. get word art (see Short.tsx)      lines  caption file, format in caplib.py
 src      recording (default Part 6)   chunks  CAP_CHUNKS transcripts for word times (Part 7 on)
 segs     [start, end, crop_center 0..1, speed=1] or {"black": seconds} to let an echo ring out; speed 2 = the "x2" roaming of the full video
 bleep    [[a, b], ...] mute the voice here under a 1 kHz beep (let the first syllable through: "fu-BEEP")
 notes    [[t, "text", seconds], ...] a lone editor note in a silent beat, no caption under it
 segs     also {"freeze": t, "dur": seconds, "cx": 0.5}: hold one frame in silence (a beat on the payoff)
 say      [t, seconds, x, y, "text"] like pin, but the thing itself speaks (warm, no brackets)
 pin      [t, seconds, x, y, "text"] a small note pinned on a thing in the picture (x, y in 1080x1920 Short pixels, bottom centre of the note)
 grade    [[t, saturation, vignette 0..1], ...] joined by straight lines; laid under the captions
 split    [t, ...] 0.14 s colour split on a hit                     muffle [[a, b], ...] held breath before a hit
 echo     [[a, b, level], ...] this bit of voice rings on            door   [doorway appears, Danny appears, steps closer, gone]
 tally    [[t, "b" barrel or "c" crate], ...] a little one joins the "[furniture wasted]" row at each throw
 reveal   t: the second line of the premise slams in here, at the payoff, not from the start
 lift     [[a, b, gamma], ...] brighten a stretch that is too dark to read (1.5 is a lot)
 weave    [start, end] the word "weave" swerves across the picture with the monster
 loop     seconds: the end melts into the footage right before the first frame, so the Short loops without a jump (one continuous clip only)
 gain     dB on voice and game, default 11.5 (aim for about -15 LUFS)
 sfx      [t, file, volume, opts] opts: rev (reversed, ends at t) low high dur
 overlay  [[t, file.mov], ...] a full-frame 1920x1080 alpha clip from the full video starting at source t (Part 8 labels, Barrel-san's face); [t, file, seconds] keeps only that long"""
import json, os, subprocess, sys
sys.path.insert(0, os.path.dirname(__file__))
import caplib

SRC, FPS = r"D:\yutub\vids\Part 6.mp4", 60
SFX, PUB, DATA = r"D:\yutub\sfx", r"D:\yutub\remotion\public", r"D:\yutub\remotion\src\shorts.json"
LOOK = "curves=all='0/0 0.05/0.03 0.14/0.25 0.33/0.54 0.68/0.84 1/1',eq=saturation=1.1"

def ramp(pts):
    """[(t, v), ...] -> ffmpeg expression, straight lines between points"""
    e = f"{pts[-1][1]}"
    for (t0, v0), (t1, v1) in reversed(list(zip(pts, pts[1:]))):
        seg = f"{v0}+({v1 - v0:.4f})*(t-{t0:.3f})/{t1 - t0:.3f}" if t1 - t0 > 0.002 else f"{v1}"
        e = f"if(lt(t,{t1:.3f}),{seg},{e})"
    return f"if(lt(t,{pts[0][0]:.3f}),{pts[0][1]},{e})"

# swear words are starred like other YouTubers do (same list as part7_work/build_p7.py); the audio gets a bleep
import re
SWEAR = [(re.compile(r"(?i)\b([a-z]*)(f)uck"), lambda m: m[1] + m[2] + "***"),
         (re.compile(r"(?i)(s)hit"), lambda m: m[1] + "***"),
         (re.compile(r"(?i)(b)itch"), lambda m: m[1] + "****"),
         (re.compile(r"(?i)(jack)(a)ss\b"), lambda m: m[1] + m[2] + "**")]
def censor(x):
    if isinstance(x, str):
        for r, sub in SWEAR: x = r.sub(sub, x)
        return x
    if isinstance(x, list): return [censor(v) for v in x]
    if isinstance(x, dict): return {k: (censor(v) if k in ("t", "text", "tag", "words") else v) for k, v in x.items()}
    return x

try:
    data = json.load(open(DATA, encoding="utf-8"))
except FileNotFoundError:
    data = {}
for cfg in sys.argv[1:]:
    name, c = os.path.splitext(os.path.basename(cfg))[0], json.load(open(cfg, encoding="utf-8"))
    src = c.get("src", SRC)
    inp, filt, lab, kept, pos = [], [], [], [], 0
    for i, seg in enumerate(c["segs"]):
        if isinstance(seg, dict) and "freeze" in seg:  # the picture holds still on one frame, the sound drops out: a beat on the payoff
            nf = round(seg["dur"] * FPS); d = nf / FPS; x = min(max(seg.get("cx", 0.5) * 1920 - 432, 0), 1056)
            inp += ["-ss", f"{seg['freeze']:.6f}", "-t", "0.1", "-i", src]
            filt.append(f"[{i}:v]trim=end_frame=1,setpts=PTS-STARTPTS,loop=loop={nf}:size=1:start=0,setpts=N/{FPS}/TB,trim=end_frame={nf},{LOOK},crop=864:1080:{x:.0f}:0,format=yuv420p,setsar=1[v{i}];"
                        f"anullsrc=r=48000:cl=stereo,atrim=end={d:.6f},asetpts=PTS-STARTPTS[s{i}]")
        elif isinstance(seg, dict):
            nf = round(seg["black"] * FPS); d = nf / FPS
            inp += ["-f", "lavfi", "-t", f"{d + .2:.4f}", "-i", f"color=black:s=864x1080:r={FPS}"]
            filt.append(f"[{i}:v]trim=end_frame={nf},setpts=PTS-STARTPTS,format=yuv420p,setsar=1[v{i}];"
                        f"anullsrc=r=48000:cl=stereo,atrim=end={d:.6f},asetpts=PTS-STARTPTS[s{i}]")
        else:
            s, e, cx, sp = (seg + [1])[:4]
            nf = round((e - s) / sp * FPS); d = nf / FPS; s = round(s * FPS) / FPS
            inp += ["-ss", f"{s:.6f}", "-t", f"{d * sp + 0.2:.6f}", "-i", src]
            x = min(max(cx * 1920 - 432, 0), 1056)
            filt.append(f"[{i}:v]setpts=(PTS-STARTPTS)/{sp},fps={FPS},trim=end_frame={nf},setpts=PTS-STARTPTS,{LOOK},crop=864:1080:{x:.0f}:0,format=yuv420p,setsar=1[v{i}];"
                        f"[{i}:a]aresample=48000,aformat=channel_layouts=stereo,asetpts=PTS-STARTPTS,{f'atempo={sp},' if sp != 1 else ''}apad,atrim=end={d:.6f},asetpts=PTS-STARTPTS,"
                        + (f"afade=t=in:d=0.012,afade=t=out:st={d - 0.012:.6f}:d=0.012" if not c.get("loop") else  # looping: no fade at the Short's own start/end (the loop melts them), but still at any cut inside
                           ",".join([f"afade=t=in:d=0.012"] * (i > 0) + [f"afade=t=out:st={d - 0.012:.6f}:d=0.012"] * (i < len(c["segs"]) - 1)) or "anull") + f"[s{i}]")
            kept.append([s, s + d * sp, sp, pos / FPS])
        lab.append(f"[v{i}][s{i}]"); pos += nf
    total = pos / FPS
    def tm(t):
        o = caplib.to_out(kept, t)
        assert o is not None, (name, t)
        return round(o, 3)

    # picture: grade the game, then fill the phone with a 4:5 slice over a blurred copy of itself
    g = [(tm(t), s, v) for t, s, v in c["grade"]]
    assert all(a[0] <= b[0] for a, b in zip(g, g[1:])), g
    shift = "".join(f",rgbashift=rh=-7:bh=7:enable='between(t,{tm(t)},{tm(t) + .14})'" for t in c.get("split", []))
    lp = c.get("loop", 0)
    if lp:
        s, e, cx = c["segs"][0][:3]; x = min(max(cx * 1920 - 432, 0), 1056); s = round(s * FPS) / FPS; lp = round(lp * FPS) / FPS; i = len(c["segs"])
        inp += ["-ss", f"{s - lp:.6f}", "-t", f"{lp + 0.2:.6f}", "-i", src]
        filt.append("".join(lab) + f"concat=n={len(lab)}:v=1:a=1[vm][am];"
                    f"[{i}:v]setpts=PTS-STARTPTS,fps={FPS},trim=end_frame={round(lp * FPS)},setpts=PTS-STARTPTS,{LOOK},crop=864:1080:{x:.0f}:0,format=yuv420p,setsar=1,settb=1/{FPS}[vl];"
                    f"[{i}:a]aresample=48000,aformat=channel_layouts=stereo,asetpts=PTS-STARTPTS,apad,atrim=end={lp:.6f},asetpts=PTS-STARTPTS[al];"
                    f"[vm]settb=1/{FPS}[vn];[vn][vl]xfade=transition=fade:duration={lp:.6f}:offset={total - lp:.6f}[vc];[am][al]acrossfade=d={lp:.6f}:c1=qsin:c2=qsin[ac]")
    else:
        filt.append("".join(lab) + f"concat=n={len(lab)}:v=1:a=1[vc][ac]")
    lift = ""
    for a, b, k in c.get("lift", []):  # fades in and out, so it never blinks
        gm = ramp([(tm(a), 1), (tm(a) + .25, k), (tm(b) - .25, k), (tm(b), 1)])
        lift += f",eq=gamma='{gm}':contrast='1+({gm}-1)*0.5':eval=frame"
    filt.append(f"[vc]null{lift},eq=saturation='{ramp([(t, s) for t, s, _ in g])}':eval=frame,"
                f"vignette=angle='0.02+0.30*({ramp([(t, v) for t, _, v in g])})':eval=frame{shift},split[f0][b0];"
                "[b0]crop=608:1080,scale=108:192,gblur=sigma=7,scale=1080:1920:flags=bicubic,eq=brightness=-0.10:saturation=0.8[bg];"
                "[f0]scale=1080:1350:flags=lanczos[fg0];")
    # full-frame clips from the full video (labels on Danny, Barrel-san's face), cut to the same slice as the gameplay under them
    ovs, o0 = c.get("overlay", []), len(c["segs"]) + bool(lp) + len(c["sfx"])
    for j, (t, f, *_) in enumerate(ovs):
        cx = next(sg[2] for sg in c["segs"] if isinstance(sg, list) and sg[0] <= t < sg[1])
        filt[-1] += (f"[{o0 + j}:v]format=rgba,crop=864:1080:{min(max(cx * 1920 - 432, 0), 1056):.0f}:0,scale=1080:1350:flags=lanczos,format=yuva420p[ov{j}];"
                     f"[fg{j}][ov{j}]overlay=0:0:eof_action=pass[fg{j + 1}];")
    filt[-1] += f"[bg][fg{len(ovs)}]overlay=0:335,format=yuv420p[v]"

    # sound: voice and game, held breaths, echoes, then the effects as layers
    mu, ec = c.get("muffle", []), c.get("echo", [])
    inside = "+".join(f"between(t,{tm(a)},{tm(b)})" for a, b in mu) or "0"
    filt.append(f"[ac]volume={c.get("gain", 11.5)}dB,alimiter=limit=0.84:attack=3:release=80:level=disabled,asplit={2 + len(ec)}[d][m]" + "".join(f"[e{i}]" for i in range(len(ec))))
    bl = "+".join(f"between(t,{tm(a)},{tm(b)})" for a, b in c.get("bleep", [])) or "0"
    filt.append(f"[d]volume='if({inside}+{bl},0,1)':eval=frame[dry];[m]lowpass=f=320,lowpass=f=320,volume='if({inside},0.9,0)':eval=frame[muf]")
    mix = ["[dry]", "[muf]"]
    if c.get("bleep"):  # same tone and level as tools/bleep.py (about -20 dB, halved on user request)
        filt.append(f"aevalsrc='0.1*sin(2*PI*1000*t)*({bl})':s=48000:c=stereo:d={total:.3f}[bp]"); mix.append("[bp]")
    for i, (a, b, lv) in enumerate(ec):
        a, b = tm(a), tm(b)
        filt.append(f"[e{i}]atrim={a}:{b},asetpts=PTS-STARTPTS,afade=t=out:st={b - a - .06:.3f}:d=0.06,highpass=f=180,apad=pad_dur=2,"
                    f"aecho=0.9:0.9:130|260|400|560|740|950:0.8|0.66|0.52|0.4|0.28|0.18,lowpass=f=4200,volume={lv},adelay={round(a * 1000)}:all=1[t{i}]")
        mix.append(f"[t{i}]")
    n = len(c["segs"]) + bool(lp)
    for i, (t, f, vol, *o) in enumerate(c["sfx"]):
        o, t, chain = (o or [{}])[0], tm(t), "aresample=48000,aformat=channel_layouts=stereo"
        inp += ["-i", os.path.join(SFX, f)]
        if "dur" in o: chain += f",atrim=0:{o['dur']},afade=t=in:d=0.3,afade=t=out:st={o['dur'] - .08}:d=0.08"
        if o.get("low"): chain += ",lowpass=f=160"
        if o.get("high"): chain += ",highpass=f=150"
        if o.get("rev"): chain += ",atrim=0:1.2,areverse,afade=t=in:d=0.9"; t = max(0, t - 1.2)
        filt.append(f"[{n + i}:a]{chain},volume={vol},adelay={round(t * 1000)}:all=1[x{i}]"); mix.append(f"[x{i}]")
    for t, f, *du in c.get("overlay", []):  # optional 3rd value: seconds to keep (stop a tracked label before it slides off the slice)
        inp += ["-itsoffset", f"{tm(t):.4f}", *(["-t", f"{du[0]}"] if du else []), "-i", f]
    filt.append("".join(mix) + f"amix=inputs={len(mix)}:normalize=0:duration=longest,apad,atrim=0:{total:.6f},{"anull" if lp else f"afade=t=out:st={total - .03:.3f}:d=0.03"},alimiter=limit=0.89:level=disabled[a]")

    if "--data" not in os.environ.get("SHORT_OPTS", ""):
        subprocess.run(["ffmpeg", "-nostdin", "-v", "error", "-y", *inp, "-filter_complex", ";".join(filt), "-map", "[v]", "-map", "[a]",
                        "-c:v", "h264_nvenc", "-preset", "p6", "-rc", "vbr", "-cq", "17", "-b:v", "0", "-g", "30",
                        "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "320k", "-movflags", "+faststart", os.path.join(PUB, f"{name}.mp4")], check=True)
    if c.get("chunks"):
        os.environ["CAP_CHUNKS"] = c["chunks"]
    caps, lost = caplib.build([os.path.join(os.path.dirname(cfg) or ".", c["lines"])], kept, total, hold=0.6)
    assert not lost, lost
    data[name] = dict(video=f"{name}.mp4", duration=total, premise=censor(c["premise"]), captions=censor(caps))
    if "notes" in c:
        data[name]["notes"] = [dict(text=censor(x), a=tm(t), b=round(tm(t) + du, 3)) for t, x, du in c["notes"]]
    if "say" in c:  # a thing in the picture talks back (Part 8: Barrel-san), same fields as pin, no brackets
        t, du, x, y, text, *st = c["say"]  # optional 6th: "danny" = Danny's own red Creepster line, like the full video's labels
        data[name]["say"] = dict(a=tm(t), b=round(tm(t) + du, 3), x=x, y=y, text=text, style=(st or ["thing"])[0])
    if "pin" in c:
        t, du, x, y, text = c["pin"]
        data[name]["pin"] = dict(a=tm(t), b=round(tm(t) + du, 3), x=x, y=y, text=text)
    fast = [[round(o, 3), round(o + (e - s) / v, 3)] for s, e, v, o in kept if v > 1]
    if fast:
        data[name]["fast"] = fast
    if "door" in c:
        data[name]["door"] = [tm(t) for t in c["door"]]
    if "reveal" in c:
        data[name]["reveal"] = tm(c["reveal"])
    if "weave" in c:
        data[name]["weave"] = [tm(t) for t in c["weave"]]
    if lp:
        data[name]["loop"] = lp
    if "tally" in c:
        data[name]["tally"] = [[tm(t), k] for t, k in c["tally"]]
    print(name, f"{total:.2f}s", len(caps), "captions")
json.dump(data, open(DATA, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
