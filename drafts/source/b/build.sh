#!/bin/bash
cd /tmp/claude-0/s/033905966916/scratchpad/kit/work-b/src && NODE_PATH=../../npm/node_modules ../../npm/node_modules/.bin/esbuild main.js --bundle --minify --target=es2020 --outfile=../../../options/b/app.js --loader:.json=json --log-level=warning
