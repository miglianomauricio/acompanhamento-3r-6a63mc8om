/**
 * Ponto A - Regra de versão vigente única garantida por hook.
 *
 * Requisito vinculante:
 * "Ponto A é fotografia temporal: correção cria NOVA VERSÃO datada (origem 'correção'),
 * sempre exatamente UM registro vigente (garantia por hook, não convenção).
 * Evolução posterior NUNCA altera o Ponto A. CORREÇÃO ≠ EVOLUÇÃO."
 */

onRecordCreateRequest((e) => {
  try {
    const isVigente = e.record.getBool('vigente')
    const participantId = e.record.getString('participant_id')
    const programId = e.record.getString('program_id')

    if (!participantId || !programId) {
      return e.next()
    }

    if (isVigente) {
      // Desmarca qualquer outra versão vigente existente para o mesmo participante e programa
      const filter = `participant_id = "${participantId}" && program_id = "${programId}" && vigente = true`
      const existing = $app.findRecordsByFilter('point_a', filter, '-versao', 100, 0)
      for (let i = 0; i < existing.length; i++) {
        existing[i].set('vigente', false)
        $app.save(existing[i])
      }
    }
  } catch (err) {
    console.error('[on_point_a_create]', err)
  }
  return e.next()
}, 'point_a')

onRecordUpdateRequest((e) => {
  try {
    const isVigente = e.record.getBool('vigente')
    const wasVigente = e.record.original().getBool('vigente')
    const participantId = e.record.getString('participant_id')
    const programId = e.record.getString('program_id')

    if (isVigente && !wasVigente && participantId && programId) {
      const filter = `participant_id = "${participantId}" && program_id = "${programId}" && vigente = true && id != "${e.record.id}"`
      const existing = $app.findRecordsByFilter('point_a', filter, '-versao', 100, 0)
      for (let i = 0; i < existing.length; i++) {
        existing[i].set('vigente', false)
        $app.save(existing[i])
      }
    }
  } catch (err) {
    console.error('[on_point_a_update]', err)
  }
  return e.next()
}, 'point_a')
