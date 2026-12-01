#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
# Um projeto novo por execução isola o SIGKILL e o volume descartável.
projeto="wtlab-$(date +%s)-$$"
dc=(docker compose -p "$projeto")
trap '"${dc[@]}" down -v' EXIT
js() { "${dc[@]}" exec -T mongo mongosh --quiet --norc --eval "const check = require('node:assert/strict'); $1"; }
aguardar() {
  for ((i=0; i<90; i++)); do
    if js "$1" >/dev/null 2>&1; then return; fi
    sleep 1
  done
  return 1
}
mkdir -p saidas
"${dc[@]}" up -d
aguardar 'check.equal(db.adminCommand({ping:1}).ok,1)'
js 'rs.initiate({_id:"rs0", members:[{_id:0,host:"mongo:27017"}]})'
primario='check.ok(db.hello().isWritablePrimary)'
aguardar "$primario"
etapa() { js "load('/lab/$1.js')" | tee "saidas/$1.txt"; }
etapa D1
{
  js "load('/lab/D2.js')"
  "${dc[@]}" kill -s SIGKILL mongo
  docker inspect --format 'Código de saída após SIGKILL: {{.State.ExitCode}}' "$("${dc[@]}" ps -aq mongo)"
  "${dc[@]}" start mongo
  aguardar "$primario"
  "${dc[@]}" logs --no-color mongo | grep -Ei 'unclean shutdown|recovering log [0-9]|log replay was completed'
  js 'const c=db.getSiblingDB("lab").durabilidade; check.deepEqual(c.countDocuments(),5000); printjson({recuperados:c.countDocuments(),ultimo:c.findOne({_id:4999},{_id:1,marca:1})})'
} | tee saidas/D2.txt
for d in D3 D4 D5 D6; do etapa "$d"; done
