/// <reference path="../pb_data/types.d.ts" />

// migration-âncora SEM efeito operacional (up e down vazios).
//
// Papel: manter o lote de migrações do deploy verde enquanto a intervenção
// 0232 (G-A do educador-Master) está interrompida e documentada — ver
// pocketbase/migrations_disabled/README-0232.md e
// docs/chamado-tecnico-skip-cloud-3.2c1.md.
//
// O up deliberadamente NÃO cria, altera nem remove nenhum registro, e NUNCA
// lança erro: é um marcador de que esta rodada chegou ao runtime com o boot
// do JSVM executando os ups (a síndrome de no-op da 0229/0230/0231 é de
// ciclo de deploy, não de código). A intervenção real 0232 volta à pasta
// ativa somente com decisão institucional sobre 30 vs 31 responsabilidades.
migrate(
  (app) => {
    console.log('[0232-anchor] no-op intencional (intervenção 0232 interrompida — ver README-0232)')
  },
  (app) => {
    console.log('[0232-anchor] down no-op intencional')
  },
)
