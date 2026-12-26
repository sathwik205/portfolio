#!/bin/bash
# usage: render.sh script.py [args...]   one Blender job at a time across all agents, low priority
D="$(cd "$(dirname "$0")" && pwd)"
exec flock "$D/render.lock" nice -n 10 "$D/venv/bin/python" "$@"
