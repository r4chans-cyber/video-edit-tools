"""Add an outro end card to a finished Short (originals are never touched).

python tools/add_outro.py <short.mp4> <card.mov> <pill|card|bubble> <out.mp4> [shift_y]
shift_y moves the card up/down in px, e.g. -1040 puts the pill (normally y 1405) just under the top text,
for Shorts whose captions or game text sit in the lower band (Part 6, Part 7 acid).

pill / bubble: card laid over the end, as long as the card file (~2 s; length unchanged, loop kept).
card:          tail as long as the card file: last frame frozen, blurred and darkened, card on top, silence under it.
Cards come from remotion/endcard_render.mjs (remotion/out/endcards/<name>.mov).
"""
import json
import subprocess
import sys

src, card, variant, out = sys.argv[1:5]
shift = int(sys.argv[5]) if len(sys.argv) > 5 else 0
def length(f):
    return float(json.loads(subprocess.check_output(
        ['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'json', f]))['format']['duration'])


dur, clen = length(src), length(card)

if variant == 'card':
    tail = clen
    fc = (f"[0:v]tpad=stop_mode=clone:stop_duration={tail},"
          f"boxblur=18:2:enable='gte(t,{dur:.3f})',eq=brightness=-0.18:saturation=0.6:enable='gte(t,{dur:.3f})'[b];"
          f"[1:v]setpts=PTS-STARTPTS+{dur:.3f}/TB[c];[b][c]overlay=eof_action=pass:format=auto[v];"
          f"[0:a]afade=t=out:st={dur - 0.25:.3f}:d=0.25,apad=whole_dur={dur + tail:.3f}[a]")
else:
    start = max(0.0, dur - clen)
    fc = (f"[1:v]setpts=PTS-STARTPTS+{start:.3f}/TB[c];[0:v][c]overlay=y={shift}:eof_action=pass:format=auto[v]")

audio = ['-map', '[a]', '-c:a', 'aac', '-b:a', '192k'] if variant == 'card' else ['-map', '0:a', '-c:a', 'copy']
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', src, '-i', card, '-filter_complex', fc, '-map', '[v]', *audio,
                '-c:v', 'libx264', '-preset', 'medium', '-crf', '17', '-pix_fmt', 'yuv420p', '-r', '60',
                '-movflags', '+faststart', out], check=True)
print('ok', out)
