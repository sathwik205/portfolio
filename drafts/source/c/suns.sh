#!/bin/bash
cd "$(dirname "$0")"; for i in 0 1 2 3 4 5 6; do ../render.sh bake.py $1 sun $PWD/r/$1-sun$i.exr $2 $3 $i 2>&1 | grep -E "RENDER|Error:"; done
