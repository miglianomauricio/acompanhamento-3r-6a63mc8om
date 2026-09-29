/**
 * Proteção de dados metodológicos internos da anamnese:
 * - coverage_internal (nível e estado das 6 portas) NUNCA deve ser entregue ao participante.
 *
 * Mesmo padrão do interceptador protect_confidential_conversations já existente.
 */

onRecordEnrich((e) => {
  try {
    const auth = e.requestInfo ? e.requestInfo.auth : null
    if (!auth) return

    const role = auth.getString('role')
    if (role === 'participante') {
      e.record.set('coverage_internal', null)
    }
  } catch (err) {
    console.error('[protect_anamnesis_sessions onRecordEnrich]', err)
  }
}, 'anamnesis_sessions')

onRecordsEnrich((e) => {
  try {
    const auth = e.requestInfo ? e.requestInfo.auth : null
    if (!auth) return

    const role = auth.getString('role')
    if (role === 'participante') {
      const records = e.records || []
      for (let i = 0; i < records.length; i++) {
        records[i].set('coverage_internal', null)
      }
    }
  } catch (err) {
    console.error('[protect_anamnesis_sessions onRecordsEnrich]', err)
  }
}, 'anamnesis_sessions')
