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
  const programId = body.program_id
  if (!programId) {
    e.next()
    return
  }

  try {
    $app.findFirstRecordByFilter(
      'educator_programs',
      'educador_id = "' + auth.id + '" && program_id = "' + programId + '"',
    )
  } catch (err) {
    throw new ForbiddenError('Você não tem permissão para criar participantes neste programa.')
  }
  e.next()
}, 'participants')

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
  const programId = body.program_id || e.record.getString('program_id')
  if (!programId) {
    e.next()
    return
  }

  try {
    $app.findFirstRecordByFilter(
      'educator_programs',
      'educador_id = "' + auth.id + '" && program_id = "' + programId + '"',
    )
  } catch (err) {
    throw new ForbiddenError('Você não tem permissão para editar participantes neste programa.')
  }
  e.next()
}, 'participants')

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

  const programId = e.record.getString('program_id')
  if (!programId) {
    e.next()
    return
  }

  try {
    $app.findFirstRecordByFilter(
      'educator_programs',
      'educador_id = "' + auth.id + '" && program_id = "' + programId + '"',
    )
  } catch (err) {
    throw new ForbiddenError('Você não tem permissão para excluir participantes neste programa.')
  }
  e.next()
}, 'participants')
