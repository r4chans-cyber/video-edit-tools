"""Shared: corrected caption lines (source times) + cut map -> timed captions (output times).

Line format:  start|end|style[+fx]|text
 styles  normal panic whisper joke epic read flat bg (not the player: game screams etc.)
 fx      tremble dim sink sing peek punch swagger beg run tired bounce wide flicker rise slam wobble echo
 marks   *word accent   word^1..^3 building fear   word^? editor is confused   word^k / word^w black / white ink
         word^x crossed out   word^~ held vowel   word^s muttered small   text ending in [tag] = small tag above
         word^b wooden barrel   word^p ^q ^c pecan pie (whole, half, crumbs)   word^d goes dark   word^4 ^5 ^6 tastier and tastier
 Plain captions are white. Colour only where a word gets its own effect.
"""
import difflib, json, os, re

norm = lambda w: re.sub(r"[^a-z0-9']", "", w.lower())

KEYS = ("fix", "plain", "swear", "noprompt", "um", "gap", "bare")  # fix = re-listened per line (realign)

def load_pools():
    # CAP_CHUNKS = transcript files separated by ";" (Part 7 on); unset = Part 6's files
    env = os.environ.get("CAP_CHUNKS")
    files = env.split(";") if env else (r"D:\yutub\part6_work\p10\whisper_chunks.json", r"D:\yutub\part6_work\full\chunks_600_3525.json")
    pools = []
    for f in files:
        ch = json.load(open(f, encoding="utf-8"))
        for k in KEYS:
            p = [(norm(w["w"]), w["s"]) for r in ch for w in r.get(k, [])]
            if p:
                pools.append(p)
    if not env:
        old = json.load(open(r"D:\yutub\part6_work\part6_transcript.json", encoding="utf-8"))
        pools.append([(norm(w["text"]), w["start"]) for s in old["segments"] for w in s["words"]])
    return pools

def word_times(pools, words, a, b):
    """Start times from whichever transcript matches the corrected text best; gaps are interpolated."""
    best, keys = {}, [norm(w) for w in words]
    for pool in pools:
        win = [x for x in pool if a - 0.3 <= x[1] <= b]
        sm = difflib.SequenceMatcher(None, keys, [x[0] for x in win], autojunk=False)
        hit = {i + k: win[j + k][1] for i, j, n in sm.get_matching_blocks() for k in range(n)}
        if len(hit) > len(best):
            best = hit
    n = len(words)
    best.setdefault(0, a)
    known = {-1: a, **best, n: b}
    known[0] = max(a, best[0])
    out, ks = [], sorted(known)
    for i in range(n):
        if i in known:
            t = known[i]
        else:
            lo, hi = max(k for k in ks if k < i), min(k for k in ks if k > i)
            t = known[lo] + (known[hi] - known[lo]) * (i - lo) / (hi - lo)
        out.append(max(t, out[-1] if out else a))
    return out

def to_out(kept, t):
    for s, e, v, o in kept:
        if s <= t <= e:
            return o + (t - s) / v
    return None

# word art: b wooden barrel   p / q / c pecan pie whole, half eaten, crumbs   d goes dark   4 5 6 tastier and tastier
ART = {"b": "barrel", "p": "pie", "q": "pie2", "c": "pie3", "d": "dark", "4": "tasty1", "5": "tasty2", "6": "tasty3"}
MARK = {**{k: {"art": v} for k, v in ART.items()}, "?": {"huh": True}, "k": {"ink": "black"}, "w": {"ink": "white"}, "x": {"strike": True}, "~": {"long": True}, "s": {"small": True}}
STYLES = "normal panic whisper joke epic read flat bg danny".split()
FX = "tremble dim sink sing peek punch swagger beg run tired bounce wide flicker rise slam wobble echo".split()

def build(files, kept, total, hold=0.45):
    pools, caps, lost = load_pools(), [], []
    rows = []
    for f in files:
        for ln in open(f, encoding="utf-8"):
            if ln.strip() and not ln.startswith("#"):
                a, b, style, text = ln.rstrip("\n").split("|", 3)
                rows.append((float(a), float(b), style, text))
    for a, b, style, text in sorted(rows):
        oa = to_out(kept, a)
        if oa is None:
            # a line that starts a hair before its segment still belongs to it
            oa = next((o for s, e, v, o in kept if 0 < s - a < 0.35 and b > s + 0.2), None)
        if oa is None:
            if kept[0][0] < a < kept[-1][1]:
                lost.append((a, text))
            continue
        ob = to_out(kept, b) or min(oa + (b - a), total)
        tag = re.search(r"\s*\[([^\]]+)\]$", text)
        tagtxt, tagfix = (tag[1] if tag else None), None
        if tag:
            text = text[:tag.start()]
            at = re.search(r"@(\d+(?:\.\d+)?)$", tagtxt)   # "[found what?@195.0]": pop at that SOURCE second instead of after the line
            if at:
                tagtxt, tagfix = tagtxt[:at.start()].rstrip(), to_out(kept, float(at[1]))
        style, _, fx = style.partition("+")
        assert style in STYLES and (not fx or fx in FX), (a, style, fx)
        marks, ws = [], []
        for w in text.split():
            mk = {}
            if w.startswith("*"):
                w, mk = w[1:], {"pop": True}
            say = None
            m = re.search(r"\^\{=([^}]+)\}$", w)                  # held word spelled as said: okay^{=okaaay} (matched as "okay", shown stretched)
            if m:
                w, say, mk = w[:m.start()], m[1], {**mk, "long": True}
            m = re.search(r"\^\{(\w+)\}$", w)                     # word effect by name: merciful^{holy}, Boom.^{shake}
            if m:
                w, mk = w[:m.start()], {**mk, "wfx": m[1]}
            m = re.search(r"\^([123456?kwx~sbpqcd])$", w)
            if m:
                w = w[:-2]
                mk = {**mk, **(MARK.get(m[1]) or {"lvl": int(m[1])})}
            assert "^" not in w and "*" not in w, (a, w)
            ws.append(w); marks.append({**mk, "say": say} if say else mk)
        ts = [(to_out(kept, t) or oa) - oa for t in word_times(pools, ws, a, b)]
        ws = [k.pop("say", w) for w, k in zip(ws, marks)]
        for i in range(1, len(ts)):
            ts[i] = max(ts[i], ts[i - 1])
        caps.append(dict(start=round(oa, 3), end=ob, style=style, **({"fx": fx} if fx else {}), **({"tag": tagtxt} if tag else {}), **({"tagFix": round(tagfix, 3)} if tagfix is not None else {}),
                         words=[dict(t=w, s=round(max(0, t), 3), **k) for w, t, k in zip(ws, ts, marks)]))
    caps.sort(key=lambda c: c["start"])
    for i, c in enumerate(caps):  # linger a little, never overlap the next line
        nxt = caps[i + 1]["start"] if i + 1 < len(caps) else total
        end = c["end"] + hold
        if c.get("tag") and not c["tag"].startswith(">"):
            # the editor reacts after the sentence, not during it; longer notes stay longer to be read (user, 2026-12-05)
            fix = c.pop("tagFix", None)
            c["tagAt"] = fix if fix is not None else round(c["start"] + c["words"][-1]["s"] + 0.5, 3)
            c["tagDur"] = round(max(2.2, 1.0 + len(c["tag"]) / 15), 2)
            end = max(end, c["tagAt"] + c["tagDur"])
        c["end"] = round(min(end, nxt, total), 3)
    return caps, lost

