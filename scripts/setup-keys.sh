#!/usr/bin/env bash
# One-time setup of everything secret, on YOUR OWN computer. Nothing here leaves this machine.
#
#   scripts/setup-keys.sh
#
# It makes, and never overwrites:
#   keys/openpack.key + .pub         the everyday key that signs packs
#   keys/spare/openpack.key + .pub   a spare; move its .key file offline afterwards
#   keys/openpack-release.jks        the keystore that signs the Android app
#   android/keystore.properties      tells the build where the keystore is
# All of these are in .gitignore. Then, if an Android SDK is set up, it builds the example pack
# and the app (test build and release build).
#
# Needs: Node 18+, and Java 17+ (for keytool). Works in macOS Terminal, Linux, and Git Bash on Windows.
set -euo pipefail

here="$(cd "$(dirname "$0")/.." && pwd)"
cd "$here"
say() { printf '\n== %s\n' "$1"; }

command -v node >/dev/null || { echo "Node.js is not installed." >&2; exit 1; }
mkdir -p keys/spare
chmod 700 keys keys/spare 2>/dev/null || true

say "Pack keys"
if [ -f keys/openpack.key ]; then
  echo "keys/openpack.key already exists. Keeping it."
else
  node bin/openpack.js keygen keys
fi
if [ -f keys/spare/openpack.key ] || [ -f keys/spare/openpack.pub ]; then
  echo "A spare key already exists (keys/spare). Keeping it."
else
  node bin/openpack.js keygen keys/spare
fi

say "App signing keystore"
ks="keys/openpack-release.jks"
props="android/keystore.properties"
if [ -f "$ks" ]; then
  echo "$ks already exists. Keeping it."
  [ -f "$props" ] || echo "Note: $props is missing. Copy android/keystore.properties.example and fill it in."
else
  command -v keytool >/dev/null || { echo "keytool not found. Install Java 17 or newer, then run this again." >&2; exit 1; }
  echo "Choose a password for the app keystore (8 characters or more)."
  echo "Write it down on paper. Without it the app can never be updated."
  while :; do
    read -r -s -p "Password: " p1; echo
    read -r -s -p "Again:    " p2; echo
    if [ "$p1" != "$p2" ]; then echo "They do not match. Try again."; continue; fi
    if [ "${#p1}" -lt 8 ]; then echo "Too short. Try again."; continue; fi
    break
  done
  # Passed through the environment, so the password is not visible in the process list.
  OPENPACK_KS_PASS="$p1" keytool -genkeypair -keystore "$ks" -storetype PKCS12 -alias openpack \
    -keyalg RSA -keysize 4096 -validity 20000 -dname "CN=OpenPack" \
    -storepass:env OPENPACK_KS_PASS -keypass:env OPENPACK_KS_PASS
  esc="$(printf '%s' "$p1" | sed 's/\\/\\\\/g')"
  umask 077
  {
    echo "# Made by scripts/setup-keys.sh. Never commit this file."
    echo "storeFile=../$ks"
    echo "storePassword=$esc"
    echo "keyAlias=openpack"
    echo "keyPassword=$esc"
  } > "$props"
  unset p1 p2 esc
  echo "Made $ks and $props"
fi
chmod 600 keys/*.key keys/spare/*.key "$ks" "$props" 2>/dev/null || true

say "Check: nothing secret is tracked by git"
if git ls-files --error-unmatch keys android/keystore.properties >/dev/null 2>&1; then
  echo "STOP: a secret file is tracked by git. Do not push. Run: git rm --cached -r keys android/keystore.properties" >&2
  exit 1
fi
echo "OK"

say "Build"
if [ -n "${ANDROID_HOME:-}" ] && command -v java >/dev/null; then
  out="$(node bin/openpack.js build packs/example --key keys/openpack.key)"
  echo "$out" | tail -2
  pack="$(ls -d dist/example-* | tail -1)"
  bash scripts/build-android.sh "$pack" keys/openpack.pub keys/spare/openpack.pub
else
  echo "ANDROID_HOME is not set, so the app was not built. Install Android Studio, then run:"
  echo "  node bin/openpack.js build packs/example --key keys/openpack.key"
  echo "  scripts/build-android.sh dist/example-<version> keys/openpack.pub keys/spare/openpack.pub"
fi

say "Now do these three things by hand"
cat <<'TXT'
1. Copy the whole keys/ folder to a USB stick. Keep the stick somewhere safe, away from this computer.
2. Move keys/spare/openpack.key OFF this computer (onto a second USB stick). Leave the .pub file here.
   The spare only helps if it is not lost in the same accident as the everyday key.
3. Write the keystore password on paper and keep it with the first USB stick.
If you lose keys/openpack.key AND the spare, or the keystore, installed phones can never be updated.
TXT
