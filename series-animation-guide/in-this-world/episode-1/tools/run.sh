#!/bin/bash
# tools/run.sh <render.mjs args...>   (runs through the shared shoot lock; needs LIB_DEPS dir with node_modules)
cd "$(dirname "$0")/.."
exec flock ${SHOOT_LOCK:-/tmp/claude-0/s/427419797259/scratchpad/shoot.lock} env LIB_DEPS=${LIB_DEPS:-/tmp/claude-0/s/427419797259/scratchpad/ws} NODE_PATH=$(npm root -g) node tools/render.mjs "$@"
