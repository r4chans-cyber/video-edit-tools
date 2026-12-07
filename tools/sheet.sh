# sheet.sh in.mp4 out.jpg fps cols rows width [start] [dur]
ffmpeg -v error -y ${7:+-ss $7} ${8:+-t $8} -i "$1" -vf "fps=$3,scale=$6:-1,tile=$4x$5" -frames:v 1 -q:v 3 "$2"
