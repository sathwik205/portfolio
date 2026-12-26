#!/bin/bash
cd /tmp/claude-0/s/033905966916/scratchpad/kit/work-b
R(){ ../render.sh scenes.py "$@" 2>&1 | grep -E "RENDER|TIME|rror"; }
R flora $PWD/out/flora 640 320 200 60 clean
for i in 1 2 3; do R flora $PWD/out/flora 1100 550 16 230 n30; done
R flora $PWD/out/florahi 2000 1000 30 250 1
