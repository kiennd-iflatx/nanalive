#!/bin/bash
# scripts/film/join.sh out.mp4 p1.mp4 p2.mp4 … : the parts in a row (each brought to the same loudness, the whole to -14 LUFS as YouTube plays it, peaks held under -1.5 dB), 1920x1080 30 fps
set -e; cd "$(dirname "$0")/../.."; FF=$(ls "$PWD"/bin/ffmpeg-n8.1/*/bin/ffmpeg | head -1); O=$1; shift; T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
lufs(){ "$FF" -hide_banner -i "$1" -af "${2:+$2,}ebur128" -f null - 2>&1 | grep -E '^ +I:' | tail -1 | grep -oE '\-?[0-9.]+' | head -1; }; add(){ LC_ALL=C awk "BEGIN{print $1}"; }
i=0; for p in "$@"; do (L=$(lufs "$p"); "$FF" -v error -y -i "$p" -vn -af "volume=$(add "-20-($L)")dB" -ar 48000 -ac 2 "$T/$i.wav"; "$FF" -v error -y -i "$p" -an -c copy "$T/$i.mp4") & i=$((i+1)); done; wait
for ((k=0;k<i;k++)); do echo "file '$T/$k.wav'" >> "$T/a"; echo "file '$T/$k.mp4'" >> "$T/v"; done; "$FF" -v error -y -f concat -safe 0 -i "$T/a" -c copy "$T/all.wav"; LIM="lowpass=f=16000,alimiter=limit=0.74:level=disabled:attack=3:release=60"  # (22/12: the air over 16 kHz off first: AAC drops it anyway, and its sharp pops overshot the limiter by 2-3 dB after encoding)
G=6; for n in 1 2 3; do L=$(lufs "$T/all.wav" "volume=${G}dB,$LIM"); G=$(add "$G-14-($L)"); done
"$FF" -v error -y -f concat -safe 0 -i "$T/v" -i "$T/all.wav" -map 0:v -map 1:a -af "volume=${G}dB,$LIM" -c:v h264_nvenc -preset p6 -cq 21 -maxrate 14M -bufsize 28M -pix_fmt yuv420p -ar 48000 -c:a aac -b:a 192k -shortest -movflags +faststart "$O"
"$FF" -hide_banner -i "$O" -af ebur128=peak=true -f null - 2>&1 | grep -E "Duration|^ +I:|Peak:" | tail -3
