#!/bin/bash
cd /tmp/claude-0/s/033905966916/scratchpad/kit/work-b
for i in 1 2 3; do ../render.sh hero_seq.py $PWD/out/hr 1240 34 200 0 2,1,3,0,4 2>&1 | grep -E "RENDER|TIME|rror|line"; done
../render.sh hero_seq.py $PWD/out/hr 1240 34 240 1 2>&1 | grep -E "RENDER|TIME|rror|line"
