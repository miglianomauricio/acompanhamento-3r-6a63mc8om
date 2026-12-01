#!/usr/bin/env bash
# Harness de proteção da autorização — Fase 3.2c.2/3.2c.3 (rodada local).
# Executa node scripts/authz-gate.test.mjs, que carrega os hooks REAIS de
# pocketbase/hooks com $app simulado (fixtures em memória) — NADA toca no
# backend live, nada é criado ou alterado, AUTHZ_ENABLED não é mudado nos
# arquivos de origem (o override vale apenas dentro do processo de teste).
set -euo pipefail
cd "$(dirname "$0")/.."
echo "== Harness dos cenários de proteção da autorização (local, sem backend) =="
node scripts/authz-gate.test.mjs
