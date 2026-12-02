#!/bin/sh
# cargo's runner on macOS: signs the build before running it, so it stays the program the keychain and Privacy &
# Security know. Prefers an "Apple Development" certificate (only a team signature keeps the keychain quiet), else
# "Droppy Development" (`scripts/macos-dev-certificate.sh`), else runs it as built.
program="$1"
identity=$(security find-identity -v -p codesigning 2>/dev/null | awk '/"Apple Development: / { print $2; exit }')

if [ -z "$identity" ] && security find-certificate -c "Droppy Development" >/dev/null 2>&1; then
  identity="Droppy Development"
fi

if [ -n "$identity" ]; then
  codesign --force --sign "$identity" --identifier app.droppy.desktop "$program" >/dev/null 2>&1 ||
    echo "macos-dev-run: could not sign $program; it runs signed ad hoc" >&2
fi

exec "$@"
