"""Quick 460p preview in ONE pass: teaser dip-to-black join (same as dip_join.py) + scale, fast NVENC.
For previews only; the full video still goes through dip_join.py + bleep.py.
Usage: fast_preview.py <composed.mp4> <teaser end seconds> <out.mp4>"""
import subprocess, sys
src, T, out = sys.argv[1], float(sys.argv[2]), sys.argv[3]
OUT, PAUSE, IN = 0.6, 0.3, 0.7
F = (f"[0:v]split[a][b];[a]trim=0:{T},setpts=PTS-STARTPTS,fade=t=out:st={T - OUT}:d={OUT},tpad=stop_duration={PAUSE}:color=black[va];"
     f"[b]trim=start={T},setpts=PTS-STARTPTS,fade=t=in:d={IN}[vb];"
     f"[0:a]asplit[x][y];[x]atrim=0:{T},asetpts=PTS-STARTPTS,afade=t=out:st={T - OUT}:d={OUT},apad=pad_dur={PAUSE}[xa];"
     f"[y]atrim=start={T},asetpts=PTS-STARTPTS,afade=t=in:d={IN}[ya];[va][xa][vb][ya]concat=n=2:v=1:a=1[vc][a];[vc]scale=-2:460[v]")
subprocess.run(["ffmpeg", "-hide_banner", "-loglevel", "warning", "-y", "-i", src, "-filter_complex", F, "-map", "[v]", "-map", "[a]",
                "-c:v", "h264_nvenc", "-preset", "p1", "-cq", "30", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "128k",
                "-movflags", "+faststart", out], check=True)
print("wrote", out)
