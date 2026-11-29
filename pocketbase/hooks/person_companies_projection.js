/**
 * person_companies_projection.js — PERMANENTE (Bloco 1C.3 — Fonte canônica e
 * compatibilidade dos vínculos empresariais do Universo de Relações 3R).
 *
 * Estabelece person_companies como FONTE CANÔNICA dos vínculos entre pessoas e
 * obras e preserva participants.company_id como PROJEÇÃO do vínculo primário.
 *
 * Mecanismo CENTRALIZADO e TRANSACIONAL: um único ponto de sincronização, nos
 * hooks de REQUISIÇÃO (create/update) da coleção participants, que rodam DENTRO
 * da transação da requisição no PocketBase. Qualquer erro daqui faz a própria
 * escrita legada falhar — nunca fica um participants atualizado com
 * person_companies divergente (nenhum registro parcial).
 *
 * Semântica por evento (o legado não distingue troca de primário, encerramento
 * e correção cadastral — preserva-se a informação existente e NÃO se inventam
 * acontecimentos):
 *   • CREATE com company_id → vínculo único atual/primário, data_inicio = hoje,
 *     sem fim, source_system 'cadastro_app', external_id 'part:<id>'
 *     (idempotência); role = participants.role apenas na CRIAÇÃO do vínculo
 *     (nunca sobrescreve role já existente com significado próprio).
 *   • UPDATE com company_id novo (troca de obra): o vínculo anterior NÃO é
 *     excluído nem encerrado de forma destrutiva — vira 'historico', perde a
 *     primariedade e recebe data_fim = hoje (a troca aconteceu hoje; nenhuma
 *     data inventada); a nova obra ganha vínculo atual/primário (se já houver
 *     vínculo com ela — inclusive histórico — ele é REATIVADO, sem duplicar).
 *   • UPDATE com company_id vazio (desvinculação): vínculos atual/primários
 *     viram 'historico' com data_fim = hoje; projeção vai para vazio.
 *   • company_id inalterado: nada acontece nos vínculos (correção cadastral);
 *     projeção re-alinhada ao primário vigente, se divergente.
 *   • Outros vínculos 'atual' não-primários NUNCA são tocados (múltiplos
 *     vínculos simultâneos preservados).
 *   • participants.company (texto livre) e participants.role NUNCA são
 *     sobrescritos — têm significado próprio para o operador.
 *
 * Garantias estruturais:
 *   • Máx. 1 primário por pessoa: índice único parcial (1C.1) + este hook nunca
 *     concede primário sem rebaixar o anterior no MESMO evento.
 *   • Reexecução sem duplicidade: idempotência por external_id 'part:<id>'.
 *   • Sem recursão: a sincronização usa $app direto (não dispara eventos
 *     Request); gravações em person_companies disparam apenas a validação de
 *     datas/primário de validate_person_companies.js.
 *   • NÃO há sincronização bidirecional independente: person_companies →
 *     participants acontece apenas nesta projeção, no mesmo evento.
 *
 * LIMITAÇÃO DE SEMÂNTICA (registrada, não corrigível pelo legado): quando o
 * operador troca a obra ou desvincula, o hook demarca o vínculo anterior como
 * 'historico' — o legado não permite distinguir "encerrou o vínculo" de
 * "apenas trocou o primário"; preserva-se o vínculo (nunca excluído) e não se
 * inventam datas além do hoje da operação.
 *
 * RESTRIÇÃO DO RUNTIME (JSVM): código fora do callback não é visível dentro
 * dele — toda a lógica vive inline no corpo de cada callback.
 */

onRecordCreateRequest((e) => {
  try {
    const rec = e.record
    // Gera o id ANTES do save interno do PocketBase para que o vínculo em
    // person_companies possa referenciar o participants ainda nesta transação
    // (alfabeto minúsculo/dígitos padrão do PocketBase).
    if (rec.getString('id') === '') {
      rec.set('id', $security.randomStringWithAlphabet(15, 'abcdefghijklmnopqrstuvwxyz0123456789'))
    }
    const isNew = true
    const previous = '' // na criação não há vínculo legado anterior
    /* [COMPAT_CORE] corpo idêntico ao do update, com isNew/previous acima */
    const participantId = rec.getString('id')
    const target = rec.getString('company_id')
    const roleFromForm = rec.getString('role')

    let primary = null
    try {
      primary = $app.findFirstRecordByFilter(
        'person_companies',
        'participant_id = "' + participantId + '" && is_primary = true',
      )
    } catch (_) {
      primary = null
    }

    if (target !== '') {
      // Demarca vínculos atual/primários com OUTRA obra como históricos.
      const links = $app.findRecordsByFilter(
        'person_companies',
        'participant_id = "' + participantId + '"',
        '-created',
        0,
        0,
      )
      const now = new Date()
      const today =
        now.getUTCFullYear() +
        '-' +
        ('0' + (now.getUTCMonth() + 1)).slice(-2) +
        '-' +
        ('0' + now.getUTCDate()).slice(-2) +
        ' 00:00:00.000Z'
      for (let i = 0; i < links.length; i++) {
        const link = links[i]
        if (link.getString('company_id') === target) continue
        if (link.getString('relationship_type') !== 'atual' && !link.getBool('is_primary')) continue
        link.set('relationship_type', 'historico')
        link.set('is_primary', false)
        if (link.getString('end_date') === '') link.set('end_date', today)
        $app.save(link)
        console.log('[person_companies_projection] vínculo demarcado histórico ' + link.id)
      }
      // Idempotência: reativa vínculo existente com a obra (não duplica).
      let link = null
      for (let i = 0; i < links.length; i++) {
        if (links[i].getString('company_id') === target) {
          link = links[i]
          break
        }
      }
      if (link) {
        if (link.getString('relationship_type') !== 'atual') {
          link.set('relationship_type', 'atual')
          link.set('end_date', '')
          $app.save(link)
          console.log('[person_companies_projection] vínculo reativado ' + link.id)
        }
      } else {
        link = new Record($app.findCollectionByNameOrId('person_companies'))
        link.set('participant_id', participantId)
        link.set('company_id', target)
        link.set('role', roleFromForm)
        link.set('relationship_type', 'atual')
        link.set('start_date', today)
        link.set('is_primary', false)
        link.set('source_system', 'cadastro_app')
        link.set('external_id', 'part:' + participantId)
        $app.save(link)
        console.log(
          '[person_companies_projection] vínculo criado ' + participantId + ' -> ' + target,
        )
      }
      // Concede primário rebaixando qualquer outro primário da mesma pessoa.
      const links2 = $app.findRecordsByFilter(
        'person_companies',
        'participant_id = "' + participantId + '"',
        '-created',
        0,
        0,
      )
      for (let i = 0; i < links2.length; i++) {
        const other = links2[i]
        if (other.id === link.id) continue
        if (other.getBool('is_primary')) {
          other.set('is_primary', false)
          $app.save(other)
          console.log('[person_companies_projection] primário anterior rebaixado ' + other.id)
        }
      }
      if (!link.getBool('is_primary')) {
        link.set('is_primary', true)
        $app.save(link)
        console.log('[person_companies_projection] primário concedido ' + link.id)
      }
      // Projeção: company_id = empresa do primário (aqui, a própria target).
      if (rec.getString('company_id') !== target) {
        rec.set('company_id', target)
      }
    } else if (primary) {
      // CREATE sem obra informada, mas já existe primário (recriação/raro):
      // projeção aponta para o primário vigente.
      if (rec.getString('company_id') !== primary.getString('company_id')) {
        rec.set('company_id', primary.getString('company_id'))
      }
    }
  } catch (err) {
    // Falha da sincronização aborta a própria escrita legada (transação).
    throw new Error(
      '[person_companies_projection] ' + (err && err.message ? err.message : String(err)),
    )
  }
  e.next()
}, 'participants')

onRecordUpdateRequest((e) => {
  try {
    const rec = e.record
    const participantId = rec.id
    const target = rec.getString('company_id')
    const previous = rec.original().getString('company_id')
    const roleFromForm = rec.getString('role')

    let primary = null
    try {
      primary = $app.findFirstRecordByFilter(
        'person_companies',
        'participant_id = "' + participantId + '" && is_primary = true',
      )
    } catch (_) {
      primary = null
    }

    if (previous !== target) {
      const now = new Date()
      const today =
        now.getUTCFullYear() +
        '-' +
        ('0' + (now.getUTCMonth() + 1)).slice(-2) +
        '-' +
        ('0' + now.getUTCDate()).slice(-2) +
        ' 00:00:00.000Z'
      if (previous !== '') {
        // Troca de obra ou desvinculação: o vínculo anterior é PRESERVADO
        // (nunca excluído), demarcado 'historico', sem primariedade e com
        // data_fim = hoje, apenas se ainda estiver 'atual'/primário.
        const links = $app.findRecordsByFilter(
          'person_companies',
          'participant_id = "' + participantId + '"',
          '-created',
          0,
          0,
        )
        const keep = target !== '' ? target : '__nenhuma__'
        for (let i = 0; i < links.length; i++) {
          const link = links[i]
          if (link.getString('company_id') === keep) continue
          if (link.getString('relationship_type') !== 'atual' && !link.getBool('is_primary'))
            continue
          link.set('relationship_type', 'historico')
          link.set('is_primary', false)
          if (link.getString('end_date') === '') link.set('end_date', today)
          $app.save(link)
          console.log('[person_companies_projection] vínculo demarcado histórico ' + link.id)
        }
      }
      if (target !== '') {
        // Reativa vínculo existente com a nova obra (sem duplicar) ou cria.
        const links = $app.findRecordsByFilter(
          'person_companies',
          'participant_id = "' + participantId + '"',
          '-created',
          0,
          0,
        )
        let link = null
        for (let i = 0; i < links.length; i++) {
          if (links[i].getString('company_id') === target) {
            link = links[i]
            break
          }
        }
        if (link) {
          if (link.getString('relationship_type') !== 'atual') {
            link.set('relationship_type', 'atual')
            link.set('end_date', '')
            $app.save(link)
            console.log('[person_companies_projection] vínculo reativado ' + link.id)
          }
        } else {
          link = new Record($app.findCollectionByNameOrId('person_companies'))
          link.set('participant_id', participantId)
          link.set('company_id', target)
          link.set('role', roleFromForm)
          link.set('relationship_type', 'atual')
          link.set('start_date', today)
          link.set('is_primary', false)
          link.set('source_system', 'cadastro_app')
          link.set('external_id', 'part:' + participantId)
          $app.save(link)
          console.log(
            '[person_companies_projection] vínculo criado ' + participantId + ' -> ' + target,
          )
        }
        // Concede primário rebaixando qualquer outro primário da mesma pessoa.
        const links2 = $app.findRecordsByFilter(
          'person_companies',
          'participant_id = "' + participantId + '"',
          '-created',
          0,
          0,
        )
        for (let i = 0; i < links2.length; i++) {
          const other = links2[i]
          if (other.id === link.id) continue
          if (other.getBool('is_primary')) {
            other.set('is_primary', false)
            $app.save(other)
            console.log('[person_companies_projection] primário anterior rebaixado ' + other.id)
          }
        }
        if (!link.getBool('is_primary')) {
          link.set('is_primary', true)
          $app.save(link)
          console.log('[person_companies_projection] primário concedido ' + link.id)
        }
        // Projeção: já está correta (target === company_id); nada a fazer.
      } else {
        // Desvinculação: projeção vai para vazio.
        if (rec.getString('company_id') !== '') {
          rec.set('company_id', '')
        }
      }
    } else {
      // company_id inalterado: correção cadastral NÃO mexe em vínculos; apenas
      // re-alinha a projeção ao primário vigente, se divergente.
      const want = primary ? primary.getString('company_id') : ''
      if (rec.getString('company_id') !== want) {
        rec.set('company_id', want)
        console.log('[person_companies_projection] projeção company_id re-alinhada (' + want + ')')
      }
    }
  } catch (err) {
    // Falha da sincronização aborta a própria escrita legada (transação).
    throw new Error(
      '[person_companies_projection] ' + (err && err.message ? err.message : String(err)),
    )
  }
  e.next()
}, 'participants')
// [1C.3] Fim do mecanismo de compatibilidade person_companies (permanente).
