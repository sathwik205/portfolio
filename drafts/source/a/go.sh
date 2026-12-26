./venv/bin/python terrain.py $1 t$1.npy 2048 300 | tail -1; ./venv/bin/python detail.py t$1.npy d$1.npy 4096 1.35 | tail -1; ./venv/bin/python crop.py d$1.npy c$1.png
