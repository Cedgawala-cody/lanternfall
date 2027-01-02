#!/bin/sh
# Builds Lanternfall.exe with MinGW-w64: sh build.sh where/to/put/Lanternfall.exe
set -e; cd "$(dirname "$0")"; P=${P-x86_64-w64-mingw32-}; O=${1:-Lanternfall.exe}
"${P}windres" app.rc -O coff -o app.res
${P}g++ -std=c++17 -O2 -s -municode -mwindows -static -Wall -Wno-misleading-indentation -Wno-missing-field-initializers -o "$O" lantern.cpp app.res -ld3d11 -ldxgi -ld3dcompiler -ldwmapi -lws2_32 -lwinmm -lshell32 -lshlwapi -lcomdlg32 -lole32 -luuid -lwindowscodecs -lbcrypt -lgdi32 -ladvapi32
rm -f app.res; ls -la "$O"
