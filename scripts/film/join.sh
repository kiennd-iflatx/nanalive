#!/bin/bash
# scripts/film/join.sh out.mp4 p1.mp4 p2.mp4 … : the parts in a row, one loudness (-14 LUFS, as YouTube plays it), picture 1920x1080 30 fps
set -e; cd "$(dirname "$0")/../.."; FF=$(ls "$PWD"/bin/ffmpeg-n8.1/*/bin/ffmpeg | head -1); O=$1; shift; A=(); F=""; i=0; for p in "$@"; do A+=(-i "$p"); F+="[$i:v]fps=30,settb=AVTB,setpts=PTS-STARTPTS[v$i];[$i:a]aresample=48000,asetpts=PTS-STARTPTS[a$i];"; i=$((i+1)); done
for ((k=0;k<i;k++)); do F+="[v$k][a$k]"; done; F+="concat=n=$i:v=1:a=1[v][m]"
M=$("$FF" -hide_banner "${A[@]}" -filter_complex "$F;[m]loudnorm=I=-14:TP=-1.2:LRA=11:print_format=json[n];[v]nullsink" -map "[n]" -f null - 2>&1 | sed -n '/^{/,/^}/p'); g(){ echo "$M" | grep "\"$1\"" | grep -oE '\-?[0-9.]+' | tail -1; }
"$FF" -v error -y "${A[@]}" -filter_complex "$F;[m]loudnorm=I=-14:TP=-1.2:LRA=11:measured_I=$(g input_i):measured_TP=$(g input_tp):measured_LRA=$(g input_lra):measured_thresh=$(g input_thresh):offset=$(g target_offset)[n]" -map "[v]" -map "[n]" -c:v h264_nvenc -preset p6 -cq 20 -maxrate 14M -bufsize 28M -pix_fmt yuv420p -ar 48000 -c:a aac -b:a 192k -movflags +faststart "$O"
"$FF" -hide_banner -i "$O" -af ebur128=peak=true -f null - 2>&1 | grep -E "Duration|I:|Peak:" | tail -3; echo "before: $(g input_i) LUFS, range $(g input_lra)"
