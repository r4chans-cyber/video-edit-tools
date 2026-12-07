"""Technique test on a copy of the teaser: colour drain + vignette as the monster charges, muffled 'held breath' before the hit,
layered hit, echo on the last 'NO!' ringing over black. Only ffmpeg and D:/yutub/sfx."""
import subprocess
SRC="../full/teaser_b.mov"; HIT=9.05; NO=10.27; CUT=10.95; END=11.9
k=f"clip((t-8.2)/1.4,0,1)"                       # 0 -> 1 while the monster charges
LIFT="curves=all='0/0 0.07/0.075 0.15/0.22 0.35/0.48 0.7/0.8 1/1'"
# grade goes on the gameplay only; captions are laid on top afterwards so they keep their colour
v=(f"[0:v]trim=0:5,setpts=PTS-STARTPTS,format=yuv420p,setsar=1[p0];"
   f"[4:v]setpts=PTS-STARTPTS+5/TB,{LIFT},"
   f"eq=saturation='1-0.6*{k}':brightness='0.015*{k}':eval=frame,"
   f"vignette=angle='PI/30+PI/13*{k}':eval=frame,"
   f"rgbashift=rh=-5:bh=5:enable='between(t,{HIT},{HIT}+0.14)'[g];"
   f"[5:v]setpts=PTS-STARTPTS+5/TB[cap];[g][cap]overlay=210:680:eof_action=repeat,trim=5:{CUT},setpts=PTS-STARTPTS,format=yuv420p,setsar=1[p1];"
   f"[p0][p1]concat=n=2:v=1,tpad=stop_mode=add:stop_duration={END-CUT}:color=black,format=yuv420p[v]")
a=(f"[0:a]atrim=0:{CUT},asetpts=PTS-STARTPTS,asplit=4[d0][d1][d2][d3];"
   # the dry track, with a short hole where the muffled copy plays
   f"[d0]volume='if(between(t,{HIT-0.85},{HIT}),0,1)':eval=frame[dry];"
   f"[d1]lowpass=f=320,lowpass=f=320,volume='if(between(t,{HIT-0.85},{HIT}),0.9,0)':eval=frame[muf];"
   # echo tail of the last NO!
   f"[d2]atrim={NO}:{NO+0.42},afade=t=out:st={NO+0.36}:d=0.06,asetpts=PTS-STARTPTS,highpass=f=180,apad=pad_dur=2,aecho=0.9:0.9:130|260|400|560|740|950:0.8|0.66|0.52|0.4|0.28|0.18,lowpass=f=4200,"
   f"volume=1.0,adelay={int(NO*1000)}:all=1[tail];[d3]anullsink;"
   # reversed sting as build-up into the hit, then impact + boom as one layered hit
   f"[1:a]aresample=48000,aformat=channel_layouts=stereo,atrim=0:1.2,areverse,afade=t=in:d=0.9,volume=0.30,adelay={int((HIT-1.2)*1000)}:all=1[rev];"
   f"[2:a]aresample=48000,aformat=channel_layouts=stereo,highpass=f=150,volume=0.40,adelay={int(HIT*1000)}:all=1[imp];"
   f"[3:a]aresample=48000,aformat=channel_layouts=stereo,lowpass=f=160,volume=0.55,adelay={int(HIT*1000)}:all=1[sub];"
   f"[dry][muf][tail][rev][imp][sub]amix=inputs=6:normalize=0:duration=longest,apad,atrim=0:{END},afade=t=out:st={END-0.3}:d=0.3,alimiter=limit=0.89:level=disabled[a]")
enc="-c:v h264_nvenc -preset p6 -rc vbr -cq 19 -b:v 0 -r 60 -pix_fmt yuv420p -c:a pcm_s16le -ar 48000 -ac 2".split()
subprocess.run(["ffmpeg","-nostdin","-v","error","-y","-i",SRC,"-i","../sfx/scare_sting.wav","-i","../sfx/impact.wav","-i","../sfx/boom.wav","-ss","1784.466667","-t","5.95","-i","../full/base.mov","-ss","284.466667","-t","5.95","-i","../full/strip/s045000.mov",
  "-filter_complex",v+";"+a,"-map","[v]","-map","[a]","-t",str(END),*enc,"after.mov"],check=True)
lab=lambda t:f"drawtext=fontfile=arial.ttf:text='{t}':x=50:y=44:fontsize=44:fontcolor=white:box=1:boxcolor=black@0.6:boxborderw=14"
subprocess.run(["ffmpeg","-nostdin","-v","error","-y","-i",SRC,"-i","after.mov","-filter_complex",
  f"[0:v]{lab('BEFORE')},setsar=1[a];[1:v]{lab('AFTER')},setsar=1[b];[a][0:a][b][1:a]concat=n=2:v=1:a=1[v][au];[v]scale=1280:-2[vs]","-map","[vs]","-map","[au]",
  *"-c:v h264_nvenc -preset p6 -rc vbr -cq 24 -b:v 0 -pix_fmt yuv420p -c:a aac -b:a 192k -movflags +faststart".split(),"technique test (before and after).mp4"],check=True)
