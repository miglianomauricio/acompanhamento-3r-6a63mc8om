/**
 * validate_person_companies.js — PERMANENTE (Blocos 1C.1/1C.2/1D).
 *
 * Regras de negócio do Bloco, aplicadas na CRIAÇÃO e na ATUALIZAÇÃO (ambos os
 * eventos), com lógica inline no callback (padrão obrigatório do JSVM — código
 * compartilhado/top-level não é acessível dentro do callback):
 *
 *   1. Coerência de datas (1C.1): quando ambas as datas estiverem preenchidas,
 *      end_date deve ser >= start_date.
 *   2. Primário somente se atual (1C.2/1D): somente vínculos com
 *      relationship_type 'atual' podem receber is_primary = true. Vínculos
 *      'historico' ou 'nao_determinado' NUNCA podem ser primários — a
 *      requisição é rejeitada.
 *   3. end_date só com encerramento explícito (1D): um vínculo só pode ter
 *      end_date preenchido se relationship_type = 'historico'. Marcar um
 *      vínculo como 'atual' ou 'nao_determinado' com end_date é rejeitado —
 *      nenhuma data de encerramento inventada ou remanescente.
 *   4. Vínculos nunca são excluídos (1D): vínculos anteriores são sempre
 *      preservados — a exclusão direta de person_companies é BLOQUEADA com
 *      mensagem clara (encerrar = relationship_type 'historico' com end_date).
 *   5. Projeção transacional (1D): escrita DIRETA em person_companies
 *      (requisição autenticada Master) é integrada ao mecanismo canônico
 *      NA MESMA TRANSAÇÃO — não há caminho que produza divergência silenciosa:
 *        • create/update com is_primary=true → os outros vínculos da mesma
 *          pessoa perdem APENAS a primariedade (relationship_type inalterado,
 *          sem end_date) e participants.company_id passa a apontar para a obra
 *          deste vínculo.
 *        • update que RETIRA a primariedade (true→false) → participants.
 *          company_id vai para vazio (ausência de primário é permitida).
 *
 * Sem recursão: o participants é gravado via $app.save DENTRO da transação da
 * requisição — $app.save não dispara hooks de REQUISIÇÃO (os hooks de projeção
 * de participants não são reativados). Falha em qualquer etapa aborta a
 * escrita inteira.
 *
 * O índice único parcial idx_person_companies_primary_per_person (no máximo um
 * primário por pessoa) permanece preservado — estas regras o complementam.
 */
onRecordCreateRequest((e) => {
  try {
    const rec = e.record
    const start = rec.getString('start_date')
    const end = rec.getString('end_date')
    if (start !== '' && end !== '' && end < start) {
      throw new BadRequestError(
        'Data de encerramento não pode ser anterior à data de início do vínculo.',
      )
    }
    const relType = rec.getString('relationship_type')
    if (rec.getBool('is_primary') && relType !== 'atual') {
      throw new BadRequestError(
        'Somente vínculos com situação "atual" podem ser marcados como primários.',
      )
    }
    if (end !== '' && relType !== 'historico') {
      throw new BadRequestError(
        'Data de encerramento só pode existir em vínculo encerrado (situação "historico").',
      )
    }

    // Projeção transacional (criação já nascendo primária).
    if (rec.getBool('is_primary')) {
      const pid = rec.getString('participant_id')
      const links = $app.findRecordsByFilter(
        'person_companies',
        'participant_id = "' + pid + '" && is_primary = true',
        '-created',
        0,
        0,
      )
      for (let i = 0; i < links.length; i++) {
        const other = links[i]
        other.set('is_primary', false)
        $app.save(other)
        console.log('[validate_person_companies] primário anterior rebaixado ' + other.id)
      }
      const participant = $app.findRecordById('participants', pid)
      if (participant.getString('company_id') !== rec.getString('company_id')) {
        participant.set('company_id', rec.getString('company_id'))
        $app.save(participant)
        console.log(
          '[validate_person_companies] projeção company_id atualizada (' +
            rec.getString('company_id') +
            ')',
        )
      }
    }
  } catch (err) {
    if (err instanceof BadRequestError) throw err
    throw new Error(
      '[validate_person_companies] ' + (err && err.message ? err.message : String(err)),
    )
  }
  e.next()
}, 'person_companies')

onRecordUpdateRequest((e) => {
  try {
    const rec = e.record
    const start = rec.getString('start_date')
    const end = rec.getString('end_date')
    if (start !== '' && end !== '' && end < start) {
      throw new BadRequestError(
        'Data de encerramento não pode ser anterior à data de início do vínculo.',
      )
    }
    const relType = rec.getString('relationship_type')
    if (rec.getBool('is_primary') && relType !== 'atual') {
      throw new BadRequestError(
        'Somente vínculos com situação "atual" podem ser marcados como primários.',
      )
    }
    if (end !== '' && relType !== 'historico') {
      throw new BadRequestError(
        'Data de encerramento só pode existir em vínculo encerrado (situação "historico").',
      )
    }

    // Projeção transacional — só age quando a primariedade muda de fato.
    const wasPrimary = rec.original().getBool('is_primary')
    const isPrimary = rec.getBool('is_primary')
    if (isPrimary && !wasPrimary) {
      // Vínculo torna-se primário: rebaixa os outros (que permanecem vínculos,
      // apenas sem primariedade — relationship_type inalterado, sem end_date)
      // e projeta a obra deste vínculo em participants.company_id.
      const pid = rec.getString('participant_id')
      const others = $app.findRecordsByFilter(
        'person_companies',
        'participant_id = "' + pid + '" && is_primary = true',
        '-created',
        0,
        0,
      )
      for (let i = 0; i < others.length; i++) {
        const other = others[i]
        other.set('is_primary', false)
        $app.save(other)
        console.log('[validate_person_companies] primário anterior rebaixado ' + other.id)
      }
      const participant = $app.findRecordById('participants', pid)
      if (participant.getString('company_id') !== rec.getString('company_id')) {
        participant.set('company_id', rec.getString('company_id'))
        $app.save(participant)
        console.log(
          '[validate_person_companies] projeção company_id atualizada (' +
            rec.getString('company_id') +
            ')',
        )
      }
    } else if (!isPrimary && wasPrimary) {
      // Primariedade retirada SEM demarcar histórico: sem vínculo primário até
      // que outro seja explicitamente marcado — projeção vai para vazio.
      const pid = rec.getString('participant_id')
      const participant = $app.findRecordById('participants', pid)
      if (participant.getString('company_id') !== '') {
        participant.set('company_id', '')
        $app.save(participant)
        console.log('[validate_person_companies] projeção company_id vazia (sem primário)')
      }
    }
  } catch (err) {
    if (err instanceof BadRequestError) throw err
    throw new Error(
      '[validate_person_companies] ' + (err && err.message ? err.message : String(err)),
    )
  }
  e.next()
}, 'person_companies')

onRecordDeleteRequest((e) => {
  // Vínculos anteriores são sempre preservados — a exclusão direta é bloqueada.
  throw new BadRequestError(
    'Exclusão de vínculos empresa-pessoa não é permitida. Encerre o vínculo definindo situação "historico" com data de encerramento — o histórico é sempre preservado.',
  )
}, 'person_companies')
