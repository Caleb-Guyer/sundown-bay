#!/usr/bin/env bash
# Four one-link IPv4 LANs route through the runner. The temporary TURN daemon
# has only a route to those LANs. Nothing listens on the runner's public NIC.
set -euo pipefail
mode="$1"
[[ "$mode" == direct || "$mode" == relay ]]
[[ "$GITHUB_ACTIONS" == true && "$(uname -s)" == Linux ]]
dir="$(mktemp -d "$RUNNER_TEMP/room-nets-XXXXXX")"
uplink="$(ip -4 route show default | awk 'NR==1{print $5}')"
runner="$(id -un)"
node_path="$(command -v node)"
cleanup(){
  for i in 1 2 3 4 5; do
    for p in $(sudo ip netns pids "room$i" 2>/dev/null); do sudo kill "$p" 2>/dev/null || true; done
    sudo ip netns del "room$i" 2>/dev/null || true
  done
  sudo iptables -D FORWARD -s 10.203.0.0/16 -j ROOMTEST 2>/dev/null || true
  sudo iptables -D FORWARD -d 10.203.0.0/16 -m conntrack --ctstate ESTABLISHED,RELATED -j ACCEPT 2>/dev/null || true
  sudo iptables -t nat -D POSTROUTING -s 10.203.0.0/16 -o "$uplink" -j MASQUERADE 2>/dev/null || true
  sudo iptables -F ROOMTEST 2>/dev/null || true
  sudo iptables -X ROOMTEST 2>/dev/null || true
}
trap cleanup EXIT
sudo sysctl -q -w net.ipv4.ip_forward=1
for i in 1 2 3 4 5; do
  ns="room$i"
  sudo ip netns add "$ns"
  sudo ip link add "sb$i" type veth peer name "se$i"
  sudo ip link set "se$i" netns "$ns"
  sudo ip addr add "10.203.$i.1/30" dev "sb$i"
  sudo ip link set "sb$i" up
  sudo ip -n "$ns" link set lo up
  sudo ip -n "$ns" link set "se$i" up
  sudo ip -n "$ns" addr add "10.203.$i.2/30" dev "se$i"
  if [[ "$i" == 5 ]]; then
    sudo ip -n "$ns" route add 10.203.0.0/16 via 10.203.5.1
  else
    sudo ip -n "$ns" route add default via "10.203.$i.1"
  fi
  sudo mkdir -p "/etc/netns/$ns"
  if [[ -f /run/systemd/resolve/resolv.conf ]]; then sudo cp -L /run/systemd/resolve/resolv.conf "/etc/netns/$ns/resolv.conf"; else sudo cp -L /etc/resolv.conf "/etc/netns/$ns/resolv.conf"; fi
  echo "PASS namespace $ns $(sudo ip netns exec "$ns" readlink /proc/self/ns/net) $(sudo ip -n "$ns" -4 -brief addr show "se$i")"
done
sudo iptables -N ROOMTEST
sudo iptables -I FORWARD -s 10.203.0.0/16 -j ROOMTEST
sudo iptables -I FORWARD -d 10.203.0.0/16 -m conntrack --ctstate ESTABLISHED,RELATED -j ACCEPT
sudo iptables -t nat -A POSTROUTING -s 10.203.0.0/16 -o "$uplink" -j MASQUERADE
if [[ "$mode" == relay ]]; then
  # Among the test LANs, permit only packets to/from the TURN namespace.
  sudo iptables -A ROOMTEST -d 10.203.5.2 -j ACCEPT
  sudo iptables -A ROOMTEST -s 10.203.5.2 -d 10.203.0.0/16 -j ACCEPT
  sudo iptables -A ROOMTEST -d 10.203.0.0/16 -j REJECT
  sudo iptables -A ROOMTEST -p udp --dport 53 -j ACCEPT
  sudo iptables -A ROOMTEST -p tcp -m multiport --dports 443,53 -j ACCEPT
  sudo iptables -A ROOMTEST -j REJECT
  if sudo ip netns exec room1 ping -W1 -c1 10.203.2.2 >/dev/null; then echo 'Expected isolated LANs'; exit 1; fi
  sudo ip netns exec room1 ping -W2 -c1 10.203.5.2 >/dev/null
  echo 'PASS passenger LAN is unreachable directly and the internal relay LAN is reachable'
  turn_secret="$(openssl rand -hex 24)"
  echo "::add-mask::$turn_secret"
  sudo ip netns exec room5 turnserver -n --no-cli --no-tls --no-dtls --no-multicast-peers --listening-ip=10.203.5.2 --relay-ip=10.203.5.2 --listening-port=3478 --min-port=50000 --max-port=50200 --lt-cred-mech --realm=room-ci --user="room-test:$turn_secret" --log-file=stdout >"$dir/turn.log" 2>&1 &
  for _ in {1..60}; do if sudo ip netns exec room5 ss -lun | grep -q ':3478 '; then break; fi; sleep .1; done
  sudo ip netns exec room5 ss -lun | awk '/:3478 /{if(!shown++) print $0} END{if(!shown)exit 1}'
else
  sudo iptables -A ROOMTEST -j ACCEPT
  sudo ip netns exec room1 ping -W2 -c1 10.203.4.2 >/dev/null
  echo 'PASS direct route available between distinct player subnets; no private relay started'
  turn_secret=''
fi
# Only this throwaway runner checkout gets a Chrome intranet IP permission.
sudo mkdir -p /etc/opt/chrome/policies/managed
echo '{"WebRtcLocalIpsAllowedUrls":["http://127.0.0.1"]}' | sudo tee /etc/opt/chrome/policies/managed/room-test.json >/dev/null
pids=''
for side in 0 1 2 3; do
  ns="room$((side+1))"
  sudo ip netns exec "$ns" sudo -H -u "$runner" env \
    PATH="$PATH" GITHUB_ACTIONS=true GITHUB_REF="$GITHUB_REF" GITHUB_RUN_ID="$GITHUB_RUN_ID" GITHUB_RUN_ATTEMPT="$GITHUB_RUN_ATTEMPT" \
    RUNNER_TEMP="$RUNNER_TEMP" BAY_LAN_MODE="$mode" BAY_LAN_SIDE="$side" BAY_LAN_DIR="$dir" BAY_LAN_TURN="$turn_secret" \
    "$node_path" .github/playtests/live.cjs overhead --network-room >"$dir/player-$side.log" 2>&1 &
  pids="$pids $!"
done
result=0
for pid in $pids; do wait "$pid" || result=1; done
for side in 0 1 2 3; do
  echo "Network $side ($mode)"
  grep -E 'Playtesting|PASS |AssertionError|Error:|at .*network-room' "$dir/player-$side.log" | tail -15 || true
  if [[ "$result" != 0 ]]; then tail -7 "$dir/player-$side.log"; fi
done
exit "$result"
