#!/bin/bash
cd /tmp/claude-0/s/033905966916/scratchpad/kit/work-b
S="$(python3 -c "print(','.join('%.3f'%(i/22) for i in range(0,23)))")"
for i in 1 2 3 4 5 6; do ../render.sh hero_seq.py $PWD/out/hs 680 18 230 $S 2>&1 | grep -E "RENDER|TIME|rror|line"; done
