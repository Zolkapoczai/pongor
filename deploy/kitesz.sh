#!/usr/bin/env bash
# Kitétel a szerverre a laptopról: bash deploy/kitesz.sh <ssh-kapcsolók> <felhasználó@szerver>
# Az origin/main kerül ki. Ha az új változat nem indul el, visszaáll az előző.
set -euo pipefail
cd "$(dirname "$0")/.."
git fetch -q origin
SHA=$(git rev-parse --short=10 origin/main)
git -c core.autocrlf=false archive --format=tar.gz origin/main server.js film.js package.json package-lock.json public |
  ssh -o BatchMode=yes "$@" "cat > /tmp/pongo-$SHA.tgz"
ssh -o BatchMode=yes "$@" "sudo bash -s $SHA" <<'SZERVER'
set -euo pipefail
SHA=$1 R=/opt/pongo/releases/$1 OLD=$(readlink /opt/pongo/app || true)
export PATH=/opt/pongo/node/bin:$PATH
if [ ! -d "$R" ]; then
  rm -rf "$R.uj"; mkdir "$R.uj"; tar xzf "/tmp/pongo-$SHA.tgz" -C "$R.uj" --no-same-owner
  if [ -n "$OLD" ] && cmp -s "$OLD/package-lock.json" "$R.uj/package-lock.json"; then cp -a "$OLD/node_modules" "$R.uj/"
  else (cd "$R.uj" && npm ci --omit=dev --ignore-scripts --no-audit --no-fund --silent </dev/null); fi
  chmod -R a+rX "$R.uj"; mv "$R.uj" "$R"
fi
rm -f "/tmp/pongo-$SHA.tgz"
jo() { for _ in $(seq 20); do curl -fs -m 2 -o /dev/null http://127.0.0.1:8080/ && return; sleep .5; done; return 1; }
ln -sfn "$R" /opt/pongo/app; systemctl restart pongo
if jo; then echo "Kint van: $SHA"
else
  journalctl -u pongo -n 20 --no-pager
  if [ -n "$OLD" ]; then ln -sfn "$OLD" /opt/pongo/app; systemctl restart pongo; echo "Nem indult el, visszaállítva: $(basename "$OLD")"; else echo "Nem indult el."; fi
  exit 1
fi
ls -1dt /opt/pongo/releases/*/ | tail -n +4 | xargs -r rm -r # az utolsó három változat marad
SZERVER
