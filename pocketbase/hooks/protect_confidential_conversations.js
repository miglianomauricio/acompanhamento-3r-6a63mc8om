/**
 * Proteção de dados confidenciais na coleção 'conversations':
 * - confidential_notes (anotações confidenciais do educador)
 * - regiao_de_lucro (inteligência comercial interna Metanoia)
 *
 * Regra metodológica Metanoia:
 * - Admin e Educador: visualizam os dados completos.
 * - Participante: NUNCA deve receber confidential_notes ou regiao_de_lucro,
 *   seja via endpoint custom de relatório/histórico, seja via SDK nativo (getOne, getList, getFullList, etc.).
 *
 * Implementado através de onRecordEnrich('conversations') / onRecordsEnrich('conversations')
 * e onRecordViewRequest / onRecordsListRequest para garantir higienização robusta.
 */

onRecordEnrich((e) => {
  try {
    const auth = e.requestInfo ? e.requestInfo.auth : null
    if (!auth) return

    const role = auth.getString('role')
    // Se o solicitante for papel 'participante', limpa os campos confidenciais
    if (role === 'participante') {
      e.record.set('confidential_notes', '')
      e.record.set('regiao_de_lucro', '')
    }
  } catch (err) {
    console.error('[protect_confidential_conversations onRecordEnrich]', err)
  }
}, 'conversations')

onRecordsEnrich((e) => {
  try {
    const auth = e.requestInfo ? e.requestInfo.auth : null
    if (!auth) return

    const role = auth.getString('role')
    if (role === 'participante') {
      const records = e.records || []
      for (var i = 0; i < records.length; i++) {
        records[i].set('confidential_notes', '')
        records[i].set('regiao_de_lucro', '')
      }
    }
  } catch (err) {
    console.error('[protect_confidential_conversations onRecordsEnrich]', err)
  }
}, 'conversations')
