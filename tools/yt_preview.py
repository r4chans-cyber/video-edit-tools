"""Show 1080x1920 Short frames the way the YouTube app shows them.  yt_preview.py <owner|viewer> <out.jpg> <frame.png> [...]
The buttons come from a real phone screenshot (907x2000; the video is drawn at scale 0.885 from x -24, y 90)."""
import sys, cv2, numpy as np
view, out, *frames = sys.argv[1:]
ui = cv2.resize(cv2.imread(r"D:\yutub\tools\yt_ui.jpg"), (907, 2000), interpolation=cv2.INTER_AREA)
def light(dst, y, src):  # white icons over the picture
    a = np.clip((src.max(axis=2, keepdims=True).astype(float) - 110) / 90, 0, 1)
    h, w = src.shape[:2]; d = dst[y[0]:y[0] + h, y[1]:y[1] + w]; d[:] = (d * (1 - a) + src * a).astype(np.uint8)
def pill(s, x0, y0, x1, y1, text):
    o = s.copy(); r = (y1 - y0) // 2
    cv2.rectangle(o, (x0 + r, y0), (x1 - r, y1), (70, 70, 70), -1)
    for x in (x0 + r, x1 - r): cv2.circle(o, (x, y0 + r), r, (70, 70, 70), -1)
    s[:] = cv2.addWeighted(o, .75, s, .25, 0)
    cv2.putText(s, text, (x0 + 40, y0 + r + 9), cv2.FONT_HERSHEY_SIMPLEX, .85, (255, 255, 255), 2, cv2.LINE_AA)
shots = []
for f in frames:
    im = cv2.resize(cv2.imread(f), None, fx=.885, fy=.885, interpolation=cv2.INTER_AREA)
    s = ui.copy(); s[90:1788] = im[:1698, 24:931]
    light(s, (100, 700), ui[100:190, 700:890]); light(s, (930, 785), ui[930:1745, 785:880])
    dy = 0 if view == "owner" else 198
    s[1410 + dy:1492 + dy, 36:118] = np.where(np.hypot(*np.mgrid[-41:41, -41:41])[..., None] < 39, ui[1410:1492, 36:118], s[1410 + dy:1492 + dy, 36:118])
    light(s, (1425 + dy, 130), ui[1425:1480, 130:335]); light(s, (1505 + dy, 36), ui[1505:1560, 36:715])
    if view == "owner":
        pill(s, 38, 1317, 374, 1394, "Promote"); pill(s, 347, 1413, 517, 1489, "Stats"); pill(s, 38, 1644, 752, 1740, "Share your video")
        light(s, (1570, 36), ui[1570:1620, 36:360])
    else:
        pill(s, 38, 1515, 460, 1590, "Related video")
    shots.append(cv2.resize(s[:1860], None, fx=.5, fy=.5, interpolation=cv2.INTER_AREA))
cv2.imwrite(out, np.hstack(shots), [cv2.IMWRITE_JPEG_QUALITY, 92])
