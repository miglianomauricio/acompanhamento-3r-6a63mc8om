/// <reference path="../pb_data/types.d.ts" />

// Bloco 2C — Fase 3.2b: VIGÊNCIA PRÓPRIA E OPCIONAL DE authorization_grants.
//
// Partida: v0.0.289 (777634e), migrações aplicadas até 0226. Executa o §5 do
// doc. 16 (dry-run da transição, Fase 3.2a) — aprovado pelo usuário com as
// decisões H1–H4. Reaplicada/validada na Fase 3.2b.1 (rodada de retomada).
//
// O QUE ESTA MIGRAÇÃO FAZ (estrutura apenas — NENHUM dado é criado):
//   1. `authorization_grants`: NOVOS campos opcionais `start_date` e `end_date`
//      (type date, sem required). Vazio = sem vigência própria — o grant vale
//      conforme a responsabilidade a que se liga (retrocompatível com 0221).
//   2. NADA mais: nenhuma API rule, nenhum registro, nenhum hook, nenhum gate.
//
// VIGÊNCIA EFETIVA COMPOSTA E RESTRITIVA (implementada em
// pocketbase/hooks/authorization_core.js, patch desta rodada):
//   vigência efetiva = interseção(vigência própria do grant,
//                                 vigência da responsabilidade ligada)
//   — os campos do grant, quando preenchidos, só podem ENCURTAR (nunca
//   estender) o prazo da responsabilidade: o grant não pode outorgar mais do
//   que a responsabilidade que o fundamenta (D-14; doc. 16 §5). Grant sem
//   responsabilidade e sem datas vale enquanto status = 'ativa'.
//
// NOTAS DE RUNTIME (padrão comprovado 0020/0031/0226):
//   - Modificação de coleção existente usa construtor TIPADO (new DateField)
//     via col.fields.add — objetos puros são exigidos apenas em new Collection;
//   - findCollectionByNameOrId LANÇA quando não existe;
//   - idempotente: só adiciona o campo se ainda não existir.

function collectionExists(app, name) {
  try {
    app.findCollectionByNameOrId(name)
    return true
  } catch (_) {
    return false
  }
}

function logCounts(app, label) {
  try {
    let ra = 0
    let ag = 0
    try {
      ra = app.countRecords('responsibility_assignments')
      ag = app.countRecords('authorization_grants')
    } catch (_) {
      // coleções ainda não criadas (down executado) — conta como 0
    }
    console.log(
      '[0227] contagens ' +
        label +
        ': responsibility_assignments=' +
        ra +
        ' authorization_grants=' +
        ag,
    )
  } catch (e) {
    console.log('[0227] contagens ' + label + ': falhou — ' + e)
  }
}

migrate(
  (app) => {
    logCounts(app, 'ANTES da migração')

    if (!collectionExists(app, 'authorization_grants')) {
      throw new Error(
        '[0227] coleção authorization_grants não existe (rodar 0221 antes) — migração abortada sem alterar nada',
      )
    }

    const ag = app.findCollectionByNameOrId('authorization_grants')

    if (!ag.fields.getByName('start_date')) {
      ag.fields.add(new DateField({ name: 'start_date' }))
    }
    if (!ag.fields.getByName('end_date')) {
      ag.fields.add(new DateField({ name: 'end_date' }))
    }

    app.save(ag)

    logCounts(app, 'DEPOIS da migração')
  },
  (app) => {
    // Down: remove INTEIRAMENTE o que o Up criou (os 2 campos opcionais).
    // Nenhum registro é tocado; nenhuma API rule é alterada. Reversibilidade
    // completa: se algum grant tivesse datas preenchidas, os valores ficariam
    // armazenados na collection mas o campo deixa de existir — o mecanismo
    // (core) lê os campos com getString e trata ausência como '' (vazio),
    // voltando ao comportamento pós-0226 (herança exclusiva da responsabilidade).
    if (!collectionExists(app, 'authorization_grants')) return

    const ag = app.findCollectionByNameOrId('authorization_grants')
    if (ag.fields.getByName('start_date')) {
      ag.fields.removeByName('start_date')
    }
    if (ag.fields.getByName('end_date')) {
      ag.fields.removeByName('end_date')
    }
    app.save(ag)

    logCounts(app, 'APÓS down (estado pós-0226 restaurado)')
  },
)
