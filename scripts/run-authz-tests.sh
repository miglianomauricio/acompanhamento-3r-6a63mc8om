#!/bin/sh
# Fase 3.2c.2 — encerramento: roda o harness dos cenários de proteção (execução local, sem live).
# package.json é AI-protected, então o npm test do projeto não aponta para este arquivo;
# o QA da plataforma não o executa automaticamente — rode-o explicitamente quando quiser.
node "$(dirname "$0")/authz-gate.test.mjs"
