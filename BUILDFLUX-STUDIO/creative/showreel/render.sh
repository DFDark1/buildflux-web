#!/usr/bin/env bash
# Everything the reel and the services section need from MARGIN's scenes. Resumable: finished frames are skipped.
#   MARGIN=/path/to/portfolio-pieces/MARGIN PY=python-with-bpy creative/showreel/render.sh <output-dir> [threads]
set -uo pipefail
here="$(cd "$(dirname "$0")" && pwd)"; scenes="$here/../scenes"; out="$1"; t="${2:-0}"
py="${PY:-python3}"; export PYTHONDONTWRITEBYTECODE=1; mkdir -p "$out"
say() { grep --line-buffered -E "FRAME|DONE|Error"; }
for s in label cap stack; do
  [ -f "$out/stills/$s-0.png" ] || nice -n 15 "$py" "$scenes/film.py" "$s" --out "$out/stills" --width 1800 --aspect 1.5 --spp 40 --at 0 --threads "$t" 2>&1 | say
done
# Version 01 to Version 02, wide, without the campaign type
nice -n 15 "$py" "$MARGIN/creative/blender/form03.py" --format loop --clean --width 1600 --spp 16 --threads "$t" --frames 0:48:1:48 --out "$out/versions" \
  --set lens=62 --set dist=13 --set "pan=[0,0]" --set az=-19 --set x=0.15 --set scale=0.95 --set dof=null 2>&1 | say
nice -n 15 "$py" "$scenes/macro.py" --out "$out/macro" --frames 60 --spp 16 --threads "$t" 2>&1 | say
nice -n 15 "$py" "$scenes/film.py" mono --out "$out/mono" --width 1600 --spp 16 --frames 54 --threads "$t" 2>&1 | say
nice -n 15 "$py" "$scenes/film.py" offset --out "$out/offset" --width 1600 --spp 16 --frames 40 --threads "$t" 2>&1 | say
# the last pose of the packaging shot as a still, and the set behind the picture
[ -f "$out/stills/mono-1.png" ] || nice -n 15 "$py" "$scenes/film.py" mono --out "$out/stills" --width 2400 --spp 40 --at 1 --threads "$t" 2>&1 | say
[ -f "$out/stills/set.png" ] || nice -n 15 "$py" "$scenes/set.py" --out "$out/stills/set.png" --width 2400 --spp 40 --threads "$t" 2>&1 | say
echo ALL-RENDERED
