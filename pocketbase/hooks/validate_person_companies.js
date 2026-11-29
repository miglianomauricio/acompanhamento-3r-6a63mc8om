/**
 * Validações de integridade em person_companies — PERMANENTE (Blocos 1C.1/1C.2).
 *
 * Regras de negócio do Bloco, aplicadas na CRIAÇÃO e na ATUALIZAÇÃO (ambos os
 * eventos), com lógica inline no callback (padrão obrigatório do JSVM — código
 * compartilhado/top-level não é acessível dentro do callback):
 *
 *   1. Coerência de datas (1C.1): quando ambas as datas estiverem preenchidas,
 *      end_date deve ser >= start_date.
 *   2. Primário somente se atual (1C.2): somente vínculos com relationship_type
 *      'atual' podem receber is_primary = true. Vínculos 'historico' ou
 *      'nao_determinado' NUNCA podem ser primários — a requisição é rejeitada.
 *
 * Sem mecanismo temporário de teste e sem cron. O índice único parcial
 * idx_person_companies_primary_per_person (no máximo um primário por pessoa)
 * permanece preservado — esta regra o complementa, não o substitui.
 */
onRecordCreateRequest((e) => {
  const start = e.record.getString('start_date')
  const end = e.record.getString('end_date')
  if (start !== '' && end !== '' && end < start) {
    throw new BadRequestError(
      'Data de encerramento não pode ser anterior à data de início do vínculo.',
    )
  }
  const relType = e.record.getString('relationship_type')
  if (e.record.getBool('is_primary') && relType !== 'atual') {
    throw new BadRequestError(
      'Somente vínculos com situação "atual" podem ser marcados como primários.',
    )
  }
  e.next()
}, 'person_companies')

onRecordUpdateRequest((e) => {
  const start = e.record.getString('start_date')
  const end = e.record.getString('end_date')
  if (start !== '' && end !== '' && end < start) {
    throw new BadRequestError(
      'Data de encerramento não pode ser anterior à data de início do vínculo.',
    )
  }
  const relType = e.record.getString('relationship_type')
  if (e.record.getBool('is_primary') && relType !== 'atual') {
    throw new BadRequestError(
      'Somente vínculos com situação "atual" podem ser marcados como primários.',
    )
  }
  e.next()
}, 'person_companies')
