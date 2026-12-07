"""Which audio track to listen to. Since 2026-12-06 OBS records 3 tracks: 1 = mix, 2 = the user's mic only, 3 = game only.
Speech tools (Whisper) should hear track 2 when it exists, so game voices and screams never end up in the captions.
TRACK=1/2/3 in the environment forces a track. Old one-track recordings (Part 1-7 .mp4) just use their only track."""
import json, os, subprocess

def audio_count(path):
    r = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "a", "-show_entries", "stream=index", "-of", "json", path],
                       capture_output=True, text=True)
    try:
        return len(json.loads(r.stdout).get("streams", []))
    except ValueError:
        return 1

def voice_map(path):
    """ffmpeg arguments (put after -i) that pick the voice track."""
    want = os.environ.get("TRACK")
    n = audio_count(path)
    t = int(want) if want else (2 if n >= 2 else 1)
    t = min(t, max(n, 1))
    print(f"[audio] {os.path.basename(path)}: {n} audio track(s), listening to track {t}", flush=True)
    return ["-map", f"0:a:{t - 1}"]

LOW = 0.5   # Whisper less sure than this about a word: flag it (gibberish, mic dropout, a noise turned into a word)
