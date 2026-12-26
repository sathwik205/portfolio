#!/bin/bash
# go2.sh scene t w h spp
cd /tmp/claude-0/s/033905966916/scratchpad/kit/work-b; mkdir -p out/t_$1; f=$(python3 -c "print('%05d'%round($2*10000))"); rm -f out/t_$1/$f.exr
set -o pipefail; ../render.sh scenes.py $1 $PWD/out/t_$1 $3 $4 $5 900 $2 2>&1 | grep -E "RENDER|Error|rror:|line " | grep -v CUEW && ../venv/bin/python view.py out/t_$1/$f.exr out/t_$1/$f.png
