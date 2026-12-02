#!/bin/sh
# Makes the "Droppy Development" code-signing certificate, once per Mac. An ad-hoc debug build is a new program on
# every rebuild, so Privacy & Security forgets its permissions; this certificate keeps them. The keychain also wants a
# team, which only an "Apple Development" certificate has; the runner prefers that one.
set -eu

NAME="Droppy Development"
KEYCHAIN="$HOME/Library/Keychains/login.keychain-db"

if security find-certificate -c "$NAME" "$KEYCHAIN" >/dev/null 2>&1; then
  echo "macos-dev-certificate: \"$NAME\" is already in the login keychain."
  exit 0
fi

work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
# The bundle's password lives as long as this script: the key goes into the keychain and the files are removed.
password=$(/usr/bin/openssl rand -hex 16)

cat >"$work/certificate.cnf" <<EOF
[req]
distinguished_name = name
x509_extensions = signing
prompt = no
[name]
CN = $NAME
[signing]
basicConstraints = critical, CA:false
keyUsage = critical, digitalSignature
extendedKeyUsage = critical, codeSigning
EOF

# macOS's own LibreSSL writes a bundle `security import` reads on every version.
/usr/bin/openssl req -x509 -newkey rsa:2048 -nodes -days 3650 -config "$work/certificate.cnf" \
  -keyout "$work/key.pem" -out "$work/certificate.pem" 2>/dev/null
/usr/bin/openssl pkcs12 -export -name "$NAME" -inkey "$work/key.pem" -in "$work/certificate.pem" \
  -out "$work/bundle.p12" -passout "pass:$password"
security import "$work/bundle.p12" -k "$KEYCHAIN" -P "$password" -T /usr/bin/codesign >/dev/null

echo "macos-dev-certificate: \"$NAME\" is in the login keychain; debug builds are signed with it from now on."
