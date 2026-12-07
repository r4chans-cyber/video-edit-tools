# finish_short.sh <render.mp4> <mix.mp4> "<final name>"  : picture from the render, sound from the mix, plus a phone copy. PART="Part 7" in front picks the episode folder (default Part 6). Keeps the previous version once.
D="/d/yutub/final/${PART:-Part 6}/Shorts"; mkdir -p "$D/phone copies"
[ -f "$D/$3.mp4" ] && [ ! -f "$D/old version/$3.mp4" ] && mkdir -p "$D/old version" && mv "$D/$3.mp4" "$D/old version/$3.mp4"
ffmpeg -nostdin -v error -y -i "$1" -i "$2" -map 0:v -map 1:a -c copy -movflags +faststart "$D/$3.mp4"
ffmpeg -nostdin -v error -y -i "$D/$3.mp4" -c:v h264_nvenc -preset p6 -rc vbr -b:v 6M -maxrate 9M -bufsize 12M -pix_fmt yuv420p -c:a aac -b:a 192k -movflags +faststart "$D/phone copies/$3.mp4"
for f in "$D/$3.mp4" "$D/phone copies/$3.mp4"; do
  ffmpeg -nostdin -v error -i "$f" -f null - 2>&1 | head -3
  ffprobe -v error -show_entries format=duration,size:stream=codec_name,width,height,r_frame_rate,duration -of compact=p=0 "$f"
done
