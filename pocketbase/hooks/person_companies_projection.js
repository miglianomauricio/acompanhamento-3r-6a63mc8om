/**
 * person_companies_projection.js — PERMANENTE (Blocos 1C.3 e 1D — fonte
 * canônica dos vínculos pessoa–obra e consistência do perfil Metanoia).
 *
 * person_companies é a FONTE CANÔNICA dos vínculos entre pessoas e obras;
 * participants.company_id é PROJEÇÃO do vínculo primário.
 *
 * Mecanismo CENTRALIZADO e TRANSACIONAL: um único ponto de sincronização, nos
 * hooks de REQUISIÇÃO (create/update) de participants, que rodam DENTRO da
 * transação da requisição. Qualquer erro daqui faz a própria escrita legada
 * falhar — nunca fica um participants gravado com person_companies divergente.
 * A escrita reversa (person_companies → participants) acontece apenas no hook
 * de requisição de person_companies (validate_person_companies.js), também
 * transacional; $app.save não dispara hooks de requisição, logo NÃO há
 * recursão nem sincronização bidirecional independente.
 *
 * SEMÂNTICA DEFINITIVA DO BLOCO 1D (elimina a ambiguidade da versão anterior):
 *   • Trocar o primário (trocar is_primary de um vínculo para outro da mesma
 *     pessoa) NÃO encerra e NÃO demarca 'historico' o vínculo anterior — ele
 *     apenas perde a condição de primário, com relationship_type INALTERADO.
 *   • Encerrar um vínculo (relationship_type='historico' com end_date) é uma
 *     operação DISTINTA e EXPLÍCITA, feita em person_companies — o caminho
 *     legado de participants NUNCA encerra nem demarca vínculos.
 *   • Nenhuma data de encerramento é inventada: end_date só é gravado pela
 *     operação que explicitamente encerra o vínculo. start_date = hoje apenas
 *     na CRIAÇÃO de um vínculo novo (data do registro, não data histórica).
 *   • A ausência de vínculo primário é permitida (projeção vazia).
 *   • Vínculos anteriores são sempre PRESERVADOS — nunca excluídos.
 *   • Mudança de company_id em participants SEM intenção explícita de
 *     encerramento: preserva o vínculo anterior (só perde a primariedade),
 *     aponta a projeção para a nova obra e garante vínculo 'atual' com ela
 *     (reusa o vínculo canônico external_id 'part:<id>' — sem duplicar).
 *   • participants.company (texto livre) e participants.role NUNCA são
 *     sobrescritos por este mecanismo.
 *
 * CONSISTÊNCIA DO PERFIL METANOIA (1D.3): implementada no hook DEDICADO
 * metanoia_profile_assignment.js (mesmos eventos de requisição, mesma
 * transação) — NUNCA aqui, para não gerar registro duplicado na mesma
 * escrita legada.
 *
 * RESTRIÇÃO DO RUNTIME (JSVM): código fora do callback não é visível dentro
 * dele — toda a lógica vive inline no corpo de cada callback.
 */

onRecordCreateRequest((e) => {
  try {
    const rec = e.record
    // Gera o id ANTES do save interno do PocketBase para que o vínculo em
    // person_companies possa referenciar o participants nesta transação.
    if (rec.getString('id') === '') {
      rec.set('id', $security.randomStringWithAlphabet(15, 'abcdefghijklmnopqrstuvwxyz0123456789'))
    }
    const participantId = rec.getString('id')
    const target = rec.getString('company_id')
    const roleFromForm = rec.getString('role')

    const now = new Date()
    const today =
      now.getUTCFullYear() +
      '-' +
      ('0' + (now.getUTCMonth() + 1)).slice(-2) +
      '-' +
      ('0' + now.getUTCDate()).slice(-2) +
      ' 00:00:00.000Z'

    if (target !== '') {
      // Garante o vínculo canônico com a obra informada, sem duplicar.
      let link = null
      try {
        link = $app.findFirstRecordByFilter(
          'person_companies',
          'external_id = "part:' + participantId + '"',
        )
      } catch (_) {
        link = null
      }
      if (link) {
        // Reativação do vínculo existente (nunca demarca histórico).
        link.set('company_id', target)
        if (link.getString('relationship_type') !== 'atual') {
          link.set('relationship_type', 'atual')
        }
        if (link.getString('end_date') !== '') {
          link.set('end_date', '')
        }
        if (link.getString('role') === '' && roleFromForm !== '') {
          link.set('role', roleFromForm)
        }
        $app.save(link)
        console.log('[person_companies_projection] vínculo canônico reaproveitado ' + link.id)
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
      // Concede primário rebaixando os outros (que PERMANECEM vínculos:
      // apenas perdem is_primary; relationship_type intocado; sem end_date).
      const others = $app.findRecordsByFilter(
        'person_companies',
        'participant_id = "' + participantId + '"',
        '-created',
        0,
        0,
      )
      for (let i = 0; i < others.length; i++) {
        const other = others[i]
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
      // Projeção: company_id = obra do primário (aqui, a própria target).
      if (rec.getString('company_id') !== target) {
        rec.set('company_id', target)
      }
    }
    // Sem obra informada na criação: sem vínculo e sem primário — permitido.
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

    const now = new Date()
    const today =
      now.getUTCFullYear() +
      '-' +
      ('0' + (now.getUTCMonth() + 1)).slice(-2) +
      '-' +
      ('0' + now.getUTCDate()).slice(-2) +
      ' 00:00:00.000Z'

    // ---------- Vínculos empresariais ----------
    // (A consistência do perfil Metanoia é responsabilidade EXCLUSIVA do hook
    // dedicado metanoia_profile_assignment.js — nunca aqui, para não gerar
    // registro duplicado na mesma escrita legada.)
    if (target !== previous) {
      // Troca de obra (ou desvinculação) SEM intenção explícita de
      // encerramento: o vínculo anterior é PRESERVADO — apenas perde a
      // condição de primário (relationship_type inalterado, SEM end_date).
      const links = $app.findRecordsByFilter(
        'person_companies',
        'participant_id = "' + participantId + '"',
        '-created',
        0,
        0,
      )
      for (let i = 0; i < links.length; i++) {
        const other = links[i]
        if (other.getBool('is_primary')) {
          other.set('is_primary', false)
          $app.save(other)
          console.log(
            '[person_companies_projection] primário anterior rebaixado (vínculo preservado) ' +
              other.id,
          )
        }
      }
      if (target !== '') {
        // Garante vínculo 'atual' com a nova obra, reusando o vínculo
        // canônico da pessoa (external_id 'part:<id>') — sem duplicar.
        let link = null
        try {
          link = $app.findFirstRecordByFilter(
            'person_companies',
            'external_id = "part:' + participantId + '"',
          )
        } catch (_) {
          link = null
        }
        if (link) {
          link.set('company_id', target)
          if (link.getString('relationship_type') !== 'atual') {
            link.set('relationship_type', 'atual')
          }
          if (link.getString('end_date') !== '') {
            link.set('end_date', '')
          }
          if (link.getString('role') === '' && roleFromForm !== '') {
            link.set('role', roleFromForm)
          }
          $app.save(link)
          console.log(
            '[person_companies_projection] vínculo canônico apontado à nova obra ' + link.id,
          )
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
        if (!link.getBool('is_primary')) {
          link.set('is_primary', true)
          $app.save(link)
          console.log('[person_companies_projection] primário concedido ' + link.id)
        }
        // Projeção: já está correta (target === company_id).
      } else {
        // Desvinculação: projeção vai para vazio (sem primário — permitido).
        if (rec.getString('company_id') !== '') {
          rec.set('company_id', '')
        }
      }
    } else {
      // company_id inalterado: correção cadastral NÃO mexe em vínculos;
      // apenas re-alinha a projeção ao primário vigente. Um primário cujo
      // relationship_type deixou de ser 'atual' é rebaixado aqui (a regra
      // "primário só se atual" é validada na escrita de person_companies;
      // isto apenas repara estado divergente legado, sem demarcar nada).
      let primary = null
      try {
        primary = $app.findFirstRecordByFilter(
          'person_companies',
          'participant_id = "' + participantId + '" && is_primary = true',
        )
      } catch (_) {
        primary = null
      }
      if (primary && primary.getString('relationship_type') !== 'atual') {
        primary.set('is_primary', false)
        $app.save(primary)
        primary = null
        console.log('[person_companies_projection] primário inválido rebaixado (não-atual)')
      }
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
// [1C.3 + 1D] Fim do mecanismo de compatibilidade person_companies (permanente).
