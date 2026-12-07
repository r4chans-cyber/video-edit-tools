"""Corrected lines + cut map -> remotion/src/episode.json. Usage: build_episode.py <map.json>
Warnings and sounds in that file are placed later by compose_full.py."""
import json, os, sys
sys.path.insert(0, os.path.dirname(__file__))
import caplib

m = json.load(open(sys.argv[1]))
kept, total = m["kept"], m["total"]
# the cold open (full\teaser.json) is joined on afterwards, so it only counts for the on-screen length
tz = os.path.join(os.path.dirname(os.path.abspath(sys.argv[1])), "teaser.json")
whole = total + (json.load(open(tz))["len"] if os.path.exists(tz) else 0)
length = f"{int(whole // 60)}:{int(whole % 60):02d}"

# all times below are SOURCE seconds. flashes = first frame that starts going white
FLASHES = [243.50, 259.55, 1458.5, 1469.4, 1869.95, 1881.95, 3190.8, 3209.9, 3463.5]
SFX = [(t, "boom.wav", 0.45) for t in FLASHES] + [  # scares and punchlines only
    (202.90, "heartbeat.wav", 0.32), (226.60, "ding.wav", 0.16), (302.60, "impact.wav", 0.35),
    (491.00, "scratch.wav", 0.35), (575.90, "impact.wav", 0.40),
    (790.3, "impact.wav", 0.30), (1280.0, "impact.wav", 0.32), (1295.5, "heartbeat.wav", 0.28), (1373.0, "boom.wav", 0.30),
    (1662.3, "scare_sting.wav", 0.20), (1709.5, "heartbeat.wav", 0.30), (1757.2, "impact.wav", 0.30),
    (1935.6, "scratch.wav", 0.28), (1980.8, "impact.wav", 0.35), (1995.1, "scare_sting.wav", 0.22), (2004.6, "ding.wav", 0.20),
    (2177.5, "ding.wav", 0.18), (2447.5, "drone.wav", 0.25), (2513.0, "scare_sting.wav", 0.18),
    (2901.0, "ding.wav", 0.20), (2930.7, "pop.wav", 0.30), (3108.2, "pop.wav", 0.28), (3148.4, "whoosh.wav", 0.22),
    (3356.3, "impact.wav", 0.28),
]
NOTES = [  # rare editor's side comments: source time, seconds on screen, text, number to count to / fixed big text
    (225.10, 3.6, "DEATHS PREDICTED", 2_000_100_000),
    (1005.0, 3.0, "TIMES LOST", 3),
    (1061.6, 3.0, "TIMES LOST", 5),
    (1242.0, 3.0, "TIMES LOST", 7),
    (1840.6, 3.4, "VIDEO LENGTH", length),
    (2177.35, 1.9, "2 SECOND REST", "AS PROMISED"),
    (2900.2, 3.2, "PEEK LEVEL", 3000),
]
out = lambda t: caplib.to_out(kept, t)
caps, lost = caplib.build([r"D:\yutub\part6_work\p10\lines.txt", r"D:\yutub\part6_work\full\lines_rest.txt"], kept, total)
if lost: print("CUT OUT:", lost)
for t, *_ in SFX + NOTES: assert out(t) is not None, ("in a cut", t)
data = dict(duration=total, captions=caps,
            notes=[dict(t=round(out(t), 3), dur=d, text=x, **({"countTo": n} if isinstance(n, int) else {"big": n})) for t, d, x, n in NOTES],
            warns=[round(max(0, out(t) - 5), 3) for t in FLASHES],
            sfx=[dict(t=round(out(t), 3), file=f, vol=v) for t, f, v in sorted(SFX)])
json.dump(data, open(r"D:\yutub\remotion\src\episode.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print(f"{len(caps)} captions, {len(data['sfx'])} sounds, {length}; warnings at", [f"{int(w//60)}:{w%60:04.1f}" for w in data["warns"]])
