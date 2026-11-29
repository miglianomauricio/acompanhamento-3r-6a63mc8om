/**
 * Validação de coerência de datas em person_companies (Bloco 1C.1) — PERMANENTE.
 *
 * Regra de negócio do Bloco: quando ambas as datas estiverem preenchidas,
 * end_date deve ser >= start_date. Hook de gravação (create e update), sem
 * mecanismo temporário de teste e sem cron. Lógica inline no callback (padrão
 * obrigatório do JSVM — código compartilhado/top-level não é acessível dentro
 * do callback).
 */
onRecordCreateRequest((e) => {
  const start = e.record.getString('start_date')
  const end = e.record.getString('end_date')
  if (start !== '' && end !== '' && end < start) {
    throw new BadRequestError(
      'Data de encerramento não pode ser anterior à data de início do vínculo.',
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
  e.next()
}, 'person_companies')
