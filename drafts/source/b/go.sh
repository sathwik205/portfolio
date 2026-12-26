#!/bin/bash
cd /tmp/claude-0/s/033905966916/scratchpad/kit/work-b; n=$1; shift; s=$1; shift
set -o pipefail; ../render.sh $s $PWD/out/$n.exr "$@" 2>&1 | grep -E "RENDER|Error|rror:|line " && ../venv/bin/python view.py out/$n.exr out/$n.png
