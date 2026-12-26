#!/bin/bash
cd "$(dirname "$0")"; ../render.sh multi.py "air.py air sky @air-sky.exr 480 80" "air.py air sun @air-sun.exr 480 110" 2>&1 | grep -E "RENDER|Error"; echo AIRDONE
