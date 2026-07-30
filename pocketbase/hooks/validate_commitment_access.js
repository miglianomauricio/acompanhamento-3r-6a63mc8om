onRecordCreateRequest((e) => {
  const auth = e.requestInfo().auth
  if (!auth) {
    e.next()
    return
  }
  const role = auth.getString('role')
  if (role === 'admin' || role === 'lider') {
    e.next()
    return
  }

  const body = e.requestInfo().body || {}
  const participantId = body.participant_id
  if (!participantId) {
    e.next()
    return
  }

  try {
    const participant = $app.findRecordById('participants', participantId)
    const programId = participant.getString('program_id')
    if (!programId) {
      e.next()
      return
    }
    $app.findFirstRecordByFilter(
      'educator_programs',
      'educador_id = "' + auth.id + '" && program_id = "' + programId + '"',
    )
  } catch (err) {
    throw new ForbiddenError(
      'Você não tem permissão para criar compromissos para este participante.',
    )
  }
  e.next()
}, 'commitments')

onRecordUpdateRequest((e) => {
  const auth = e.requestInfo().auth
  if (!auth) {
    e.next()
    return
  }
  const role = auth.getString('role')
  if (role === 'admin' || role === 'lider') {
    e.next()
    return
  }

  const body = e.requestInfo().body || {}
  const participantId = body.participant_id || e.record.getString('participant_id')
  if (!participantId) {
    e.next()
    return
  }

  try {
    const participant = $app.findRecordById('participants', participantId)
    const programId = participant.getString('program_id')
    if (!programId) {
      e.next()
      return
    }
    $app.findFirstRecordByFilter(
      'educator_programs',
      'educador_id = "' + auth.id + '" && program_id = "' + programId + '"',
    )
  } catch (err) {
    throw new ForbiddenError(
      'Você não tem permissão para editar compromissos para este participante.',
    )
  }
  e.next()
}, 'commitments')

onRecordDeleteRequest((e) => {
  const auth = e.requestInfo().auth
  if (!auth) {
    e.next()
    return
  }
  const role = auth.getString('role')
  if (role === 'admin' || role === 'lider') {
    e.next()
    return
  }

  const participantId = e.record.getString('participant_id')
  if (!participantId) {
    e.next()
    return
  }

  try {
    const participant = $app.findRecordById('participants', participantId)
    const programId = participant.getString('program_id')
    if (!programId) {
      e.next()
      return
    }
    $app.findFirstRecordByFilter(
      'educator_programs',
      'educador_id = "' + auth.id + '" && program_id = "' + programId + '"',
    )
  } catch (err) {
    throw new ForbiddenError(
      'Você não tem permissão para excluir compromissos para este participante.',
    )
  }
  e.next()
}, 'commitments')
