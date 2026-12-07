"""Teaser -> intro transition the user picked (2026-12-05, demo #3): slow dip to black, short black pause, fade in.
Runs on the finished video, so captions move with the picture. Usage: dip_join.py <in.mp4> <teaser end seconds> <out.mp4>"""
import subprocess, sys
src, T, out = sys.argv[1], float(sys.argv[2]), sys.argv[3]
OUT, PAUSE, IN = 0.6, 0.3, 0.7
dur = lambda f: float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", f],
                                     capture_output=True, text=True).stdout)
F = (f"[0:v]split[a][b];[a]trim=0:{T},setpts=PTS-STARTPTS,fade=t=out:st={T - OUT}:d={OUT},tpad=stop_duration={PAUSE}:color=black[va];"
     f"[b]trim=start={T},setpts=PTS-STARTPTS,fade=t=in:d={IN}[vb];"
     f"[0:a]asplit[x][y];[x]atrim=0:{T},asetpts=PTS-STARTPTS,afade=t=out:st={T - OUT}:d={OUT},apad=pad_dur={PAUSE}[xa];"
     f"[y]atrim=start={T},asetpts=PTS-STARTPTS,afade=t=in:d={IN}[ya];[va][xa][vb][ya]concat=n=2:v=1:a=1[v][a]")
subprocess.run(["ffmpeg", "-hide_banner", "-loglevel", "warning", "-y", "-i", src, "-filter_complex", F, "-map", "[v]", "-map", "[a]",
                "-c:v", "h264_nvenc", "-preset", "p6", "-tune", "hq", "-rc", "vbr", "-cq", "20", "-b:v", "0", "-maxrate", "26M", "-bufsize", "52M",
                "-g", "60", "-pix_fmt", "yuv420p", "-color_primaries", "bt709", "-color_trc", "bt709", "-colorspace", "bt709",
                "-c:a", "aac", "-b:a", "256k", "-movflags", "+faststart", out], check=True)
assert abs(dur(out) - (dur(src) + PAUSE)) < 0.1, (dur(src), dur(out))  # only the black pause is added
print("wrote", out, round(dur(out), 2))
