/**
 * Imutabilidade pós-publicação dos instrumentos estruturados (Bloco 1 — Pesquisas).
 *
 * Regra de negócio: após publicada a versão 1, NÃO se pode alterar a estrutura
 * (seções, perguntas, alternativas) nem excluir o instrumento se já houver
 * participações/aplicações — o que ainda não existe neste Bloco 1, mas fica
 * protegido desde já via current_version > 0 (versão publicada nunca é alterada
 * retroativamente por educador; admin pode, para correção emergencial).
 */
onRecordCreateRequest(
  (e) => {
    e.next()
  },
  'structured_sections',
  'structured_questions',
  'structured_question_options',
)

onRecordUpdateRequest(
  (e) => {
    try {
      const auth = e.requestInfo ? e.requestInfo.auth : null
      const role = auth ? auth.getString('role') : ''
      const instrId = e.record.getString('instrument_id')
      let currentVersion = 0
      try {
        const instr = $app.findRecordById('structured_instruments', instrId)
        currentVersion = instr.getInt('current_version')
      } catch (_) {
        currentVersion = 0
      }
      if (currentVersion > 0 && role !== 'admin') {
        throw new BadRequestError(
          'Este instrumento já foi publicado (versão ' +
            currentVersion +
            '). A estrutura não pode ser alterada retroativamente.',
        )
      }
      e.next()
    } catch (err) {
      if (err instanceof BadRequestError) throw err
      console.error('[structured_immutability onRecordUpdateRequest]', err)
      throw new BadRequestError('Não foi possível validar a edição do instrumento.')
    }
  },
  'structured_sections',
  'structured_questions',
  'structured_question_options',
)

onRecordDeleteRequest(
  (e) => {
    try {
      const auth = e.requestInfo ? e.requestInfo.auth : null
      const role = auth ? auth.getString('role') : ''
      const instrId = e.record.getString('instrument_id')
      let currentVersion = 0
      try {
        const instr = $app.findRecordById('structured_instruments', instrId)
        currentVersion = instr.getInt('current_version')
      } catch (_) {
        currentVersion = 0
      }
      if (currentVersion > 0 && role !== 'admin') {
        throw new BadRequestError(
          'Este instrumento já foi publicado (versão ' +
            currentVersion +
            '). A estrutura não pode ser excluída retroativamente.',
        )
      }
      e.next()
    } catch (err) {
      if (err instanceof BadRequestError) throw err
      console.error('[structured_immutability onRecordDeleteRequest]', err)
      throw new BadRequestError('Não foi possível validar a exclusão do instrumento.')
    }
  },
  'structured_sections',
  'structured_questions',
  'structured_question_options',
)
