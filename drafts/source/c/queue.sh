#!/bin/bash
cd "$(dirname "$0")"; q(){ ../render.sh multi.py "$@" 2>&1 | grep -E "RENDER|Error|error:"; }
suns(){ for i in 0 1 2 3 4 5 6; do echo "bake.py $1 sun @$1-sun$i.exr $2 $3 $i"; done; }
mapfile -t S < <(suns heart 400 80); q "air.py air sky @air-sky.exr 480 80" "air.py air sun @air-sun.exr 480 110" "bake.py heart diff @heart-diff.exr 640 110" "${S[@]}"
q "bake.py heart gloss @heart-gloss.exr 1200 56" "bake.py tall diff @tall-diff.exr 480 80" "bake.py tall gloss @tall-gloss.exr 720 56"
mapfile -t S < <(suns tall 240 72); q "${S[@]}" "bake.py wide diff @wide-diff.exr 800 110"
mapfile -t S < <(suns wide 400 80); q "${S[@]}"
q "bake.py wide gloss @wide-gloss.exr 1600 64"
mapfile -t S < <(suns heartT 240 72); q "bake.py heartT diff @heartT-diff.exr 400 110" "bake.py heartT gloss @heartT-gloss.exr 640 48" "${S[@]}"
q "air.py airT sky @airT-sky.exr 320 90" "air.py airT sun @airT-sun.exr 320 120"
echo ALLDONE
