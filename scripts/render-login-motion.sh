#!/usr/bin/env bash
# Build seamless silent videos from the original day and night artwork.
set -euo pipefail
cd "$(dirname "$0")/.."
if [ "$#" -ne 2 ]; then printf 'Usage: %s day-image night-image\n' "$0" >&2; exit 2; fi
encode() {
  ffmpeg -hide_banner -loglevel error -y -filter_threads 2 -loop 1 -framerate 24 -i "$1" -vf "$2" \
    -t 16 -an -c:v libx264 -preset fast -threads 3 -crf "$3" -pix_fmt yuv420p \
    -colorspace bt709 -color_primaries bt709 -color_trc bt709 -movflags +faststart "$4"
}
# Soft camera drift; use overscan so no empty edges can enter either frame.
encode "$1" "scale=2256:1270:flags=lanczos,format=yuv444p,crop=1920:1080:x='(iw-ow)/2+135*sin(2*PI*t/16)':y='(ih-oh)/2-30*cos(2*PI*t/16)',setsar=1" 17 public/media/login/day-v7411.mp4
encode "$2" "scale=2112:1190:flags=lanczos,format=yuv444p,rotate='0.022*sin(2*PI*t/16)':fillcolor=black,crop=1920:1080:x='(iw-ow)/2+35*sin(2*PI*t/16)':y='(ih-oh)/2+17*cos(2*PI*t/16)',setsar=1" 17 public/media/login/night-v7411.mp4
