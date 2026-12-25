#!/bin/sh
# apt-get install -y ispc libembree-dev libpng-dev   (processeur avec AVX-512 ; sinon --target=avx2-i32x8)
cd "$(dirname "$0")" || exit 1
ISPC_T=${ISPC_T:-avx512spr-x16}
ispc -O3 --target=$ISPC_T --opt=fast-math --wno-perf -I/usr/include trace.ispc -o /tmp/trace.o -h trace_ispc.h 2>&1 | grep -A4 -E "Error" && exit 1
g++ -O3 -march=native -ffast-math -fopenmp -std=c++17 main.cpp /tmp/trace.o -o /tmp/strike -lembree4 -lpng
