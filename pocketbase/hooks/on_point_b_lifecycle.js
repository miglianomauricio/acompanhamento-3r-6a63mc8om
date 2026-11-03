/**
 * Ponto B - Regra de versão vigente única garantida por hook.
 *
 * O Ponto B é fotografia temporal do momento futuro imaginado
 * (visão de 2 anos + transformações prioritárias + expectativas da metanoia +
 * conquistas desejadas), registrado como registro datado PRÓPRIO, separado do
 * Ponto A. Correção cria NOVA VERSÃO datada (origem 'correcao'); exatamente UM
 * registro vigente por participante/programa, garantido por hook.
 * O Ponto A permanece intocado: evolução ou atualização de percepções nunca
 * sobrescreve o Ponto A nem as versões anteriores do Ponto B.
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
      const existing = $app.findRecordsByFilter('point_b', filter, '-versao', 100, 0)
      for (let i = 0; i < existing.length; i++) {
        existing[i].set('vigente', false)
        $app.save(existing[i])
      }
    }
  } catch (err) {
    console.error('[on_point_b_create]', err)
  }
  return e.next()
}, 'point_b')

onRecordUpdateRequest((e) => {
  try {
    const isVigente = e.record.getBool('vigente')
    const wasVigente = e.record.original().getBool('vigente')
    const participantId = e.record.getString('participant_id')
    const programId = e.record.getString('program_id')

    if (isVigente && !wasVigente && participantId && programId) {
      const filter = `participant_id = "${participantId}" && program_id = "${programId}" && vigente = true && id != "${e.record.id}"`
      const existing = $app.findRecordsByFilter('point_b', filter, '-versao', 100, 0)
      for (let i = 0; i < existing.length; i++) {
        existing[i].set('vigente', false)
        $app.save(existing[i])
      }
    }
  } catch (err) {
    console.error('[on_point_b_update]', err)
  }
  return e.next()
}, 'point_b')
