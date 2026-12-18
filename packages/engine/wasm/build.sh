#!/usr/bin/env bash
# Builds swisseph.mjs and swisseph.wasm from the vendored sources in the pinned emsdk image.
# usage: build.sh [output-dir]   (default: this directory)
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
out="$(mkdir -p "${1:-$here}" && cd "${1:-$here}" && pwd)"
docker build --quiet -t yuhd-swisseph-build "$here" > /dev/null
docker run --rm -e SOURCE_DATE_EPOCH=1796129284 -v "$here":/src:ro -v "$out":/out -w /src yuhd-swisseph-build \
  emcc -O3 \
    swisseph/swecl.c swisseph/swedate.c swisseph/swehel.c swisseph/swehouse.c swisseph/swejpl.c \
    swisseph/swemmoon.c swisseph/swemplan.c swisseph/sweph.c swisseph/swephlib.c \
    -sMODULARIZE -sEXPORT_ES6 -sENVIRONMENT=web,worker,node -sALLOW_MEMORY_GROWTH -sDYNAMIC_EXECUTION=0 \
    -sEXPORT_NAME=createSwissModule \
    -sEXPORTED_FUNCTIONS=@exported-functions.json \
    -sEXPORTED_RUNTIME_METHODS=ccall,FS,HEAPF64,HEAP32,UTF8ToString,stringToUTF8 \
    -o /out/swisseph.mjs
(cd "$out" && shasum -a 256 swisseph.mjs swisseph.wasm)
