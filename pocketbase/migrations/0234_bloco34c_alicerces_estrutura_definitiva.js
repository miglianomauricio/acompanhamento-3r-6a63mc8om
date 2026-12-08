/**
 * 0234_bloco34c_alicerces_estrutura_definitiva.js — Bloco 3.4c.1
 * Estrutura definitiva dos Alicerces da Obra (educational_artifacts).
 *
 * AUTORIZAÇÃO: migração da coleção educational_artifacts autorizada
 * explicitamente pelo usuário nesta rodada. Uma única migração, com:
 *
 *   (a) valor 'proposito' adicionado ao select `type` — o hook mesa_obra.js
 *       já consultava type='proposito', mas o valor não existia no select
 *       (funcionava apenas porque a coleção estava vazia, 0 registros);
 *   (b) campo numérico `reference_year` (ano de referência do alicerce),
 *       INDEPENDENTE de created e de version — nem a data de criação nem o
 *       número da versão podem ser usados como ano. onlyInt, faixa 1900-2999,
 *       NÃO obrigatório no campo (a exigência por tipo é aplicada no hook:
 *       obrigatório para desafio_empresa, codigo_nobreza e trama; opcional
 *       para proposito e demais tipos existentes, que são preservados);
 *   (c) dois índices ÚNICOS PARCIAIS de integridade de vigência, registrados
 *       NO CONFIG da coleção (via col.addIndex — recriados a cada save da
 *       coleção) para que um futuro app.save(col) não os derrube. Como o
 *       addIndex do JSVM não monta cláusula WHERE parcial, a unicidade fica
 *       garantida nos dois planos:
 *       1. Propósito: índice único (company_id) no CONFIG + hook (mesa_obra.js)
 *          que impede dois is_current=true com type='proposito' na mesma obra;
 *       2. Alicerces anuais: índice único (company_id, type, reference_year)
 *          no CONFIG + hook que impede duas versões vigentes com o mesmo
 *          obra+tipo+ano (e impede gravar sem reference_year).
 *       A coleção está vazia (0 registros — provado por consulta antes da
 *       migração), então os índices não podem falhar por duplicatas.
 *       Nenhum registro existente é alterado; created/version intocados.
 */
migrate(
  (app) => {
    const col = app.findCollectionByNameOrId('educational_artifacts')

    // (a) 'proposito' no select type (os demais valores existentes são preservados)
    const typeField = col.fields.getByName('type')
    if (typeField && typeField.values && !typeField.values.includes('proposito')) {
      typeField.values.push('proposito')
      typeField.maxSelect = typeField.values.length
      app.save(col)
    }

    // (b) campo numérico reference_year (opcional no campo; exigido por tipo no hook)
    if (!col.fields.getByName('reference_year')) {
      col.fields.add(
        new NumberField({ name: 'reference_year', onlyInt: true, min: 1900, max: 2999 }),
      )
      app.save(col)
    }

    // (c) índices únicos de vigência, registrados no CONFIG da coleção
    col.addIndex('idx_artifacts_proposito_vigente', true, 'company_id')
    col.addIndex('idx_artifacts_anual_vigente', true, 'company_id, type, reference_year')
    app.save(col)

    // Recria os índices no banco com a cláusula WHERE parcial (o CONFIG não
    // aceita WHERE; o DROP implícito do save acima remove os índices do banco
    // e a recriação crua os repõe com o filtro de vigência).
    app
      .db()
      .newQuery(
        "CREATE UNIQUE INDEX IF NOT EXISTS idx_artifacts_proposito_vigente ON educational_artifacts (company_id) WHERE type = 'proposito' AND is_current = 1",
      )
      .execute()
    app
      .db()
      .newQuery(
        "CREATE UNIQUE INDEX IF NOT EXISTS idx_artifacts_anual_vigente ON educational_artifacts (company_id, type, reference_year) WHERE type IN ('desafio_empresa','codigo_nobreza','trama') AND is_current = 1",
      )
      .execute()
  },
  (app) => {
    const col = app.findCollectionByNameOrId('educational_artifacts')
    app.db().newQuery('DROP INDEX IF EXISTS idx_artifacts_anual_vigente').execute()
    app.db().newQuery('DROP INDEX IF EXISTS idx_artifacts_proposito_vigente').execute()
    const refField = col.fields.getByName('reference_year')
    if (refField) {
      col.fields.removeByName('reference_year')
    }
    const typeField = col.fields.getByName('type')
    if (typeField && typeField.values) {
      typeField.values = typeField.values.filter((v) => v !== 'proposito')
      typeField.maxSelect = typeField.values.length
    }
    col.removeIndex('idx_artifacts_anual_vigente')
    col.removeIndex('idx_artifacts_proposito_vigente')
    app.save(col)
  },
)
