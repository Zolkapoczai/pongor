#!/usr/bin/env bash
# Egyszeri telepítés a szerverre, rendszergazdaként: sudo bash telepit.sh. Újra futtatható, a meglévő adatokhoz nem nyúl.
set -euo pipefail
NODE=24.24.0 NODE_SHA=e18f625c59096773a08eabc889e41a9b44a265478ca3ad36441b66f8216dde17
TS=1.106.6 TS_SHA=c5913f5e0ffe507759df6bdc318c6668b808dd798dd48ccdb085403c3b702eb7
HERE=$(cd "$(dirname "$0")" && pwd)

# NEEDRESTART_SUSPEND: a csomagtelepítés ne indítson újra a gépen futó más szolgáltatást
NEEDRESTART_SUSPEND=1 DEBIAN_FRONTEND=noninteractive apt-get install -y -q --no-upgrade --no-install-recommends ffmpeg fonts-dejavu-core

id pongo >/dev/null 2>&1 || useradd --system --user-group --home-dir /var/lib/pongo --no-create-home --shell /usr/sbin/nologin pongo
install -d -m 755 /opt/pongo /opt/pongo/releases
install -d -m 700 -o pongo -g pongo /var/lib/pongo /var/lib/pongo/data /var/lib/pongo/tailscale

unpack() { # cím, sha256, célmappa: csak egyező ellenőrzőösszeggel csomagolja ki
  [ -d "$3-$2" ] || {
    local tmp; tmp=$(mktemp -d)
    curl -fsSL --max-time 300 -o "$tmp/f" "$1"
    echo "$2  $tmp/f" | sha256sum -c --quiet
    mkdir "$tmp/d"; tar xf "$tmp/f" -C "$tmp/d" --strip-components=1 --no-same-owner
    chmod 755 "$tmp/d"; mv "$tmp/d" "$3-$2"; rm -r "$tmp"
  }
  ln -sfn "$3-$2" "$3"
}
unpack "https://nodejs.org/dist/v$NODE/node-v$NODE-linux-x64.tar.xz" "$NODE_SHA" /opt/pongo/node
unpack "https://pkgs.tailscale.com/stable/tailscale_${TS}_amd64.tgz" "$TS_SHA" /opt/pongo/tailscale

install -m 644 "$HERE/pongo.service" "$HERE/pongo-tailscale.service" /etc/systemd/system/
systemctl daemon-reload
systemctl enable -q pongo pongo-tailscale
systemctl restart pongo-tailscale
/opt/pongo/node/bin/node --version; /opt/pongo/tailscale/tailscale version | head -1; ffmpeg -version | head -1
